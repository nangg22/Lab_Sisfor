import { db } from '@/db'
import { sql } from 'drizzle-orm'

/**
 * PostgreSQL advisory lock helpers for coordinating distributed operations.
 *
 * Lock keys are deterministic 32-bit integers derived from labId + bookingDate.
 * All xact-level locks MUST be acquired inside an active db.transaction() so
 * Postgres releases them automatically when the transaction commits or rolls back.
 */

/**
 * Generate a deterministic 32-bit signed lock key from a laboratory ID and
 * booking date.  Uses FNV-1a 32-bit with "|" as the delimiter — this exact
 * string is what every caller must pass so keys always match.
 *
 * @param laboratoryId  UUID string of the laboratory
 * @param bookingDate   ISO date string "YYYY-MM-DD"
 */
export function getLabDateLockKey(laboratoryId: string, bookingDate: string): number {
  const input = `${laboratoryId}|${bookingDate}` // delimiter must stay "|"
  let hash = 0x811c9dc5 // FNV-1a offset basis (32-bit)
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) // FNV-1a prime
  }
  return hash | 0 // coerce to signed 32-bit
}

/**
 * Acquire an advisory transaction lock (BLOCKING) for a lab/date combination.
 *
 * MUST be called as the FIRST statement inside a `db.transaction(async (tx) => { … })`.
 * pg_advisory_xact_lock blocks until the lock is available (or the connection
 * times out).  Set a local lock_timeout before calling to avoid indefinite blocking.
 *
 * @param tx          Drizzle transaction client obtained from db.transaction()
 * @param laboratoryId
 * @param bookingDate
 */
export async function acquireLabDateLock(
  tx: { execute: typeof db.execute },
  laboratoryId: string,
  bookingDate: string,
): Promise<void> {
  const key = getLabDateLockKey(laboratoryId, bookingDate)
  // Cap wait time at 3 s — Postgres throws error code 55P03 on timeout
  await tx.execute(sql`SET LOCAL lock_timeout = '3s'`)
  await tx.execute(sql`SELECT pg_advisory_xact_lock(${key})`)
}

// ── Legacy helpers kept for backward-compatibility ────────────────────────

/** @deprecated Use acquireLabDateLock(tx, …) inside a db.transaction instead */
export async function tryAdvisoryLock(laboratoryId: string, bookingDate: string): Promise<boolean> {
  const key = getLabDateLockKey(laboratoryId, bookingDate)
  const result = await db.execute(sql`SELECT pg_try_advisory_xact_lock(${key}) AS locked`)
  return result.rows[0]?.locked === true
}

/** @deprecated Use acquireLabDateLock(tx, …) inside a db.transaction instead */
export async function acquireAdvisoryLock(laboratoryId: string, bookingDate: string): Promise<void> {
  const key = getLabDateLockKey(laboratoryId, bookingDate)
  await db.execute(sql`SELECT pg_advisory_xact_lock(${key})`)
}

/** @deprecated xact-level locks auto-release; this is a no-op for xact locks */
export async function releaseAdvisoryLock(laboratoryId: string, bookingDate: string): Promise<void> {
  const key = getLabDateLockKey(laboratoryId, bookingDate)
  await db.execute(sql`SELECT pg_advisory_unlock(${key})`)
}

/**
 * @deprecated Prefer acquireLabDateLock(tx, …) inside db.transaction.
 * withAdvisoryLock uses session-level try-lock + retry which is not safe
 * when the callback itself opens a transaction (the lock is released before
 * the transaction commits).
 */
export async function withAdvisoryLock<T>(
  laboratoryId: string,
  bookingDate: string,
  callback: () => Promise<T>,
  maxRetries = 10,
  retryDelayMs = 50,
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const acquired = await tryAdvisoryLock(laboratoryId, bookingDate)
    if (acquired) {
      return await callback()
    }
    await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)))
  }
  throw new Error('Could not acquire advisory lock after retries')
}
