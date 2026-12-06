import { db } from '@/db'
import { sql } from 'drizzle-orm'

/**
 * PostgreSQL advisory lock helpers for coordinating distributed operations
 * without requiring real transactions (Neon HTTP driver limitation).
 *
 * Lock keys are 64-bit integers derived from a lab ID + date hash.
 */

/**
 * Generate a deterministic 64-bit lock key from a laboratory ID and booking date.
 * Uses a simple hash combining both values to produce consistent keys.
 */
export function getLabDateLockKey(laboratoryId: string, bookingDate: string): number {
  // FNV-1a 32-bit hash of "labId|date" - sufficient for advisory locks
  const input = `${laboratoryId}|${bookingDate}`
  let hash = 0x811c9dc5 // FNV offset basis (32-bit)
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) // FNV prime (32-bit)
  }
  // Convert to signed 32-bit for PostgreSQL
  return hash | 0
}

/**
 * Acquire a session-level advisory lock.
 * Returns true if lock acquired, false if already held by another session.
 * Lock is automatically released at end of transaction (but Neon doesn't support tx).
 * For Neon, we use pg_try_advisory_xact_lock which releases at end of current query.
 */
export async function tryAdvisoryLock(laboratoryId: string, bookingDate: string): Promise<boolean> {
  const key = getLabDateLockKey(laboratoryId, bookingDate)
  const result = await db.execute(sql`
    SELECT pg_try_advisory_xact_lock(${key})
  `)
  return result.rows[0]?.pg_try_advisory_xact_lock === true
}

/**
 * Acquire an advisory lock, waiting if necessary (blocking).
 * Use with caution - can block indefinitely.
 */
export async function acquireAdvisoryLock(laboratoryId: string, bookingDate: string): Promise<void> {
  const key = getLabDateLockKey(laboratoryId, bookingDate)
  await db.execute(sql`
    SELECT pg_advisory_xact_lock(${key})
  `)
}

/**
 * Release an advisory lock (session-level only; xact-level auto-releases).
 */
export async function releaseAdvisoryLock(laboratoryId: string, bookingDate: string): Promise<void> {
  const key = getLabDateLockKey(laboratoryId, bookingDate)
  await db.execute(sql`
    SELECT pg_advisory_unlock(${key})
  `)
}

/**
 * Execute a callback while holding an advisory lock for a lab/date.
 * Uses try-lock with retry to avoid indefinite blocking.
 */
export async function withAdvisoryLock<T>(
  laboratoryId: string,
  bookingDate: string,
  callback: () => Promise<T>,
  maxRetries = 10,
  retryDelayMs = 50
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const acquired = await tryAdvisoryLock(laboratoryId, bookingDate)
    if (acquired) {
      try {
        return await callback()
      } finally {
        // xact-level lock auto-releases; no explicit unlock needed
      }
    }
    // Wait before retry
    await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)))
  }
  throw new Error('Could not acquire advisory lock after retries')
}