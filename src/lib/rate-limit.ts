import { NextResponse } from 'next/server'

export interface RateLimitPolicy {
  limit: number
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterSeconds: number
}

const windows = new Map<string, number[]>()
const MAX_BUCKETS = 10_000
let cleanupTimer: ReturnType<typeof setInterval> | undefined

export const RATE_LIMITS = {
  login: { limit: 10, windowMs: 15 * 60 * 1000 },
  register: { limit: 5, windowMs: 60 * 60 * 1000 },
  passwordResetRequest: { limit: 5, windowMs: 60 * 60 * 1000 },
  passwordResetSubmit: { limit: 10, windowMs: 60 * 60 * 1000 },
  bookingCreate: { limit: 20, windowMs: 15 * 60 * 1000 },
  adminDecision: { limit: 60, windowMs: 15 * 60 * 1000 },
  adminReturn: { limit: 60, windowMs: 15 * 60 * 1000 },
  labBlock: { limit: 30, windowMs: 15 * 60 * 1000 },
} as const satisfies Record<string, RateLimitPolicy>

function startCleanupTimer() {
  if (cleanupTimer) return

  cleanupTimer = setInterval(() => {
    const now = Date.now()
    for (const [key, timestamps] of windows) {
      const active = timestamps.filter((timestamp) => timestamp > now - 60 * 60 * 1000)
      if (active.length === 0) windows.delete(key)
      else windows.set(key, active)
    }
  }, 10 * 60 * 1000)

  // Do not keep a Node.js process alive solely for housekeeping.
  const timer = cleanupTimer as ReturnType<typeof setInterval> & { unref?: () => void }
  timer.unref?.()
}

export function getClientIp(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown'
  return request.headers.get('x-real-ip')?.trim() || 'unknown'
}

export function rateLimit(key: string, policy: RateLimitPolicy): RateLimitResult {
  startCleanupTimer()

  const now = Date.now()
  const timestamps = (windows.get(key) ?? []).filter((timestamp) => timestamp > now - policy.windowMs)

  if (timestamps.length >= policy.limit) {
    const oldest = timestamps[0] ?? now
    return {
      allowed: false,
      limit: policy.limit,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + policy.windowMs - now) / 1000)),
    }
  }

  if (!windows.has(key) && windows.size >= MAX_BUCKETS) {
    const oldestKey = windows.keys().next().value as string | undefined
    if (oldestKey) windows.delete(oldestKey)
  }

  timestamps.push(now)
  windows.set(key, timestamps)
  return {
    allowed: true,
    limit: policy.limit,
    remaining: Math.max(0, policy.limit - timestamps.length),
    retryAfterSeconds: 0,
  }
}

export function rateLimitRequest(
  request: Request,
  scope: string,
  policy: RateLimitPolicy,
  identity?: string,
) {
  const ip = getClientIp(request)
  return rateLimit(`${scope}:${identity ?? 'anonymous'}:${ip}`, policy)
}

export function rateLimitHeaders(result: RateLimitResult) {
  const headers = new Headers({
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
  })
  if (!result.allowed) headers.set('Retry-After', String(result.retryAfterSeconds))
  return headers
}

export function rateLimitResponse(result: RateLimitResult, message = 'Terlalu banyak permintaan. Silakan coba lagi nanti.') {
  return NextResponse.json(
    {
      error: message,
      code: 'RATE_LIMITED',
      retryAfter: result.retryAfterSeconds,
    },
    { status: 429, headers: rateLimitHeaders(result) },
  )
}
