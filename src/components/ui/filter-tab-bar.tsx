'use client'

import { useRef, useEffect, useState, useLayoutEffect, useCallback } from 'react'

export interface FilterTab {
  value: string
  label: string
  badge?: number
}

interface Props {
  tabs: FilterTab[]
  activeValue: string
  onTabChange: (value: string) => void
  /** className applied to the scrollable wrapper */
  className?: string
}

/**
 * FilterTabBar — sliding pill indicator with content-direction awareness.
 *
 * The active background pill uses `transform: translateX` + width transitions
 * so it glides smoothly between tabs rather than jumping.
 * Direction is tracked so callers can animate content left/right.
 */
export function FilterTabBar({ tabs, activeValue, onTabChange, className = '' }: Props) {
  const containerRef  = useRef<HTMLDivElement>(null)
  const tabRefs       = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0 })
  const [mounted, setMounted] = useState(false)

  // Measure and position the pill under the active tab
  const measureActive = useCallback(() => {
    const btn = tabRefs.current.get(activeValue)
    const wrap = containerRef.current
    if (!btn || !wrap) return

    const wrapRect = wrap.getBoundingClientRect()
    const btnRect  = btn.getBoundingClientRect()

    setPillStyle({
      left:  btnRect.left - wrapRect.left + wrap.scrollLeft,
      width: btnRect.width,
    })
  }, [activeValue])

  // Run after paint so dimensions are stable
  useLayoutEffect(() => {
    measureActive()
    setMounted(true)
  }, [measureActive])

  // Re-measure on resize
  useEffect(() => {
    const ro = new ResizeObserver(measureActive)
    if (containerRef.current) ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [measureActive])

  return (
    <div
      ref={containerRef}
      className={`relative flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none ${className}`}
      role="tablist"
      style={{ scrollbarWidth: 'none' }}
    >
      {/* Sliding background pill */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 h-full rounded-full border-2 border-[#1F1A17]"
        style={{
          backgroundColor: '#5C1624',
          left:  pillStyle.left,
          width: pillStyle.width,
          boxShadow: '2px 2px 0px 0px #1F1A17',
          transition: mounted
            ? 'left 220ms cubic-bezier(0.22,1,0.36,1), width 220ms cubic-bezier(0.22,1,0.36,1)'
            : 'none',
        }}
      />

      {tabs.map((tab) => {
        const isActive = tab.value === activeValue
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={isActive}
            ref={(el) => {
              if (el) tabRefs.current.set(tab.value, el)
              else tabRefs.current.delete(tab.value)
            }}
            onClick={() => onTabChange(tab.value)}
            className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-black transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4952A]/50 focus-visible:ring-offset-1 min-h-[36px]"
            style={{
              color: isActive ? '#F6F1E7' : '#574E48',
            }}
          >
            {tab.label}
            {tab.badge !== undefined && tab.badge > 0 && (
              <span
                className="inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-black leading-none border"
                style={
                  isActive
                    ? { backgroundColor: '#1F1A17', color: '#F6F1E7', borderColor: '#1F1A17' }
                    : { backgroundColor: '#C43127', color: '#F6F1E7', borderColor: '#A1241C' }
                }
              >
                {tab.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
