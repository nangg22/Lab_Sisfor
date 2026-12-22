'use client'

import { useState } from 'react'
import { signOut } from 'next-auth/react'
import { LogOut } from 'lucide-react'
import { NeoModal } from '@/components/ui/neo-modal'

export function LogoutButton() {
  const [loading, setLoading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  async function handleLogout() {
    setConfirmOpen(true)
  }

  async function executeLogout() {
    setLoading(true)
    await signOut({ callbackUrl: '/auth/login?logged_out=1' })
    setConfirmOpen(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {loading ? 'Keluar...' : 'Keluar dari Akun'}
      </button>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <NeoModal
          isOpen={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={executeLogout}
          title="Keluar dari Akun"
          description="Anda akan keluar dari akun ini. Lanjutkan?"
          confirmLabel="Ya, Keluar"
          cancelLabel="Batal"
          variant="warning"
          isLoading={loading}
        />
      )}
    </>
  )
}
