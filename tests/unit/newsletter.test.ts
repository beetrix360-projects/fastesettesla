import { describe, it, expect, vi, beforeEach } from 'vitest'
const create = vi.fn()
vi.mock('payload', () => ({ getPayload: async () => ({ create }) }))
vi.mock('@payload-config', () => ({ default: {} }))
import { POST } from '../../app/api/newsletter/route'

process.env.TRUST_PROXY = '1'
let n = 0
const post = (body: unknown, raw = false, ip = `10.0.0.${++n}`) =>
  POST(new Request('http://x/api/newsletter', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: raw ? (body as string) : JSON.stringify(body) }))

describe('newsletter route', () => {
  beforeEach(() => { create.mockReset() })
  it('saves a valid email (lower-cased)', async () => {
    create.mockResolvedValue({})
    const r = await post({ email: ' A@B.co ', source: 'footer' })
    expect(r.status).toBe(200)
    expect(create).toHaveBeenCalledWith({ collection: 'subscribers', data: { email: 'a@b.co', source: 'footer' } })
  })
  it('rejects bad email and bad JSON', async () => {
    expect((await post({ email: 'nope' })).status).toBe(400)
    expect((await post('{bad', true)).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })
  it('honeypot: answers ok but saves nothing', async () => {
    const r = await post({ email: 'a@b.co', website: 'http://spam' })
    expect(r.status).toBe(200); expect(create).not.toHaveBeenCalled()
  })
  it('duplicate looks like success', async () => {
    create.mockImplementation(async () => { throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 }) })
    expect((await post({ email: 'dup@b.co' })).status).toBe(200)
  })
  it('real failure is a 500', async () => {
    create.mockImplementation(async () => { throw new Error('db down') })
    expect((await post({ email: 'x@b.co' })).status).toBe(500)
  })
  it('rate limits after 5 per minute', async () => {
    create.mockResolvedValue({})
    let last = 200
    for (let i = 0; i < 8; i++) last = (await post({ email: `r${i}@b.co` }, false, '10.9.9.9')).status
    expect(last).toBe(429)
  })
})

