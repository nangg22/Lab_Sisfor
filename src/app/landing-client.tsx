'use client'

import Link from 'next/link'
import Image from 'next/image'
import { CalendarDays, Clock, ShieldCheck, ArrowRight } from 'lucide-react'
import { Grainient } from '@/components/ui/Grainient.jsx'

/* Broken White dominant → warm Maroon — no black */
const BG = ['#F6F1E7', '#EFE2D6', '#B85A6B', '#6B1C2B']

/* ── Press-physics link ───────────────────────────────────────── */
function PressLink({
  href, primary, children,
}: { href: string; primary?: boolean; children: React.ReactNode }) {
  const s: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 8,
    padding: '11px 20px', borderRadius: 12,
    fontWeight: primary ? 900 : 800,
    fontSize: 'clamp(0.82rem, 1.4vw, 0.95rem)',
    color:           primary ? '#F6F1E7' : '#5C1624',
    backgroundColor: primary ? '#5C1624' : 'rgba(246,241,231,0.95)',
    border:    '2px solid #1F1A17',
    boxShadow: '4px 4px 0 0 #1F1A17',
    textDecoration: 'none',
    whiteSpace: 'nowrap',
    transition: 'transform 100ms ease, box-shadow 100ms ease, background-color 100ms ease',
  }
  return (
    <Link href={href} style={s}
      onMouseEnter={e => { const el = e.currentTarget as HTMLAnchorElement; el.style.transform='translate(-1px,-1px)'; el.style.boxShadow='5px 5px 0 0 #1F1A17'; el.style.backgroundColor = primary ? '#732031' : '#F6F1E7' }}
      onMouseLeave={e => { const el = e.currentTarget as HTMLAnchorElement; el.style.transform=''; el.style.boxShadow='4px 4px 0 0 #1F1A17'; el.style.backgroundColor = primary ? '#5C1624' : 'rgba(246,241,231,0.95)' }}
      onMouseDown={e  => { const el = e.currentTarget as HTMLAnchorElement; el.style.transform='translate(2px,2px)'; el.style.boxShadow='none' }}
      onMouseUp={e    => { const el = e.currentTarget as HTMLAnchorElement; el.style.transform=''; el.style.boxShadow='4px 4px 0 0 #1F1A17' }}
    >
      {children}
    </Link>
  )
}

/* ── Feature card — icon-left header + larger description ────── */
function Card({
  iconBg, Icon, title, desc, delay,
}: {
  iconBg: string
  Icon: React.ElementType; title: string; desc: string; delay: string
}) {
  return (
    <div
      className={`rounded-2xl border-2 p-5 sm:p-6 flex flex-col hover:-translate-y-1 transition-all duration-200 animate-card-idle ${delay}`}
      style={{
        backgroundColor: 'rgba(246,241,231,0.95)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderColor: 'rgba(92,22,36,0.25)',
        boxShadow: '0 10px 28px -10px rgba(92,22,36,0.22)',
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(92,22,36,0.55)' }}
      onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(92,22,36,0.25)' }}
    >
      {/* Top row: icon left + title right */}
      <div className="flex items-center gap-3.5">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: iconBg, color: '#F6F1E7' }}
        >
          <Icon style={{ width: 20, height: 20 }} strokeWidth={2.3} aria-hidden="true" />
        </div>
        <h3
          className="font-extrabold leading-snug text-left"
          style={{ fontSize: 'clamp(15px, 1.5vw, 18px)', color: '#4A101C' }}
        >
          {title}
        </h3>
      </div>

      {/* Description */}
      <p
        className="mt-3.5 leading-relaxed font-medium text-left"
        style={{ fontSize: 'clamp(13px, 1.3vw, 15px)', color: 'rgba(74,16,28,0.82)' }}
      >
        {desc}
      </p>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════
   LANDING CLIENT
══════════════════════════════════════════════════════════════ */
export function LandingClient() {
  return (
    /*
     * Desktop (lg+): h-dvh overflow-hidden = 1 exact viewport, no scroll.
     * Mobile      : min-h-dvh, overflow-y-auto = scrollable naturally.
     */
    <div className="relative min-h-dvh lg:h-dvh">

      {/* Grainient fixed background */}
      <div className="fixed inset-0 z-0" aria-hidden="true">
        <Grainient
          colors={BG}
          type="linear"
          angle={155}
          flow={0.45}
          silk={0.20}
          grainAmount={0.05}
          grainSize={1.1}
          speed={0.6}
          softness={1}
          contrast={0.95}
          saturation={0.95}
          scale={1.15}
          interactive={true}
          stir={0.7}
          clickSwirl={true}
          intro={true}
          style={{ width: '100%', height: '100%' }}
        />
      </div>

      {/*
       * Content wrapper:
       *   Mobile  → overflow-y-auto (scroll), justify-start, padded top/bottom
       *   Desktop → overflow-hidden,  justify-between, same height as viewport
       */}
      <div
        className="relative z-10 min-h-dvh lg:h-dvh overflow-x-hidden overflow-y-auto lg:overflow-hidden flex flex-col justify-between px-4 sm:px-6 lg:px-8 pt-8 pb-6 lg:py-6"
      >
        {/* ══ MAIN (hero + cards) ══ */}
        <main className="flex-1 flex flex-col items-center justify-start lg:justify-center max-w-5xl w-full mx-auto gap-6 sm:gap-8 lg:gap-9">

          <section className="flex flex-col items-center text-center gap-4 w-full">

            {/* Brand lockup — logo + pill, always 1 line */}
            <div className="flex items-center justify-center gap-2.5 sm:gap-3.5 max-w-full animate-badge-bob">

              {/* Logo box */}
              <div
                className="w-10 h-10 sm:w-14 sm:h-14 rounded-xl bg-[#F6F1E7] p-1.5 flex items-center justify-center shrink-0"
                style={{
                  border: '2px solid rgba(92,22,36,0.30)',
                  boxShadow: '0 6px 18px -6px rgba(92,22,36,0.25)',
                }}
              >
                <Image
                  src="/logo-sisfor.svg"
                  alt="Logo SISFOR UISI"
                  width={72}
                  height={72}
                  priority
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  draggable={false}
                />
              </div>

              {/* Pill with sheen */}
              <div
                className="relative overflow-hidden inline-flex items-center px-3.5 py-1.5 sm:px-5 sm:py-2 rounded-full max-w-full"
                style={{
                  backgroundColor: '#5C1624',
                  color: '#F6F1E7',
                  border: '1px solid #7E2436',
                  boxShadow: '0 8px 20px -8px rgba(92,22,36,0.45)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#F6F1E7]/35 to-transparent animate-sheen"
                />
                <span
                  className="relative z-10 font-extrabold uppercase whitespace-nowrap"
                  style={{
                    fontSize: 'clamp(11px, 3.2vw, 18px)',
                    letterSpacing: 'clamp(0.05em, 0.5vw, 0.12em)',
                  }}
                >
                  SIP-Lab Sisfor · UISI
                </span>
              </div>
            </div>

            {/* Title */}
            <h1
              className="mt-4 text-center font-black tracking-tight text-[#4A101C] leading-[1.12]"
              style={{ fontSize: 'clamp(24px, 6.8vw, 52px)' }}
            >
              <span className="block">Peminjaman Lab</span>
              <span className="block mt-1 whitespace-nowrap">
                <span
                  style={{
                    color: '#7E2436',
                    textDecoration: 'underline',
                    textDecorationColor: 'rgba(92,22,36,0.30)',
                    textDecorationThickness: 'clamp(2px, 0.4vw, 4px)',
                    textUnderlineOffset: 'clamp(5px, 0.8vw, 8px)',
                  }}
                >
                  Lebih Mudah &amp; Cepat
                </span>
              </span>
            </h1>

            {/* Subtitle */}
            <p
              className="max-w-xl font-medium"
              style={{ fontSize: 'clamp(0.8rem, 1.5vw, 1rem)', color: 'rgba(74,16,28,0.72)', lineHeight: 1.65 }}
            >
              Ajukan jadwal peminjaman, pantau ketersediaan slot real-time, dan peroleh persetujuan resmi tanpa antre manual.
            </p>

            {/* CTA buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
              <PressLink href="/auth/register" primary>
                Mulai Sekarang
                <span className="animate-arrow-nudge" aria-hidden="true">
                  <ArrowRight style={{ width: 17, height: 17 }} strokeWidth={2.5} />
                </span>
              </PressLink>
              <PressLink href="/auth/login">
                Sudah Punya Akun
              </PressLink>
            </div>
          </section>

          {/* Feature cards */}
          <section
            className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 w-full"
            aria-label="Fitur utama SIP-Lab"
          >
            <Card
              iconBg="#5C1624"
              Icon={CalendarDays}
              title="Jadwal Live Matrix"
              desc="Lihat matriks ketersediaan jam operasional per laboratorium secara interaktif dan real-time."
              delay="animate-card-idle-d1"
            />
            <Card
              iconBg="#731F30"
              Icon={Clock}
              title="Pengajuan & Notifikasi"
              desc="Pilih slot kosong, kirim pengajuan dalam hitungan detik, dan terima notifikasi instan saat disetujui."
              delay="animate-card-idle-d2"
            />
            <Card
              iconBg="#8E2D40"
              Icon={ShieldCheck}
              title="SOP & Tiket Digital"
              desc="Cetak tiket peminjaman resmi ber-ID unik untuk verifikasi serah terima kunci laboratorium."
              delay="animate-card-idle-d3"
            />
          </section>
        </main>

        {/* Footer */}
        <footer className="shrink-0 pt-4 lg:pt-2 pb-2 text-center">
          <p
            className="text-xs sm:text-[13px] font-semibold tracking-wide"
            style={{
              color: 'rgba(246,241,231,0.95)',
              textShadow: '0 1px 2px rgba(74,16,28,0.55)',
            }}
          >
            SIP-Lab Sisfor · Sistem Informasi UISI · Kampus B UISI Gresik
          </p>
        </footer>
      </div>
    </div>
  )
}
