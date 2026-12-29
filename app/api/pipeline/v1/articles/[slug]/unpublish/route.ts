import { signed, type Ctx } from '@/lib/pipeline/v1/http'
import { unpublish } from '@/lib/pipeline/v1/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const POST = (req: Request, { params }: Ctx) => signed(req, async (raw) => unpublish((await params).slug, raw))
