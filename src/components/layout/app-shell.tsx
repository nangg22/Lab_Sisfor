'use client'

import { useState } from 'react'
import { Sidebar } from './sidebar'
import { Header } from './header'
import { ColorOSDock } from './coloros-dock'
import { ThemeProvider } from './ThemeProvider'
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
    <div className="flex min-h-screen bg-slate-50">
      <a href="#main-content" className="skip-link">Langsung ke konten utama</a>

      <Sidebar
        userName={userName}
        userRole={userRole}
        pendingCount={pendingCount}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((open) => !open)}
      />

      <div className="flex flex-1 min-w-0 flex-col min-h-screen">
        <ThemeProvider>
          <Header isAdmin={isAdmin} />
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 w-full pt-5 pb-28 px-3 outline-none sm:pt-6 sm:pb-28 sm:px-4 md:pt-4 md:pb-10 md:px-6 lg:px-8"
          >
            <div className="mx-auto w-full max-w-[1680px]">
              {children}
            </div>
          </main>
        </ThemeProvider>
      </div>

      <ColorOSDock userRole={userRole} pendingCount={pendingCount} />
    </div>
  )
}
