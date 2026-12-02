'use client'

export function AddUserButton() {
  return (
    <button
      type="button"
      onClick={() =>
        alert(
          'Tambah pengguna baru melalui halaman Registrasi atau integrasi SSO UISI.',
        )
      }
      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#1F1A17] px-4 py-2.5 text-sm font-black whitespace-nowrap"
      style={{ backgroundColor: '#5C1624', color: '#F6F1E7', boxShadow: '3px 3px 0 0 #1F1A17' }}
    >
      + Tambah Pengguna
    </button>
  )
}
