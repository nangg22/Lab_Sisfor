'use client'

/**
 * NeoSkeleton — simple loading placeholder for page skeletons.
 * Matches the neo-brutalism design system with pulsing animation.
 */

import { useEffect, useState } from 'react'

export interface SkeletonProps {
  className?: string
  height?: string | number
  width?: string | number
  radius?: string
  pulse?: boolean
}

export function Skeleton({
  className = '',
  height,
  width,
  radius = '6px',
  pulse = true,
}: SkeletonProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const style: React.CSSProperties = {
    ...(height ? { height } : {}),
    ...(width ? { width } : {}),
    borderRadius: radius,
    background: pulse ? 'linear-gradient(90deg, #F6F1E7 25%, #EDE6D8 50%, #F6F1E7 75%)' : '#EDE6D8',
    backgroundSize: pulse ? '200% 100%' : 'auto',
    animation: pulse ? 'skeleton-pulse 1.5s ease-in-out infinite' : 'none',
    display: 'inline-block',
  }

  return (
    <div className={className} style={style} />
  )
}
