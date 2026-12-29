import { verifyRequest } from './auth'
import { errorResponse, PipelineError } from './errors'

export type Ctx = { params: Promise<{ slug: string }> }

/** Checks the signature, then runs the handler with the raw body. */
export async function signed(req: Request, fn: (raw: Buffer) => Promise<Response>): Promise<Response> {
  try {
    return await fn(await verifyRequest(req))
  } catch (e) {
    return errorResponse(e)
  }
}

export function parseJson(raw: Buffer): Record<string, any> {
  try {
    const body = JSON.parse(raw.toString('utf8'))
    if (body && typeof body === 'object') return body
  } catch {}
  throw new PipelineError(400, 'MALFORMED_JSON', 'Body is not valid JSON')
}

export const utc = (d: Date = new Date()) => d.toISOString().replace(/\.\d{3}Z$/, 'Z')
