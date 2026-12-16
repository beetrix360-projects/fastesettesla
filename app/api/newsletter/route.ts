import { getPayload } from 'payload'
import config from '@payload-config'

// POST /api/newsletter  { email, source?, website? }   ("website" is the hidden honeypot field)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// Small in-memory limiter: at most 5 sign-ups per IP per minute (per server instance).
const WINDOW_MS = 60_000
const MAX = 5
const hits = new Map<string, number[]>()
function limited(key: string) {
  const now = Date.now()
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k)
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= MAX) { hits.set(key, recent); return true }
  recent.push(now)
  hits.set(key, recent)
  return false
}

export async function POST(req: Request) {
  // same IP rule as app/api/ads/track: x-forwarded-for is only trusted behind your own proxy (TRUST_PROXY=1)
  const xff = (req.headers.get('x-forwarded-for') || '').split(',').map((s) => s.trim()).filter(Boolean)
  const ip = process.env.VERCEL ? req.headers.get('x-real-ip') || xff[xff.length - 1] || 'local' : process.env.TRUST_PROXY === '1' ? xff[xff.length - 1] || 'local' : 'local'
  if (limited(ip)) return Response.json({ ok: false, error: 'rate_limited' }, { status: 429 })

  const text = await req.text()
  if (text.length > 2000) return Response.json({ ok: false, error: 'too_large' }, { status: 413 })
  let body: { email?: unknown; source?: unknown; website?: unknown } = {}
  try { body = JSON.parse(text) } catch { return Response.json({ ok: false, error: 'invalid' }, { status: 400 }) }

  if (typeof body.website === 'string' && body.website.trim()) return Response.json({ ok: true }) // honeypot: bots fill it, people never see it

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!EMAIL_RE.test(email) || email.length > 254) return Response.json({ ok: false, error: 'invalid' }, { status: 400 })
  const source = typeof body.source === 'string' ? body.source.slice(0, 40) : 'site'

  try {
    const payload = await getPayload({ config })
    await payload.create({ collection: 'subscribers', data: { email, source } })
  } catch (e) {
    const err = e as { message?: string; code?: number; cause?: { code?: number }; data?: { errors?: { path?: string }[] } }
    const duplicate = err?.code === 11000 || err?.cause?.code === 11000 || /E11000|duplicate key|unique|already/i.test(err?.message ?? '') || !!err?.data?.errors?.some((x) => x.path === 'email')
    if (!duplicate) {
      console.error('newsletter signup failed', err?.message)
      return Response.json({ ok: false, error: 'server' }, { status: 500 })
    }
    // already subscribed: answer exactly like a new sign-up, so nobody can find out who is on the list
  }
  return Response.json({ ok: true })
}
