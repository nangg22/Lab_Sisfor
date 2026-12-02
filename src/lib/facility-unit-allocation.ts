import type { RequestedItem } from '@/lib/booking-conflicts'

export interface AllocatableFacility {
  id: string
  facilityName: string
}

export interface AllocatableUnit {
  id: string
  facilityId: string
  unitCode: string
  status: string
  condition: string
}

export interface UnitAllocationConflict {
  facilityId: string
  name: string
  requested: number
  available: number
}

function quantityOf(item: RequestedItem) {
  return Math.max(1, Number(item.quantity) || 1)
}

export function allocateFacilityUnits({
  requestedItems,
  facilities,
  units,
  reservedUnitIds,
  selectedUnitIds = [],
}: {
  requestedItems: RequestedItem[]
  facilities: AllocatableFacility[]
  units: AllocatableUnit[]
  reservedUnitIds: Set<string>
  selectedUnitIds?: string[]
}) {
  const requestedByFacility = new Map<string, number>()
  for (const item of requestedItems) {
    if (!item.facilityId) continue
    requestedByFacility.set(item.facilityId, (requestedByFacility.get(item.facilityId) ?? 0) + quantityOf(item))
  }

  const activeUnits = units.filter(
    (unit) => unit.status !== 'maintenance' && unit.status !== 'retired' && !reservedUnitIds.has(unit.id),
  )
  const selectedSet = new Set(selectedUnitIds)
  const selectedByFacility = new Map<string, AllocatableUnit[]>()

  if (selectedSet.size > 0) {
    for (const unit of activeUnits) {
      if (!selectedSet.has(unit.id)) continue
      const list = selectedByFacility.get(unit.facilityId) ?? []
      list.push(unit)
      selectedByFacility.set(unit.facilityId, list)
    }
  }

  const allocations: AllocatableUnit[] = []
  const conflicts: UnitAllocationConflict[] = []
  for (const facility of facilities) {
    const requested = requestedByFacility.get(facility.id) ?? 0
    if (requested === 0) continue

    const candidates = activeUnits.filter((unit) => unit.facilityId === facility.id)
    const manuallySelected = selectedByFacility.get(facility.id) ?? []
    const chosen = selectedSet.size > 0 ? manuallySelected : candidates.slice(0, requested)

    if (chosen.length !== requested) {
      conflicts.push({
        facilityId: facility.id,
        name: facility.facilityName,
        requested,
        available: selectedSet.size > 0 ? manuallySelected.length : candidates.length,
      })
      continue
    }
    allocations.push(...chosen)
  }

  const requiredCount = [...requestedByFacility.values()].reduce((total, quantity) => total + quantity, 0)
  if (selectedSet.size > 0 && allocations.length !== selectedSet.size) {
    const unexpected = [...selectedSet].filter((unitId) => !allocations.some((unit) => unit.id === unitId))
    if (unexpected.length > 0) {
      conflicts.push({ facilityId: 'manual-selection', name: 'Pilihan unit', requested: selectedSet.size, available: allocations.length })
    }
  }

  return { allocations, conflicts, requiredCount }
}

export function formatUnitAllocationConflict(conflicts: UnitAllocationConflict[]) {
  return conflicts
    .map((conflict) => `${conflict.name}: butuh ${conflict.requested}, unit siap ${conflict.available}`)
    .join('; ')
}
