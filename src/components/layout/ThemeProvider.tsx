'use client'

import { useEffect } from 'react'

/**
 * ThemeProvider — only applies the saved theme preference on mount.
 * Does NOT render any button. The toggle button lives in ThemeToggle.tsx.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const stored = localStorage.getItem('theme')
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const useDark = stored === 'dark' || (!stored && prefersDark)

    document.documentElement.classList.toggle('dark', useDark)
  }, [])

  return <>{children}</>
}
