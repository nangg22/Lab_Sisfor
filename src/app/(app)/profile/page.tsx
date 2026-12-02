import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { db } from '@/db'
import { users } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { RoleBadge } from '@/components/ui/badge'
import { ProfileForm } from './profile-form'
import { ChangePasswordForm } from './change-password-form'
import { LogoutButton } from './logout-button'
import { User, KeyRound, Mail, Hash, CalendarDays, ShieldCheck } from 'lucide-react'

export default async function ProfilePage() {
  const session = await auth()
  if (!session?.user) redirect('/auth/login')

  const [profile] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1)
  if (!profile) redirect('/auth/login')

  const infoRows = [
    {
      label: 'NIM / NIP',
      value: profile.institutionalId ?? '—',
      icon: Hash,
    },
    {
      label: 'Email',
      value: profile.email,
      icon: Mail,
    },
    {
      label: 'Bergabung',
      value: profile.createdAt.toLocaleDateString('id-ID', {
        year: 'numeric', month: 'long', day: 'numeric',
      }),
      icon: CalendarDays,
    },
  ]

  const avatarInitial = profile.fullName.charAt(0).toUpperCase()

  return (
    /* Full-width container matches other pages */
    <div className="w-full space-y-5">

      {/* Page heading */}
      <div>
        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#1F1A17]">Profil Saya</h1>
        <p className="text-sm font-bold text-[#574E48] mt-0.5">Kelola informasi akun Anda.</p>
      </div>

      {/*
       * 2-column grid on lg+:
       *   left  (5/12) — identity card + security card
       *   right (7/12) — edit forms
       */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">

        {/* ── Left column ──────────────────────────────────────────────── */}
        <div className="lg:col-span-5 flex flex-col gap-5">

          {/* Identity card */}
          <div className="neo-card overflow-hidden">
            {/* Solid header band — Forest Green */}
            <div
              className="px-5 py-5 border-b-2 border-[#1F1A17]"
              style={{ backgroundColor: '#1B4332' }}
            >
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#1F1A17] text-2xl font-black shadow-[2px_2px_0px_0px_#1F1A17]"
                  style={{ backgroundColor: '#D4952A', color: '#1F1A17' }}
                >
                  {avatarInitial}
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-black leading-tight truncate" style={{ color: '#F6F1E7' }}>
                    {profile.fullName}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <RoleBadge role={profile.role} />
                  </div>
                </div>
              </div>
            </div>

            {/* Info rows */}
            <div className="divide-y divide-[#CFC5B2]">
              {infoRows.map((row, i) => {
                const Icon = row.icon
                return (
                  <div
                    key={row.label}
                    className="flex items-start gap-3 px-5 py-3.5"
                    style={{ backgroundColor: i % 2 === 0 ? '#F6F1E7' : '#EDE6D8' }}
                  >
                    <div
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#CFC5B2] mt-0.5"
                      style={{ backgroundColor: '#E6DEC8' }}
                    >
                      <Icon className="h-3.5 w-3.5" style={{ color: '#574E48' }} strokeWidth={2} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] font-black uppercase tracking-wider" style={{ color: '#857A73' }}>
                        {row.label}
                      </span>
                      <span className="block text-sm font-bold break-all mt-0.5" style={{ color: '#1F1A17' }}>
                        {row.value}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Verification status */}
            <div
              className="flex items-center gap-2.5 px-5 py-3 border-t-2 border-[#CFC5B2]"
              style={{ backgroundColor: '#F6F1E7' }}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: '#1B4332' }} strokeWidth={2} />
              <span className="text-xs font-bold" style={{ color: '#574E48' }}>
                Status:{' '}
                <span className="font-black" style={{ color: '#1B4332' }}>
                  {profile.verificationStatus === 'ACTIVE' ? 'Akun Terverifikasi' : profile.verificationStatus}
                </span>
              </span>
            </div>
          </div>

          {/* Security card */}
          <div className="neo-card overflow-hidden">
            <div
              className="border-b-2 border-[#1F1A17] px-5 py-3 flex items-center gap-2"
              style={{ backgroundColor: '#EFE8DA' }}
            >
              <ShieldCheck className="h-4 w-4" style={{ color: '#574E48' }} strokeWidth={2} />
              <h3 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Keamanan Akun</h3>
            </div>
            <div className="p-5" style={{ backgroundColor: '#F6F1E7' }}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-bold leading-relaxed" style={{ color: '#574E48' }}>
                  Keluar setelah selesai menggunakan perangkat ini untuk menjaga keamanan akun.
                </p>
                <LogoutButton />
              </div>
            </div>
          </div>
        </div>

        {/* ── Right column ─────────────────────────────────────────────── */}
        <div className="lg:col-span-7 flex flex-col gap-5">

          {/* Edit profile */}
          <div className="neo-card overflow-hidden">
            <div
              className="border-b-2 border-[#1F1A17] px-5 py-3 flex items-center gap-2"
              style={{ backgroundColor: '#EFE8DA' }}
            >
              <User className="h-4 w-4" style={{ color: '#574E48' }} strokeWidth={2} />
              <h3 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Edit Profil</h3>
            </div>
            <div className="p-6 sm:p-7" style={{ backgroundColor: '#F6F1E7' }}>
              <ProfileForm
                userId={profile.id}
                initialFullName={profile.fullName}
                initialInstitutionalId={profile.institutionalId ?? ''}
                role={profile.role}
              />
            </div>
          </div>

          {/* Change password */}
          <div className="neo-card overflow-hidden">
            <div
              className="border-b-2 border-[#1F1A17] px-5 py-3 flex items-center gap-2"
              style={{ backgroundColor: '#EFE8DA' }}
            >
              <KeyRound className="h-4 w-4" style={{ color: '#574E48' }} strokeWidth={2} />
              <h3 className="text-xs font-black uppercase tracking-wider text-[#1F1A17]">Ganti Kata Sandi</h3>
            </div>
            <div className="p-6 sm:p-7" style={{ backgroundColor: '#F6F1E7' }}>
              <ChangePasswordForm />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
