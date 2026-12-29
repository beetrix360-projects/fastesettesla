// Settings for the Agent 05 API. Read on every request, so nothing secret is kept in code.

/** { keyId: secret }. Returns null when missing or invalid, so every request is refused. */
export function getKeys(): Record<string, string> | null {
  try {
    const keys = JSON.parse(process.env.MM_PIPELINE_KEYS || '')
    if (!keys || typeof keys !== 'object' || Array.isArray(keys)) return null
    const entries = Object.entries(keys).filter(([, v]) => typeof v === 'string' && v)
    return entries.length ? (Object.fromEntries(entries) as Record<string, string>) : null
  } catch {
    return null
  }
}

export const siteId = () => process.env.MM_PIPELINE_SITE_ID || ''
export const siteOrigin = () => (process.env.PUBLIC_SITE_ORIGIN || '').replace(/\/+$/, '')
