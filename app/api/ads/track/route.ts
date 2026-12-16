import { getPayload } from 'payload'
import config from '@payload-config'

// The website reports what visitors do with an ad: it was seen (impression), clicked or closed.
// The counters show up on the ad in Dashboard -> Ads Manager.
const FIELD: Record<string, string> = { impression: 'stats.impressions', click: 'stats.clicks', close: 'stats.closes' }

// Small in-memory limiter: at most MAX events per IP + slot + event per minute (per server instance).
const WINDOW_MS = 60_000
const MAX = 10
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
  // only our own pages may report (browsers always send Origin on POST; other sites are refused)
  const origin = req.headers.get('origin')
  if (origin) {
    let ok = false
    try { ok = new URL(origin).host === req.headers.get('host') } catch {}
    if (!ok) return Response.json({ ok: false }, { status: 403 })
  }

  const raw = await req.text().catch(() => '')
  if (raw.length > 2000) return Response.json({ ok: false }, { status: 413 })
  let body: any = {}
  try { body = JSON.parse(raw) } catch {}

  const slotId = typeof body?.slotId === 'string' ? body.slotId.slice(0, 80) : ''
  const field = FIELD[String(body?.event)]
  if (!slotId || !field) return Response.json({ ok: false }, { status: 400 })

  // x-forwarded-for is client-controlled unless a trusted proxy sets it, so it is only used where we know one does:
  //  - on Vercel: its own real-IP header (the platform overwrites anything the client sends)
  //  - behind your own proxy: set TRUST_PROXY=1 and the LAST x-forwarded-for entry (added by that proxy) is used
  //  - otherwise every visitor shares one bucket (safe, but strict: 10 events/min per slot for the whole site)
  const xff = (req.headers.get('x-forwarded-for') || '').split(',').map((s) => s.trim()).filter(Boolean)
  const ip = process.env.VERCEL ? req.headers.get('x-real-ip') || xff[xff.length - 1] || 'local' : process.env.TRUST_PROXY === '1' ? xff[xff.length - 1] || 'local' : 'local'
  if (limited(`${ip}|${slotId}|${body.event}`)) return Response.json({ ok: false }, { status: 429 })

  try {
    const payload = (await getPayload({ config })) as any
    const r = await payload.db.collections.ads.updateOne({ slotId }, { $inc: { [field]: 1 } })
    if (!r?.matchedCount) return Response.json({ ok: false }, { status: 404 }) // no such ad position
    return Response.json({ ok: true })
  } catch {
    return Response.json({ ok: false }, { status: 500 })
  }
}
