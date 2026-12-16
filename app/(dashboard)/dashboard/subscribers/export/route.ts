import { headers } from 'next/headers'
import { getP } from '@/lib/dash'
import { hasRole } from '@/lib/access'
import { toCsv } from '@/lib/csv'

export const dynamic = 'force-dynamic'

// GET /dashboard/subscribers/export  ->  subscribers.csv (admins and editors only)
export async function GET() {
  const payload = await getP()
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) return new Response('Please log in', { status: 401 })
  if (!hasRole(user, 'admin', 'editor')) return new Response('Not allowed', { status: 403 })
  const r = await payload.find({ collection: 'subscribers', limit: 100000, pagination: false, depth: 0, sort: '-createdAt', overrideAccess: true })
  const csv = toCsv(['email', 'source', 'subscribed_at_utc'], r.docs.map((d: any) => [d.email, d.source || 'site', d.createdAt ? new Date(d.createdAt).toISOString() : '']))
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
