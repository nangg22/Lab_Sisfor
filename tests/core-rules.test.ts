import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { validateBookingTiming } from '@/lib/booking-rules'
import { findEquipmentStockConflicts } from '@/lib/booking-conflicts'
import { allocateFacilityUnits } from '@/lib/facility-unit-allocation'
import { hasPermission } from '@/lib/permissions'
import { isTrustedMutationOrigin } from '@/lib/origin'
import { rateLimitMemory } from '@/lib/rate-limit'
import { statusAfterReturn } from '@/lib/facility-unit-lifecycle'

describe('aturan waktu WIB', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  it('menolak mulai kurang dari dua jam dan menerima tepat dua jam', () => {
    vi.setSystemTime(new Date('2026-12-02T00:00:00.000Z')) // 07:00 WIB
    expect(validateBookingTiming('2026-12-02', '08:59', '10:00')).toContain('minimal 2 jam')
    expect(validateBookingTiming('2026-12-02', '09:00', '10:00')).toBeNull()
  })
  it('menggunakan tanggal WIB saat server masih 00:30 WIB', () => {
    vi.setSystemTime(new Date('2026-12-01T17:30:00.000Z')) // 00:30 WIB, 2 Desember
    expect(validateBookingTiming('2026-12-01', '07:00', '08:00')).toContain('minimal 2 jam')
    expect(validateBookingTiming('2026-12-02', '07:00', '08:00')).toBeNull()
  })
})

describe('room, equipment, dan unit fisik', () => {
  const facilities = [{ id: 'pc', facilityName: 'PC', quantity: 2, isBorrowable: true }]
  it('mengizinkan dua peminjaman alat paralel saat stok cukup', () => {
    expect(findEquipmentStockConflicts({ requestedItems: [{ facilityId: 'pc', name: 'PC', quantity: 1 }], facilities, existingBookings: [{ id: 'a', bookingType: 'EQUIPMENT', startTime: '08:00', endTime: '10:00', includedItems: [{ facilityId: 'pc', name: 'PC', quantity: 1 }] }], startTime: '08:00', endTime: '10:00' })).toHaveLength(0)
  })
  it('menolak stok terlampaui dan room penuh yang overlap', () => {
    const over = findEquipmentStockConflicts({ requestedItems: [{ facilityId: 'pc', name: 'PC', quantity: 2 }], facilities, existingBookings: [{ id: 'a', bookingType: 'EQUIPMENT', startTime: '08:00', endTime: '10:00', includedItems: [{ facilityId: 'pc', name: 'PC', quantity: 1 }] }], startTime: '08:00', endTime: '10:00' })
    expect(over[0]?.available).toBe(1)
    expect(findEquipmentStockConflicts({ requestedItems: [{ facilityId: 'pc', name: 'PC', quantity: 1 }], facilities, existingBookings: [{ id: 'room', bookingType: 'ROOM', startTime: '08:00', endTime: '10:00', includedItems: null }], startTime: '08:00', endTime: '10:00' })[0]?.available).toBe(0)
  })
  it('mengabaikan unit maintenance dan retired', () => {
    const result = allocateFacilityUnits({ requestedItems: [{ facilityId: 'pc', name: 'PC', quantity: 1 }], facilities, units: [{ id: '1', facilityId: 'pc', unitCode: 'PC-01', status: 'maintenance', condition: 'rusak_berat' }, { id: '2', facilityId: 'pc', unitCode: 'PC-02', status: 'retired', condition: 'rusak_berat' }], reservedUnitIds: new Set() })
    expect(result.allocations).toHaveLength(0)
    expect(result.conflicts[0]?.available).toBe(0)
  })
  it('mengubah unit rusak berat menjadi maintenance saat dikembalikan', () => {
    expect(statusAfterReturn('baik')).toBe('available')
    expect(statusAfterReturn('rusak_berat')).toBe('maintenance')
  })
})

describe('permission, rate limit, dan origin guard', () => {
  it('menghormati matriks RBAC', () => {
    expect(hasPermission('mahasiswa', 'booking:create')).toBe(true)
    expect(hasPermission('mahasiswa', 'booking:approve')).toBe(false)
    expect(hasPermission('admin', 'lab:manage')).toBe(true)
  })
  it('membatasi request setelah limit tercapai', () => {
    const policy = { limit: 2, windowMs: 60_000 }
    expect(rateLimitMemory(`test-${Date.now()}-rate`, policy).allowed).toBe(true)
    const key = `test-${Date.now()}-rate-2`
    expect(rateLimitMemory(key, policy).allowed).toBe(true)
    expect(rateLimitMemory(key, policy).allowed).toBe(true)
    expect(rateLimitMemory(key, policy).allowed).toBe(false)
  })
  it('hanya menerima origin yang sama dengan host', () => {
    expect(isTrustedMutationOrigin(new Request('https://sip-lab.test/api/bookings', { method: 'POST', headers: { host: 'sip-lab.test', origin: 'https://sip-lab.test' } }))).toBe(true)
    expect(isTrustedMutationOrigin(new Request('https://sip-lab.test/api/bookings', { method: 'POST', headers: { host: 'sip-lab.test', origin: 'https://evil.test' } }))).toBe(false)
  })
})
