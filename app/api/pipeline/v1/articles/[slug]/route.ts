import { signed, type Ctx } from '@/lib/pipeline/v1/http'
import { publish, readBack } from '@/lib/pipeline/v1/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export const PUT = (req: Request, { params }: Ctx) => signed(req, async (raw) => publish((await params).slug, raw))
export const GET = (req: Request, { params }: Ctx) => signed(req, async () => readBack((await params).slug))
