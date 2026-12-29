import crypto from 'node:crypto'
import { getKeys } from './config'
import { PipelineError } from './errors'
import { saveNonce } from './nonces'

export const sha256hex = (data: Buffer | string) => crypto.createHash('sha256').update(data).digest('hex')

export function sign(secret: string, method: string, path: string, timestamp: string, nonce: string, raw: Buffer | string) {
  const stringToSign = [method, path, timestamp, nonce, sha256hex(raw)].join('\n')
  return crypto.createHmac('sha256', secret).update(stringToSign).digest('hex')
}

const refuse = (code: string, message: string) => new PipelineError(401, code, message)

/** Checks the signature and returns the raw body. Parse JSON from this buffer, never from req again. */
export async function verifyRequest(req: Request, remember = saveNonce): Promise<Buffer> {
  const raw = Buffer.from(await req.arrayBuffer())
  const keys = getKeys()
  const keyId = req.headers.get('x-mm-key-id') || ''
  if (!keys || !Object.hasOwn(keys, keyId)) throw refuse('KEY_UNKNOWN', 'Unknown key id')

  const timestamp = req.headers.get('x-mm-timestamp') || ''
  if (!/^\d{1,12}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300)
    throw refuse('TIMESTAMP_OUT_OF_RANGE', 'Timestamp is outside the allowed window')

  const nonce = req.headers.get('x-mm-nonce') || ''
  const signature = req.headers.get('x-mm-signature') || ''
  if (!nonce || nonce.length > 100 || !/^[0-9a-f]{64}$/.test(signature))
    throw refuse('SIGNATURE_INVALID', 'Invalid signature')

  const expected = sign(keys[keyId], req.method, new URL(req.url).pathname, timestamp, nonce, raw)
  if (!crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex')))
    throw refuse('SIGNATURE_INVALID', 'Invalid signature')

  // only after the signature is known to be correct
  if (!(await remember(keyId, nonce))) throw refuse('NONCE_REUSED', 'Nonce already used')
  return raw
}
