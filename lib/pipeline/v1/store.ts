import { getPayload } from 'payload'
import config from '@payload-config'
import { sha256hex } from './auth'
import { AUTHORS } from './authors'
import { siteOrigin } from './config'
import { PipelineError } from './errors'
import { parseJson, utc } from './http'

const context = { mmPipeline: true }
const db = async () => (await getPayload({ config })) as any

const invalid = (field: string, message = `Invalid ${field}`) => new PipelineError(422, 'VALIDATION_FAILED', message, field)
const text = (v: unknown, max = Infinity) => typeof v === 'string' && v.length >= 1 && v.length <= max

async function findPost(slug: string) {
  const r = await (await db()).find({ collection: 'posts', where: { slug: { equals: slug } }, limit: 1, depth: 0, draft: false })
  return r.docs[0] as any
}

// Page views are written straight to the database, so Payload's saved version holds an old number.
// Every update passes the stored number back, or the counter would be reset.
async function updatePost(post: any, data: Record<string, unknown>) {
  await (await db()).update({ collection: 'posts', id: post.id, data: { ...data, views: post.views ?? 0 }, context })
}

async function findManaged(slug: string) {
  const post = await findPost(slug)
  if (!post?.mm) throw new PipelineError(404, 'NOT_FOUND', 'Article not found')
  return post
}

// The content field is required by Payload, but our article page never shows it.
const lexical = (excerpt: string) => ({
  root: {
    type: 'root', version: 1, direction: 'ltr', format: '', indent: 0,
    children: [{ type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0,
      children: [{ type: 'text', version: 1, text: excerpt, format: 0, detail: 0, mode: 'normal', style: '' }] }],
  },
})

export async function publish(pathSlug: string, raw: Buffer): Promise<Response> {
  const body = parseJson(raw)
  const { delivery, article: a, media, render } = body
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pathSlug) || pathSlug.length > 120 || a?.slug !== pathSlug) throw invalid('article.slug')

  const post = await findPost(pathSlug)
  const hash = sha256hex(raw)
  if (post?.mm && delivery?.idempotency_key === post.mm.idempotency_key) {
    if (hash === post.mm.request_sha256) return Response.json(post.mm.first_response)
    throw new PipelineError(409, 'IDEMPOTENCY_CONFLICT', 'Same idempotency key with a different body')
  }
  if (post && !post.mm) throw new PipelineError(409, 'SLUG_TAKEN', 'This slug belongs to another article')

  if (body.spec_version !== 'MM-SITE-API-v1.0') throw invalid('spec_version')
  if (!text(delivery?.run_id)) throw invalid('delivery.run_id')
  if (!text(delivery.idempotency_key)) throw invalid('delivery.idempotency_key')
  const publishAt = Date.parse(delivery.publish_timestamp)
  if (Number.isNaN(publishAt)) throw invalid('delivery.publish_timestamp')
  if (!text(a.title, 120)) throw invalid('article.title')
  if (!text(a.excerpt, 300)) throw invalid('article.excerpt')
  if (!Number.isInteger(a.readTime) || a.readTime < 1) throw invalid('article.readTime')
  if (!text(a.bodyContent)) throw invalid('article.bodyContent')
  for (const k of ['keyTakeawaysContent', 'finalThoughtsContent'])
    if (a[k] != null && typeof a[k] !== 'string') throw invalid(`article.${k}`)
  if (!text(media?.hero?.url) || !media.hero.url.startsWith('https://')) throw invalid('media.hero.url')
  if (typeof a.language !== 'string' || !/^en(-|$)/.test(a.language)) throw invalid('article.language')

  const payload = await db()
  const category = typeof a.category === 'string'
    ? (await payload.find({ collection: 'categories', where: { slug: { equals: a.category } }, limit: 1, depth: 0 })).docs[0]
    : null
  if (!category) throw invalid('article.category', 'Unknown category slug')
  if (typeof a.author !== 'string' || !Object.hasOwn(AUTHORS, a.author)) throw invalid('article.author', 'Unknown author slug')

  const now = new Date()
  const published = post ? post.publishedAt : new Date(Math.min(publishAt, now.getTime())).toISOString()
  const response = (id: unknown) => ({
    article_id: String(id), slug: pathSlug, run_id: delivery.run_id,
    public_url: `${siteOrigin()}/post/${pathSlug}`, accepted_at: utc(now), is_live: true,
  })
  const content: Record<string, string> = { bodyContent: a.bodyContent }
  for (const k of ['keyTakeawaysContent', 'finalThoughtsContent']) if (typeof a[k] === 'string') content[k] = a[k]
  const old = post?.mm
  const mm = {
    run_id: delivery.run_id, idempotency_key: delivery.idempotency_key, request_sha256: hash,
    first_response: post ? response(post.id) : null,
    evidence_vault_ref: delivery.evidence_vault_ref, approved_at: a.approved_at, publish_timestamp: delivery.publish_timestamp,
    first_published_at: old?.first_published_at ?? utc(new Date(published)), updated_at: utc(now), withdrawn_at: null,
    ad_state: old?.ad_state ?? 'normal', language: a.language, read_time: a.readTime,
    content, media, render: render ?? {},
    unpublish_actions: old?.unpublish_actions ?? {}, ads_actions: old?.ads_actions ?? {},
  }
  const data: Record<string, unknown> = {
    title: a.title, slug: pathSlug, excerpt: a.excerpt, category: category.name, author: AUTHORS[a.author],
    mmHeroUrl: media.hero.url, tags: (Array.isArray(a.tags) ? a.tags : []).filter((t: unknown) => text(t)).map((tag: string) => ({ tag })),
    isVideo: Boolean(media.video), featured: true, content: lexical(a.excerpt), _status: 'published', mm,
  }

  if (post) {
    await updatePost(post, data)
    return Response.json(mm.first_response, { status: 200 })
  }
  // A new record has no id until it is saved, so the stored response is added in a second write of the same transaction.
  const req: any = { payload, context }
  const transactionID = await payload.db.beginTransaction()
  if (transactionID) req.transactionID = transactionID
  try {
    const created = await payload.create({ collection: 'posts', data: { ...data, publishedAt: published }, draft: false, context, req })
    const first = response(created.id)
    await payload.update({ collection: 'posts', id: created.id, data: { _status: 'published', mm: { ...mm, first_response: first } }, context, req })
    if (transactionID) await payload.db.commitTransaction(transactionID)
    return Response.json(first, { status: 201 })
  } catch (e) {
    if (transactionID) await payload.db.rollbackTransaction(transactionID)
    throw e
  }
}

export async function readBack(slug: string): Promise<Response> {
  const post = await findManaged(slug)
  const { mm } = post
  const live = post._status === 'published'
  return Response.json({
    article_id: String(post.id), slug, run_id: mm.run_id, public_url: `${siteOrigin()}/post/${slug}`, is_live: live,
    ad_state: mm.ad_state, language: mm.language, first_published_at: mm.first_published_at, updated_at: mm.updated_at,
    content: mm.content, ...(live ? {} : { withdrawn_at: mm.withdrawn_at }),
  })
}

const actionId = (body: Record<string, any>) => {
  if (typeof body.action_id !== 'string' || !/^[A-Za-z0-9-]{1,100}$/.test(body.action_id)) throw invalid('action_id')
  return body.action_id as string
}

export async function unpublish(slug: string, raw: Buffer): Promise<Response> {
  const body = parseJson(raw)
  const post = await findManaged(slug)
  const id = actionId(body)
  const done = post.mm.unpublish_actions ?? {}
  if (Object.hasOwn(done, id)) return Response.json(done[id])
  const withdrawn_at: string = (post._status !== 'published' && post.mm.withdrawn_at) || utc()
  const response = { action_id: id, slug, article_id: String(post.id), is_live: false, withdrawn_at }
  const mm = { ...post.mm, withdrawn_at, unpublish_actions: { ...done, [id]: response } }
  await updatePost(post, { _status: 'draft', mm })
  return Response.json(response)
}

export async function setAdsState(slug: string, raw: Buffer): Promise<Response> {
  const body = parseJson(raw)
  if (body.state !== 'no_ads' && body.state !== 'normal') throw invalid('state')
  const post = await findManaged(slug)
  const id = actionId(body)
  const done = post.mm.ads_actions ?? {}
  if (Object.hasOwn(done, id)) return Response.json(done[id])
  const response = { action_id: id, slug, ad_state: body.state, changed_at: utc() }
  const mm = { ...post.mm, ad_state: body.state, ads_actions: { ...done, [id]: response } }
  await updatePost(post, { _status: post._status, mm })
  return Response.json(response)
}
