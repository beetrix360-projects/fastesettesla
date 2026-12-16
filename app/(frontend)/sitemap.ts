import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getCategoryTree } from '@/lib/cms'

export const dynamic = 'force-dynamic'
const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayload({ config })
  const [posts, tree] = await Promise.all([
    payload.find({ collection: 'posts', where: { _status: { equals: 'published' } }, limit: 5000, pagination: false, depth: 0, draft: false, overrideAccess: false, select: { slug: true, updatedAt: true } }),
    getCategoryTree(),
  ])
  return [
    { url: base, lastModified: new Date() },
    ...tree.flatMap((p) => [p, ...p.children]).map((c) => ({ url: `${base}/category/${c.slug}`, lastModified: new Date() })),
    ...posts.docs.map((p) => ({ url: `${base}/post/${p.slug}`, lastModified: new Date(p.updatedAt) })),
  ]
}
