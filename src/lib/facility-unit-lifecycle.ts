export type UnitCondition = 'baik' | 'rusak_ringan' | 'rusak_berat'

export function statusAfterReturn(condition: UnitCondition) {
  return condition === 'baik' ? 'available' : 'maintenance'
}
