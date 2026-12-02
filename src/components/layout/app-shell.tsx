'use client'

import { useState } from 'react'
import { Sidebar } from './sidebar'
import { Header } from './header'
import { ColorOSDock } from './coloros-dock'
import type { RoleCode } from '@/db/schema'

interface Props {
  children: React.ReactNode
  userName: string
  userRole: RoleCode
  pendingCount: number
}

/*
 * Layout geometry:
 *
 * Desktop (md+):
 *   Sidebar : fixed, full-height, left-0, h-20 brand header, border-r-2
 *   Header  : sticky top-3, floating glassmorphism pill, h-14, mx-6
 *   Main    : pt-4 so content clears the floating header (top-3 + h-14 = ~68px)
 *
 * Mobile (< md):
 *   Header  : sticky top-3, floating pill h-12
 *   Main    : pt-5 so content clears floating header (top-3 + h-12 = ~60px)
 *   Bottom dock is fixed; pb-28 prevents content clipping under it.
 *
 * Sidebar offset (desktop only):
 *   open   → w-72 (288px) → md:pl-72
 *   closed → w-20 (80px)  → md:pl-20
 */

export function AppShell({ children, userName, userRole, pendingCount }: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const isAdmin = userRole === 'admin'

  return (
<<<<<<< Updated upstream
    <div className="min-h-screen bg-[#E6DEC8]">
=======
    <div className="flex min-h-screen bg-slate-50">
>>>>>>> Stashed changes
      <a href="#main-content" className="skip-link">Langsung ke konten utama</a>

      <Sidebar
        userName={userName}
        userRole={userRole}
        pendingCount={pendingCount}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((open) => !open)}
      />

<<<<<<< Updated upstream
      <div
        className={`flex flex-col min-h-screen ${sidebarOpen ? 'md:pl-72' : 'md:pl-20'}`}
        style={{ transition: 'padding-left 220ms cubic-bezier(0.22,1,0.36,1)' }}
      >
        <Header isAdmin={isAdmin} isStaff={isStaff} />

        <main
          id="main-content"
          tabIndex={-1}
          className={[
            'flex-1 outline-none',
            /*
             * Mobile  : header sticky top-3 h-12 → bottom at ~60px
             *           pt-5 (20px) gives 8px gap below pill
             *           pb-28 clears fixed bottom dock
             *           px-3 horizontal gutter
             */
            'pt-5 pb-28 px-3',
            'sm:pt-6 sm:pb-28 sm:px-4',
            /*
             * Desktop : header sticky top-3 h-14 → bottom at ~68px
             *           pt-4 provides ~8px gap below the floating pill
             *           pb-10 standard bottom padding (no dock on desktop)
             *           px-6 matches lg:mx-6 of the header
             */
            'md:pt-4 md:pb-10 md:px-6',
            'lg:px-8',
          ].join(' ')}
        >
          <div className="mx-auto max-w-6xl">
            {children}
          </div>
=======
      <div className="flex flex-1 min-w-0 flex-col min-h-screen">
        <Header isAdmin={isAdmin} />
        <main id="main-content" tabIndex={-1} className="flex-1 w-full px-4 py-4 pb-36 outline-none sm:px-6 sm:pb-32 lg:px-8 lg:py-6 md:pb-8">
          <div className="mx-auto w-full max-w-[1680px]">{children}</div>
>>>>>>> Stashed changes
        </main>
      </div>

      <ColorOSDock userRole={userRole} pendingCount={pendingCount} />
    </div>
  )
}
