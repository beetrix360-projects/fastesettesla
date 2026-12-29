import { beforeEach, describe, expect, it } from 'vitest'
import { sign, verifyRequest } from '../../lib/pipeline/v1/auth'
import { errorResponse } from '../../lib/pipeline/v1/errors'

const SECRET = 'test-secret-do-not-use'
const NONCE = '3f1c2b9e-8a7d-4c6e-9b1a-2d3e4f5a6b7c'
const PATH = '/api/pipeline/v1/health'
const fresh = async () => true

function request(over: Record<string, string> = {}, at = Math.floor(Date.now() / 1000)) {
  const ts = String(at)
  return new Request('http://localhost' + PATH, {
    headers: {
      'x-mm-key-id': 'k1', 'x-mm-timestamp': ts, 'x-mm-nonce': NONCE,
      'x-mm-signature': sign(SECRET, 'GET', PATH, ts, NONCE, ''), ...over,
    },
  })
}
const failure = async (req: Request, remember = fresh) => {
  const res = errorResponse(await verifyRequest(req, remember).catch((e) => e))
  return [res.status, (await res.json()).error.code]
}

beforeEach(() => { process.env.MM_PIPELINE_KEYS = JSON.stringify({ k1: SECRET, k2: 'second' }) })

describe('signatures', () => {
  it('match both test vectors', () => {
    expect(sign(SECRET, 'PUT', '/api/pipeline/v1/articles/example-article', '1767225600', NONCE, '{"hello":"world"}'))
      .toBe('52f16ed4b7d33b8dc006077d6256b5f8967486b14029b29331780bad4ade48a9')
    expect(sign(SECRET, 'GET', PATH, '1767225600', NONCE, ''))
      .toBe('34d768c6ec965c13bc787181507ebbc2fa26a739b011d9b6412359e8f95f597d')
  })
  it('accepts a correct request', async () => {
    await expect(verifyRequest(request(), fresh)).resolves.toHaveLength(0)
  })
  it('refuses bad requests with 401', async () => {
    expect(await failure(request({ 'x-mm-signature': '0'.repeat(64) }))).toEqual([401, 'SIGNATURE_INVALID'])
    expect(await failure(request({ 'x-mm-signature': 'zz' }))).toEqual([401, 'SIGNATURE_INVALID'])
    expect(await failure(request({ 'x-mm-key-id': '__proto__' }))).toEqual([401, 'KEY_UNKNOWN'])
    expect(await failure(request({}, 1767225600))).toEqual([401, 'TIMESTAMP_OUT_OF_RANGE'])
    expect(await failure(request(), async () => false)).toEqual([401, 'NONCE_REUSED'])
  })
  it('refuses everything when no keys are set', async () => {
    delete process.env.MM_PIPELINE_KEYS
    expect(await failure(request())).toEqual([401, 'KEY_UNKNOWN'])
  })
})
