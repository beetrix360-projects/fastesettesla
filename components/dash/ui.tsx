import Link from 'next/link'

const P: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z', file: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h8',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01', mega: 'M3 11v3a1 1 0 0 0 1 1h3l7 4V6L7 10H4a1 1 0 0 0-1 1zM18 8a5 5 0 0 1 0 8',
  image: 'M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M9 8.5h.01', users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', key: 'M14 10a4 4 0 1 1-3-3.9M11 10l-8 8v3h3v-2h2v-2h2l1-1',
  cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', panel: 'M3 4h18v16H3zM9 4v16', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', plus: 'M12 5v14M5 12h14', dots: 'M5 12h.01M12 12h.01M19 12h.01', sort: 'M8 9l4-4 4 4M16 15l-4 4-4-4',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    resize: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7', palette: 'M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.3-.5-.8-.5-1.2 0-1.1.9-2 2-2h2.3A3.9 3.9 0 0 0 21 10.5C21 6.4 17 3 12 3zM7.5 11h.01M10 7.5h.01M15 7.5h.01',
  code: 'M16 18l6-6-6-6M8 6l-6 6 6 6', desktop: 'M3 4h18v12H3zM8 20h8M12 16v4', tablet: 'M5 2h14v20H5zM11 18h2', mobile: 'M7 2h10v20H7zM11 18h2',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01', x: 'M18 6L6 18M6 6l12 12', reset: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5', circle: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM8 12l3 3 5-6',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14', cols: 'M3 4h18v16H3zM9 4v16M15 4v16', up: 'M12 16V4M7 9l5-5 5 5M4 20h16', check: 'M5 12l5 5 9-9', mail: 'M3 5h18v14H3zM3 7l9 6 9-6',
}
export const I = ({ n, size = 16 }: { n: string; size?: number }) => (
  <svg className="d-i" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[n] || ''} /></svg>
)

export function PageHead({ title, sub, children, icon }: { title: string; sub?: string; children?: React.ReactNode; icon?: string }) {
  return (
    <div className="d-head">
      <div><h1>{icon && <I n={icon} size={22} />} {title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="d-head__act">{children}</div>}
    </div>
  )
}
export const Btn = ({ href, children, kind = '', ...r }: { href: string; children: React.ReactNode; kind?: 'primary' | 'green' | '' } & Record<string, any>) => (
  <Link href={href} className={`d-btn ${kind ? 'd-btn--' + kind : ''}`} {...r}>{children}</Link>
)
export const Pill = ({ ok, children }: { ok?: boolean; children: React.ReactNode }) => <span className={ok ? 'd-pill d-pill--ok' : 'd-pill'}>{children}</span>
