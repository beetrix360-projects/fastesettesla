import { siteId } from '@/lib/pipeline/v1/config'
import { signed, utc } from '@/lib/pipeline/v1/http'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const GET = (req: Request) =>
  signed(req, async () =>
    Response.json({ ok: true, site_id: siteId(), spec_version: 'MM-SITE-API-v1.0', authenticated: true, time: utc() }),
  )
