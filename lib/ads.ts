// Shared ad helpers (plain functions, no server/client code) used by the website, the dashboard and the seed script.
export type AdFormat = 'html' | 'banner' | 'video' | 'native'
export type Device = 'desktop' | 'tablet' | 'mobile'
/** Space around the ad, per device (px). Set in Dashboard -> Ads Manager -> Edit Ad -> Sizing. */
export type AdSpacing = { padX: number; padY: number; marginX: number; marginY: number }
/** Border, background and shadow of the ad box. Set in Dashboard -> Ads Manager -> Edit Ad -> Appearance. */
export type AdAppearance = { borderStyle: 'none' | 'solid' | 'dashed' | 'dotted'; borderWidth: number; borderColor: string; borderRadius: number; background: string; shadow: 'none' | 'sm' | 'md' | 'lg' }
export const DEFAULT_SPACING: AdSpacing = { padX: 0, padY: 0, marginX: 0, marginY: 0 }
export const DEFAULT_APPEARANCE: AdAppearance = { borderStyle: 'none', borderWidth: 0, borderColor: '#e5e5e5', borderRadius: 0, background: 'transparent', shadow: 'none' }
export const SHADOWS: Record<AdAppearance['shadow'], string> = { none: 'none', sm: '0 1px 3px rgba(0,0,0,.25)', md: '0 4px 12px rgba(0,0,0,.25)', lg: '0 10px 30px rgba(0,0,0,.35)' }
export const DEVICES = [
  { k: 'desktop', label: 'Desktop', vw: 1024 },
  { k: 'tablet', label: 'Tablet', vw: 768 },
  { k: 'mobile', label: 'Mobile', vw: 375 },
] as const
export type AdDoc = {
  slotId: string; name?: string; format?: string | null; snippet?: string | null; mediaUrl?: string | null; clickUrl?: string | null
  native?: { title?: string | null; excerpt?: string | null; image?: string | null; sponsorName?: string | null; sponsorLabel?: string | null } | null
  sizes?: { desktop?: string | null; tablet?: string | null; mobile?: string | null } | null
  showLabel?: boolean | null; labelText?: string | null; showClose?: boolean | null
  layout?: Partial<Record<Device, Partial<AdSpacing> | null>> | null
  appearance?: Partial<AdAppearance> | null
}

/**
 * An ad saved with the default "html" format but with no code and a picture URL is really an image banner
 * (older databases were seeded that way). Treat it as a banner everywhere so it shows Preview / Edit / Remove.
 */
export function normalizeAd<T extends Partial<AdDoc>>(a: T): T {
  const html = !a.format || a.format === 'html'
  if (html && !a.snippet?.trim() && a.mediaUrl?.trim()) return { ...a, format: 'banner' }
  return a
}

/** An ad position counts as "configured" once its creative is filled in, whatever the format. */
export function isConfigured(input: Partial<AdDoc>): boolean {
  const a = normalizeAd(input)
  switch (a.format) {
    case 'banner': case 'video': return !!a.mediaUrl?.trim()
    case 'native': return !!a.native?.title?.trim()
    default: return !!a.snippet?.trim()
  }
}

/** "728x90" or "728×90" -> [728, 90] */
export function parseSize(s?: string | null): [number, number] | null {
  const m = String(s || '').match(/(\d{2,4})\s*[x×*]\s*(\d{2,4})/i)
  return m ? [Number(m[1]), Number(m[2])] : null
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const safeUrl = (u?: string | null) => (/^(https?:\/\/|\/(?![\/\\]))/i.test(String(u || '').trim()) ? esc(String(u).trim()) : '')

/** For React href/src props (React escapes, so no HTML-escaping here): only http(s) and site-relative URLs pass; anything else becomes ''. */
export const safeHref = (u?: string | null) => {
  const t = String(u ?? '').trim()
  return /^(https?:\/\/|\/(?![\/\\]))/i.test(t) ? t : ''
}

/** The creative as one HTML string: used for the dashboard preview and for code (html) ads in a sandboxed frame. */
export function creativeHtml(a: Partial<AdDoc>): string {
  const link = safeUrl(a.clickUrl)
  const wrap = (inner: string) => (link ? `<a href="${link}" target="_blank" rel="noopener noreferrer sponsored" style="display:block;color:inherit;text-decoration:none">${inner}</a>` : inner)
  if (a.format === 'banner') return wrap(`<img src="${safeUrl(a.mediaUrl)}" alt="${esc(a.name || 'Advertisement')}" style="display:block;width:100%;height:auto">`)
  if (a.format === 'video') return wrap(`<video src="${safeUrl(a.mediaUrl)}" autoplay muted loop playsinline style="display:block;width:100%;height:auto"></video>`)
  if (a.format === 'native') {
    const n = a.native || {}
    return wrap(`<div style="font:14px/1.45 Arial,sans-serif;border:1px solid #e3e8ec;border-radius:8px;overflow:hidden;background:#fff;color:#1b232b">${n.image ? `<img src="${safeUrl(n.image)}" alt="" style="display:block;width:100%;height:auto">` : ''}<div style="padding:12px 14px"><small style="color:#7b8794;text-transform:uppercase;letter-spacing:.06em">${esc(n.sponsorLabel || 'Sponsored')}${n.sponsorName ? ' · ' + esc(n.sponsorName) : ''}</small><h4 style="margin:6px 0">${esc(n.title)}</h4><p style="margin:0;color:#5b6773">${esc(n.excerpt)}</p></div></div>`)
  }
  return String(a.snippet || '')
}

// ---------- sizing helpers shared by the dashboard editor / preview and the website ----------

/** Recommended sizes are written in the position name: "(Desktop 728×90 / Tablet 468×60 / Mobile 320×50)". */
export function recommendedSizes(name: string): Record<Device, [number, number] | null> {
  const get = (w: string) => { const m = name.match(new RegExp(`${w}\\s*([0-9]{2,4})\\s*[x×]\\s*([0-9]{2,4})`, 'i')); return m ? ([Number(m[1]), Number(m[2])] as [number, number]) : null }
  return { desktop: get('Desktop'), tablet: get('Tablet'), mobile: get('Mobile') }
}

/** The size an ad really gets on a device: its own, else desktop's, else the position's recommendation. */
export function effectiveSize(sizes: { desktop?: string | null; tablet?: string | null; mobile?: string | null } | null | undefined, rec: Record<Device, [number, number] | null>, d: Device): [number, number] | null {
  return parseSize(sizes?.[d]) ?? parseSize(sizes?.desktop) ?? rec[d] ?? rec.desktop
}

/** Standard ad sizes: used by the "preset size" menu and to name a position's type. */
export const AD_SIZES: { w: number; h: number; name: string; note: string }[] = [
  { w: 728, h: 90, name: 'Leaderboard', note: 'Classic top-of-page banner; highest visibility on desktop' },
  { w: 970, h: 90, name: 'Large Leaderboard', note: 'Wide banner for page tops and sticky footers; desktop only' },
  { w: 970, h: 250, name: 'Billboard', note: 'Large banner above the content; very high impact on desktop' },
  { w: 468, h: 60, name: 'Full Banner', note: 'Compact banner that suits tablets and narrow columns' },
  { w: 320, h: 50, name: 'Mobile Banner', note: 'Standard mobile banner; works on every phone' },
  { w: 320, h: 100, name: 'Large Mobile Banner', note: 'Taller mobile banner with more room for a message' },
  { w: 300, h: 250, name: 'Medium Rectangle', note: 'Flexible box ad; performs well inside content and sidebars' },
  { w: 336, h: 280, name: 'Large Rectangle', note: 'Bigger box ad for article bodies and wide sidebars' },
  { w: 300, h: 600, name: 'Half Page', note: 'Tall sidebar ad with high impact; best on desktop' },
  { w: 160, h: 600, name: 'Wide Skyscraper', note: 'Tall, narrow ad for the page margins' },
]
export function positionInfo(w: number, h: number) {
  const hit = AD_SIZES.find((s) => s.w === w && s.h === h)
  return hit ?? { w, h, name: 'Custom size', note: 'Custom size: check that it fits each device below.' }
}

const num = (v: unknown, min: number, max: number, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : d }
const colour = (v: unknown, d: string, allowTransparent = false) => {
  const t = String(v ?? '').trim()
  if (allowTransparent && t.toLowerCase() === 'transparent') return 'transparent'
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(t) ? t : d
}
/** Clean up whatever came from the form / database so it is always safe to store and to put into CSS. */
export function cleanSpacing(v?: Partial<AdSpacing> | null): AdSpacing {
  return { padX: num(v?.padX, 0, 80), padY: num(v?.padY, 0, 80), marginX: num(v?.marginX, 0, 80), marginY: num(v?.marginY, 0, 80) }
}
export function cleanAppearance(v?: Partial<AdAppearance> | null): AdAppearance {
  const d = DEFAULT_APPEARANCE
  return {
    borderStyle: (['none', 'solid', 'dashed', 'dotted'] as const).includes(v?.borderStyle as any) ? v!.borderStyle! : d.borderStyle,
    borderWidth: num(v?.borderWidth, 0, 12), borderColor: colour(v?.borderColor, d.borderColor),
    borderRadius: num(v?.borderRadius, 0, 60), background: colour(v?.background, d.background, true),
    shadow: (['none', 'sm', 'md', 'lg'] as const).includes(v?.shadow as any) ? v!.shadow! : d.shadow,
  }
}
export function cleanLayout(v?: AdDoc['layout']): Record<Device, AdSpacing> {
  return { desktop: cleanSpacing(v?.desktop), tablet: cleanSpacing(v?.tablet), mobile: cleanSpacing(v?.mobile) }
}

/** CSS for the ad box (border, background, shadow, radius). Only what differs from the default is returned, so untouched ads look exactly as before. */
export function appearanceCss(a?: Partial<AdAppearance> | null): Record<string, string | number> {
  const c = cleanAppearance(a), css: Record<string, string | number> = {}
  if (c.borderStyle !== 'none' && c.borderWidth > 0) { css.border = `${c.borderWidth}px ${c.borderStyle} ${c.borderColor}` }
  if (c.borderRadius) css.borderRadius = c.borderRadius
  if (c.background !== 'transparent') css.background = c.background
  if (c.shadow !== 'none') css.boxShadow = SHADOWS[c.shadow]
  return css
}
export const hasSpacing = (l: Record<Device, AdSpacing>, keys: (keyof AdSpacing)[]) => DEVICES.some((d) => keys.some((k) => l[d.k][k] > 0))
