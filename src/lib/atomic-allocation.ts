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

/** Minimal interface satisfied by both the db singleton and a Drizzle tx client */
type DbClient = Pick<typeof db, 'execute'>

/**
 * Call the PostgreSQL function for atomic facility unit allocation.
 * This prevents race conditions by using FOR UPDATE SKIP LOCKED within the DB.
 *
 * @param bookingId       UUID of the booking being approved
 * @param requestedItems  Items requested in the booking
 * @param selectedUnitIds Optional list of specific unit UUIDs preferred by admin
 * @param client          Drizzle tx client (from db.transaction) or db global.
 *                        Always pass `tx` when calling inside a transaction so the
 *                        allocation runs atomically with the status update.
 */
export async function allocateFacilityUnitsAtomic(
  bookingId: string,
  requestedItems: RequestedItem[],
  selectedUnitIds: string[] = [],
  client: DbClient = db,
): Promise<{ allocations: AtomicAllocationResult[]; conflicts: AtomicAllocationResult[] }> {
  const itemsJson = JSON.stringify(
    requestedItems.map((item) => ({
      facilityId: item.facilityId,
      quantity: item.quantity ?? 1,
    })),
  )
  const selectedIdsJson = JSON.stringify(selectedUnitIds)

  const result = await client.execute(sql`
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
 * Format allocation conflicts for human-readable error messages.
 */
export function formatAtomicAllocationConflict(conflicts: AtomicAllocationResult[]): string {
  return conflicts
    .map((c) => `${c.facilityName}: butuh ${c.requested}, unit siap ${c.allocated}`)
    .join('; ')
}
