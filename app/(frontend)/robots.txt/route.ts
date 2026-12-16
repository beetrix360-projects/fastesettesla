// Served at /robots.txt (a route handler, because a robots.ts metadata file was not picked up with this project's multiple root layouts).
export const dynamic = 'force-dynamic'

export function GET() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  const body = ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /dashboard', 'Disallow: /api', '', `Sitemap: ${base}/sitemap.xml`, ''].join('\n')
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
