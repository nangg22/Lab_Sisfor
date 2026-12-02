
import { Pool } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-serverless'
import * as schema from './schema'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL belum dikonfigurasi')
}

const globalForDb = globalThis as unknown as {
  neonPool?: Pool
}

function createPool(): Pool {
  const instance = new Pool({ connectionString })
  instance.on('error', (err: unknown) => {
    console.error('[Neon Pool] Idle/WebSocket connection error:', err)
  })
  return instance
}

const pool = globalForDb.neonPool ?? createPool()

if (process.env.NODE_ENV !== 'production') {
  globalForDb.neonPool = pool
}

export const db = drizzle({
  client: pool,
  schema,
})
