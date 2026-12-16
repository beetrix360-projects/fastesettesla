// Minimal CSV writer. Cells that start with = + - @ are prefixed with ' so a spreadsheet never runs them as a formula.
export const csvCell = (v: unknown): string => {
  let s = String(v ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
// BOM first so Excel reads UTF-8 correctly.
export const toCsv = (head: string[], rows: unknown[][]): string =>
  '\uFEFF' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
