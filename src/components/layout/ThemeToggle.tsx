'use client'

import { useSyncExternalStore } from 'react'
import { Sun, Moon } from 'lucide-react'

function subscribeTheme(callback: () => void) {
  const observer = new MutationObserver(callback)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
  return () => observer.disconnect()
}

const getDarkSnapshot = () => document.documentElement.classList.contains('dark')
const getServerSnapshot = () => false
const subscribeNoop = () => () => {}
const getMountedSnapshot = () => true

export function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribeTheme, getDarkSnapshot, getServerSnapshot)
  const mounted = useSyncExternalStore(subscribeNoop, getMountedSnapshot, getServerSnapshot)

  function toggle() {
    const next = !isDark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
  }

  if (!mounted) {
    return (
      <button
        disabled
        aria-label="Toggle dark mode"
        className="h-9 w-9 flex items-center justify-center rounded-xl border opacity-0"
      />
    )
  }

  return (
    <button
      onClick={toggle}
      aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      title={isDark ? 'Mode Terang' : 'Mode Gelap'}
      className={[
        'h-9 w-9 flex items-center justify-center rounded-xl border',
        'transition-all duration-150',
        isDark
          ? 'bg-amber-300 border-[#1F1A17] text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17]'
          : 'bg-white/70 border-[#1F1A17]/20 text-[#574E48] hover:bg-white hover:border-[#1F1A17]/40',
      ].join(' ')}
    >
      {isDark ? <Sun className="h-4 w-4" strokeWidth={2.5} /> : <Moon className="h-4 w-4" strokeWidth={2} />}
    </button>
  )
}
