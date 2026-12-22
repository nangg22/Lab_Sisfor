'use client'

import { useEffect, useState } from 'react'
import { Sun, Moon } from 'lucide-react'

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // Read current state from DOM (set by ThemeProvider)
    setIsDark(document.documentElement.classList.contains('dark'))
  }, [])

  function toggle() {
    const next = !isDark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setIsDark(next)
  }

  // Avoid hydration mismatch — render neutral until mounted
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
      {isDark
        ? <Sun  className="h-4 w-4" strokeWidth={2.5} />
        : <Moon className="h-4 w-4" strokeWidth={2}   />}
    </button>
  )
}
