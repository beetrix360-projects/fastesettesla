// Sends the example article to a RUNNING LOCAL site and checks the pages. Test database only.
//   MM_KEY_ID=local MM_SECRET=local-secret node tests/pipeline/site-check.mjs          (checks, then unpublishes)
//   ... node tests/pipeline/site-check.mjs --keep                                       (leaves the article live to look at)
import crypto from 'node:crypto'
import fs from 'node:fs'

const BASE = process.env.BASE || 'http://localhost:3000'
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE + '/')) throw new Error('Local sites only')
const { MM_KEY_ID: keyId, MM_SECRET: secret } = process.env
if (!keyId || !secret) throw new Error('Set MM_KEY_ID and MM_SECRET (the pair in MM_PIPELINE_KEYS)')
const ex = JSON.parse(fs.readFileSync(new URL('./example-article.json', import.meta.url)))

async function api(method, path, data) {
  const raw = data ? JSON.stringify(data) : ''
  const ts = String(Math.floor(Date.now() / 1000))
  const nonce = crypto.randomUUID()
  const toSign = [method, path, ts, nonce, crypto.createHash('sha256').update(raw).digest('hex')].join('\n')
  const res = await fetch(BASE + path, {
    method, body: raw || undefined, redirect: 'manual',
    headers: { 'content-type': 'application/json', 'x-mm-key-id': keyId, 'x-mm-timestamp': ts, 'x-mm-nonce': nonce, 'x-mm-signature': crypto.createHmac('sha256', secret).update(toSign).digest('hex') },
  })
  return [res.status, await res.json()]
}
const page = async (path, headers) => {
  const res = await fetch(BASE + path, { headers })
  return [res.status, await res.text()]
}
let failed = 0
const check = (name, ok, info = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${ok ? '' : info}`)
}

const slug = `agent05-check-${Date.now()}`
const A = `/api/pipeline/v1/articles/${slug}`
const image = 'https://fastesttesla.com/wp-content/uploads/2023/08/fastesttesla.com-1.png'
const request = {
  spec_version: 'MM-SITE-API-v1.0',
  delivery: { run_id: 'r1', idempotency_key: `r1:fastesttesla:${slug}`, publish_timestamp: new Date().toISOString() },
  article: { slug, language: 'en-US', title: ex.title, excerpt: ex.excerpt, category: 'automotive', author: 'fastesttesla-editorial', tags: ['ev'], readTime: 6,
    bodyContent: ex.bodyContent, keyTakeawaysContent: ex.keyTakeawaysContent, finalThoughtsContent: ex.finalThoughtsContent },
  media: {
    hero: { url: image, alt_text: 'Test hero', caption: 'Test caption', credit: 'Test credit' },
    inline_images: [{ anchor: 'fig-intake-comparison', url: image, alt_text: 'Test inline image' }],
    video: { url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', poster_url: image },
    audio: { url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3' },
  },
  render: { labels: { text: 'AI-generated content', image: 'AI-generated image', video: 'AI-generated video', audio: 'AI-generated audio' },
    ad_gating: { slots_enabled: true }, robots: 'index,follow', regional_restrictions: ['FR'], regional_fail_closed: false },
}

const [health] = await api('GET', '/api/pipeline/v1/health')
check('health', health === 200, `status ${health}`)
const [put, body] = await api('PUT', A, request)
check('publish returns 201', put === 201, JSON.stringify(body))
if (put !== 201) process.exit(1)

let [status, html] = await page(`/post/${slug}`)
check('article page opens', status === 200)
for (const label of Object.values(request.render.labels)) check(`label "${label}"`, html.includes(label))
check('no comments', !html.includes('>Comments<'))
check('no sample banners', !html.includes('/images/ads/sample') && !html.includes('ad-magwp'))
check('ad slots shown', html.includes('data-ad-slot'))
check('blocked country gets 404', (await page(`/post/${slug}`, { 'cf-ipcountry': 'FR' }))[0] === 404)
for (const path of ['/', '/category/automotive', '/sitemap.xml']) check(`listed on ${path}`, (await page(path))[1].includes(slug))
check('category page is noindex', (await page('/category/automotive'))[1].includes('noindex'))
check('categories not in sitemap', !(await page('/sitemap.xml'))[1].includes('/category/'))
check('"mm" data is private', !(await page(`/api/posts?where[slug][equals]=${slug}`))[1].includes('idempotency_key'))

const big = `${slug}-big`
const [bigStatus] = await api('PUT', `/api/pipeline/v1/articles/${big}`, {
  ...request, delivery: { ...request.delivery, idempotency_key: `r1:fastesttesla:${big}` },
  article: { ...request.article, slug: big, bodyContent: `<p>${'a'.repeat(2 * 1024 * 1024)}</p>` },
})
check('2 MB request accepted', bigStatus === 201, `status ${bigStatus}`)
await api('POST', `/api/pipeline/v1/articles/${big}/unpublish`, { action_id: 'u-big' })

if (process.argv.includes('--keep')) console.log(`\nLeft live: ${BASE}/post/${slug}`)
else {
  await api('POST', `${A}/ads-state`, { state: 'no_ads', action_id: 'a1' })
  check('no_ads removes every slot', !(await page(`/post/${slug}`))[1].includes('data-ad-slot'))
  await api('POST', `${A}/unpublish`, { action_id: 'u1' })
  check('unpublished page is 404', (await page(`/post/${slug}`))[0] === 404)
  for (const path of ['/', '/category/automotive', '/sitemap.xml', '/api/posts']) check(`gone from ${path}`, !(await page(path))[1].includes(slug))
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
