import { db } from '@/db'
import { sql } from 'drizzle-orm'
import type { RequestedItem } from '@/lib/booking-conflicts'

export interface AtomicAllocationResult {
  facilityId: string
  facilityName: string
  requested: number
  allocated: number
  unitIds: string[]
  unitCodes: string[]
  conditions: string[]
}

interface AtomicAllocationRow {
  facility_id: string
  facility_name: string
  requested: number
  allocated: number
  unit_ids: string[] | null
  unit_codes: string[] | null
  conditions: string[] | null
}

/**
 * Call the PostgreSQL function for atomic facility unit allocation.
 * This prevents race conditions by using FOR UPDATE SKIP LOCKED within the database.
 */
export async function allocateFacilityUnitsAtomic(
  bookingId: string,
  requestedItems: RequestedItem[],
  selectedUnitIds: string[] = []
): Promise<{ allocations: AtomicAllocationResult[]; conflicts: AtomicAllocationResult[] }> {
  const itemsJson = JSON.stringify(requestedItems.map((item) => ({
    facilityId: item.facilityId,
    quantity: item.quantity ?? 1,
  })))

  const selectedIdsJson = JSON.stringify(selectedUnitIds)

  const result = await db.execute(sql`
    SELECT * FROM allocate_facility_units_atomic(
      ${bookingId}::uuid,
      ${itemsJson}::jsonb,
      ${selectedIdsJson}::uuid[]
    )
  `)

  const allocations: AtomicAllocationResult[] = []
  const conflicts: AtomicAllocationResult[] = []

  for (const row of result.rows as unknown as AtomicAllocationRow[]) {
    const record: AtomicAllocationResult = {
      facilityId: row.facility_id,
      facilityName: row.facility_name,
      requested: Number(row.requested),
      allocated: Number(row.allocated),
      unitIds: row.unit_ids ?? [],
      unitCodes: row.unit_codes ?? [],
      conditions: row.conditions ?? [],
    }

    if (record.allocated === record.requested) {
      allocations.push(record)
    } else {
      conflicts.push(record)
    }
  }

  return { allocations, conflicts }
}

/**
 * Format allocation conflicts for error messages
 */
export function formatAtomicAllocationConflict(conflicts: AtomicAllocationResult[]): string {
  return conflicts
    .map((conflict) => `${conflict.facilityName}: butuh ${conflict.requested}, unit siap ${conflict.allocated}`)
    .join('; ')
}