'use client'

/**
 * Admin Bookings Error Boundary
 */

export default function AdminBookingsError({
  error: _error,
  reset,
}: {
  error: Error
  reset: () => void
}) {
  return (
    <div className="neo-card p-6 text-center max-w-md mx-auto">
      <div className="flex flex-col items-center gap-4 mb-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg border-2 border-[#1F1A17] text-[#1F1A17]" style={{ backgroundColor: '#FADFD9' }}>
          <span className="text-2xl">⚠️</span>
        </div>
        <h3 className="text-base font-black uppercase tracking-tight text-[#5C1624]">
          Gagal Memuat Data Booking
        </h3>
        <p className="text-sm font-medium text-[#574E48]">
          Terjadi kesalahan saat memuat daftar peminjaman.
        </p>
      </div>

      <button
        onClick={() => reset()}
        className="neo-btn neo-btn-primary px-6 py-2.5 text-xs font-black"
      >
        Coba Lagi
      </button>
    </div>
  )
}
