// Needs a THROWAWAY database: PIPELINE_TEST_DATABASE_URI=... npm run test:unit
import crypto from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'

const URI = process.env.PIPELINE_TEST_DATABASE_URI

describe.skipIf(!URI)('pipeline API with a database', () => {
  const slug = `pipeline-test-${Date.now()}`
  const body = '<h2>Title</h2><p>Text \u2014 kept exactly.  </p><figure data-asset-anchor="a"></figure>'
  let route: any, unpub: any, ads: any, payload: any, sign: any

  beforeAll(async () => {
    Object.assign(process.env, {
      DATABASE_URI: URI, PAYLOAD_SECRET: 'test-secret', MM_PIPELINE_KEYS: '{"k1":"s"}', PUBLIC_SITE_ORIGIN: 'https://example.com',
    })
    const config = (await import('../../payload.config')).default
    payload = await (await import('payload')).getPayload({ config })
    if (!(await payload.find({ collection: 'categories', where: { slug: { equals: 'automotive' } } })).docs.length)
      await payload.create({ collection: 'categories', data: { name: 'Automotive', slug: 'automotive' } })
    ;({ sign } = await import('../../lib/pipeline/v1/auth'))
    route = await import('../../app/api/pipeline/v1/articles/[slug]/route')
    unpub = await import('../../app/api/pipeline/v1/articles/[slug]/unpublish/route')
    ads = await import('../../app/api/pipeline/v1/articles/[slug]/ads-state/route')
  }, 120_000)

  async function call(handler: any, method: string, s: string, data?: unknown, tail = '') {
    const path = `/api/pipeline/v1/articles/${s}${tail}`
    const raw = data ? JSON.stringify(data) : ''
    const ts = String(Math.floor(Date.now() / 1000))
    const nonce = crypto.randomUUID()
    const res = await handler(new Request('http://localhost' + path, {
      method, body: raw || undefined,
      headers: { 'x-mm-key-id': 'k1', 'x-mm-timestamp': ts, 'x-mm-nonce': nonce, 'x-mm-signature': sign('s', method, path, ts, nonce, raw) },
    }), { params: Promise.resolve({ slug: s }) })
    return { status: res.status, json: await res.json() }
  }

  const article = (run: string, title = 'A title', s = slug) => ({
    spec_version: 'MM-SITE-API-v1.0',
    delivery: { run_id: run, idempotency_key: `${run}:x:${s}`, publish_timestamp: '2026-01-01T00:00:00Z' },
    article: { slug: s, language: 'en-US', title, excerpt: 'Short', category: 'automotive', author: 'fastesttesla-editorial', tags: ['ev'], readTime: 3, bodyContent: body, finalThoughtsContent: '' },
    media: { hero: { url: 'https://cdn.example.com/a.webp' } },
    render: { labels: {}, ad_gating: { slots_enabled: true } },
  })

  it('publishes, repeats, updates, switches ads and unpublishes', async () => {
    const first = await call(route.PUT, 'PUT', slug, article('r1'))
    expect(first.status).toBe(201)
    expect(await call(route.PUT, 'PUT', slug, article('r1'))).toEqual({ status: 200, json: first.json })
    expect((await call(route.PUT, 'PUT', slug, article('r1', 'Other'))).status).toBe(409)

    const read = await call(route.GET, 'GET', slug)
    expect(read.json.content).toEqual({ bodyContent: body, finalThoughtsContent: '' })

    await payload.update({ collection: 'posts', id: first.json.article_id, data: { adOverrides: [{ slotId: 'article-sidebar-box', enabled: false }] } })
    await expect(payload.update({ collection: 'posts', id: first.json.article_id, data: { title: 'Hand edit' } })).rejects.toThrow(/managed/)
    await expect(payload.delete({ collection: 'posts', id: first.json.article_id })).rejects.toThrow(/managed/)

    await payload.db.collections.posts.updateOne({ slug }, { $inc: { views: 5 } }) // same as bumpViews
    expect((await call(ads.POST, 'POST', slug, { state: 'no_ads', action_id: 'a1' }, '/ads-state')).status).toBe(200)
    const second = await call(route.PUT, 'PUT', slug, article('r2', 'New title'))
    expect([second.status, second.json.article_id]).toEqual([200, first.json.article_id])
    const after = await call(route.GET, 'GET', slug)
    expect([after.json.ad_state, after.json.first_published_at]).toEqual(['no_ads', read.json.first_published_at])
    const stored = (await payload.find({ collection: 'posts', where: { slug: { equals: slug } } })).docs[0]
    expect([stored.views, stored.adOverrides.length, stored.title]).toEqual([5, 1, 'New title'])

    const gone = await call(unpub.POST, 'POST', slug, { action_id: 'u1' }, '/unpublish')
    expect(await call(unpub.POST, 'POST', slug, { action_id: 'u1' }, '/unpublish')).toEqual(gone)
    expect((await call(route.GET, 'GET', slug)).json.is_live).toBe(false)
    const pub = await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, overrideAccess: false })
    expect(pub.docs).toHaveLength(0)

    await call(route.PUT, 'PUT', slug, article('r3'))
    const live = await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, overrideAccess: false })
    expect(live.docs[0].mm).toBeUndefined()
  }, 120_000)

  it('refuses a slug used by an editor', async () => {
    const mine = `${slug}-editor`
    await payload.create({ collection: 'posts', draft: true, data: { title: 'Mine', slug: mine, category: 'Automotive', excerpt: 'x' } })
    const res = await call(route.PUT, 'PUT', mine, article('r1', 'A title', mine))
    expect([res.status, res.json.error.code]).toEqual([409, 'SLUG_TAKEN'])
  }, 60_000)
})
