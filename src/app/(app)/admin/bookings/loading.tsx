'use client'

/**
 * Admin Bookings Loading Skeleton
 * Shown while fetching booking data on /admin/bookings
 */

import { Skeleton } from '@/components/ui/skeleton'

export default function AdminBookingsLoading() {
  return (
    <div className="neo-card p-6 space-y-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-8 w-full" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="h-10 w-full rounded-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-8 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  )
}
