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

/**
 * Redis-based rate limiter using Upstash REST API (works in serverless).
 * Falls back to in-memory for development if no Redis configured.
 */

// Check if Redis is configured
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN
const USE_REDIS = !!REDIS_URL && !!REDIS_TOKEN

// In-memory fallback (development only)
const windows = new Map<string, number[]>()
const MAX_BUCKETS = 10_000
let cleanupTimer: ReturnType<typeof setInterval> | undefined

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

  const timer = cleanupTimer as ReturnType<typeof setInterval> & { unref?: () => void }
  timer.unref?.()
}

function getClientIp(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown'
  return request.headers.get('x-real-ip')?.trim() || 'unknown'
}

/**
 * Redis-based rate limit using Upstash REST API
 */
async function rateLimitRedis(
  key: string,
  policy: RateLimitPolicy
): Promise<RateLimitResult> {
  const now = Date.now()
  const windowSec = Math.ceil(policy.windowMs / 1000)
  const windowStart = now - policy.windowMs

  try {
    // Use Upstash REST API: sorted set with timestamps as scores
    const response = await fetch(`${REDIS_URL}/zremrangebyscore/${encodeURIComponent(key)}/0/${windowStart}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${REDIS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) throw new Error('Redis cleanup failed')

    // Count current entries in window
    const countResponse = await fetch(`${REDIS_URL}/zcard/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${REDIS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    })

    if (!countResponse.ok) throw new Error('Redis count failed')

    const countData = await countResponse.json()
    const currentCount = countData.result as number

    if (currentCount >= policy.limit) {
      // Get oldest entry to calculate retry-after
      const oldestResponse = await fetch(`${REDIS_URL}/zrange/${encodeURIComponent(key)}/0/0/WITHSCORES`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${REDIS_TOKEN}`,
          'Content-Type': 'application/json',
        },
      })
      if (oldestResponse.ok) {
        const oldestData = await oldestResponse.json()
        if (oldestData.result && oldestData.result.length >= 2) {
          const oldestTimestamp = parseInt(oldestData.result[1], 10)
          const retryAfter = Math.max(1, Math.ceil((oldestTimestamp + policy.windowMs - now) / 1000))
          return {
            allowed: false,
            limit: policy.limit,
            remaining: 0,
            retryAfterSeconds: retryAfter,
          }
        }
      }
      return {
        allowed: false,
        limit: policy.limit,
        remaining: 0,
        retryAfterSeconds: windowSec,
      }
    }

    // Add current request
    const addResponse = await fetch(`${REDIS_URL}/zadd/${encodeURIComponent(key)}/${now}/${encodeURIComponent(`${now}-${Math.random()}`)}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${REDIS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    })

    if (!addResponse.ok) throw new Error('Redis add failed')

    // Set expiry on the key
    await fetch(`${REDIS_URL}/expire/${encodeURIComponent(key)}/${windowSec + 1}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${REDIS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    })

    return {
      allowed: true,
      limit: policy.limit,
      remaining: Math.max(0, policy.limit - currentCount - 1),
      retryAfterSeconds: 0,
    }
  } catch (error) {
    console.error('[RateLimit] Redis error, falling back to in-memory:', error)
    // Fall through to in-memory
    return rateLimitMemory(key, policy)
  }
}

/**
 * In-memory rate limit (development fallback)
 */
export function rateLimitMemory(key: string, policy: RateLimitPolicy): RateLimitResult {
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

export async function rateLimitRequest(
  request: Request,
  scope: string,
  policy: RateLimitPolicy,
  identity?: string,
): Promise<RateLimitResult> {
  const ip = getClientIp(request)
  const key = `${scope}:${identity ?? 'anonymous'}:${ip}`

  if (USE_REDIS) {
    return rateLimitRedis(key, policy)
  }
  return rateLimitMemory(key, policy)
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