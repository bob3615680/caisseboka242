import { createFileRoute } from '@tanstack/react-router'
import { sql } from 'drizzle-orm'

import { db } from '@/db/index.ts'

export const Route = createFileRoute('/api/health/db')({
  server: {
    handlers: {
      GET: async () => {
        try {
          await db.execute(sql`SELECT 1`)
          return Response.json({ ok: true, database: 'postgresql' }, { status: 200 })
        } catch (error) {
          console.error('Database health check failed:', error)
          return Response.json({ ok: false, error: 'Database unavailable' }, { status: 503 })
        }
      },
    },
  },
})
