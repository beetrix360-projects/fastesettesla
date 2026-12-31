'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { I } from './ui'
import { Toast } from './DataTable'
import type { CategoryInput } from '@/app/(dashboard)/actions'

export type CatRow = {
  id: string; name: string; slug: string; color: string; parentId: string | null; parent: string
  description: string; posts: number; hasChildren: boolean; subs: number
}
type Res = { ok: boolean; error?: string }
const COLS = [['name', 'Name'], ['slug', 'Slug'], ['color', 'Color'], ['subs', 'Subcategories'], ['posts', 'Posts']] as const
const PRESETS = ['#e67e22', '#8e6e53', '#2c3e50', '#27ae60', '#3498db', '#9b59b6', '#e74c3c', '#16a085']
const EMPTY = { id: '', name: '', slug: '', color: '#3498db', parent: '', description: '' }

export default function CategoriesTable({ rows, parents, canEdit, save, remove }: {
  rows: CatRow[]; parents: { id: string; name: string }[]; canEdit: boolean
  save: (input: CategoryInput) => Promise<Res>; remove: (ids: string[]) => Promise<Res>
}) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ k: keyof CatRow; dir: 1 | -1 } | null>(null)
  const [hidden, setHidden] = useState<string[]>([])
  const [colMenu, setColMenu] = useState(false)
  const [per, setPer] = useState(10)
  const [page, setPage] = useState(0)
  const [sel, setSel] = useState<string[]>([])
  const [menu, setMenu] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState<typeof EMPTY | null>(null)
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    let r = s ? rows.filter((x) => `${x.name} ${x.slug}`.toLowerCase().includes(s)) : rows
    if (sort) r = [...r].sort((a, b) => (a[sort.k]! > b[sort.k]! ? 1 : a[sort.k]! < b[sort.k]! ? -1 : 0) * sort.dir)
    return r
  }, [rows, q, sort])
  const pages = Math.max(1, Math.ceil(list.length / per))
  const cur = Math.min(page, pages - 1)
  const slice = list.slice(cur * per, cur * per + per)
  const allOn = slice.length > 0 && slice.every((r) => sel.includes(r.id))
  const shown = COLS.filter(([k]) => !hidden.includes(k))

  const open = (r?: CatRow) => {
    setErr(''); setMenu(null)
    setForm(r ? { id: r.id, name: r.name, slug: r.slug, color: r.color, parent: r.parentId || '', description: r.description } : { ...EMPTY })
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return
    start(async () => {
      const r = await save({ id: form.id || undefined, name: form.name, slug: form.slug, color: form.color, parent: form.parent || null, description: form.description })
      if (!r.ok) return setErr(r.error || 'Could not save')
      setMsg(form.id ? 'Category updated' : 'Category created'); setForm(null); router.refresh()
    })
  }
  const del = (ids: string[]) => {
    if (!confirm(`Delete ${ids.length} ${ids.length === 1 ? 'category' : 'categories'}? This cannot be undone.`)) return
    start(async () => {
      const r = await remove(ids)
      setMsg(r.ok ? 'Deleted' : r.error || 'Failed'); setSel([]); setMenu(null); router.refresh()
    })
  }

  return (
    <div>
      <Toast text={`${rows.length} records loaded successfully`} />{msg && <Toast key={msg} text={msg} />}
      <div className="d-bar">
        <div className="d-field"><I n="search" /><input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Search categories by name" /></div>
        {sel.length > 0 && canEdit && <button className="d-btn d-btn--danger" disabled={pending} onClick={() => del(sel)}><I n="trash" /> Delete {sel.length}</button>}
        <div className="d-rel">
          <button className="d-btn" onClick={() => setColMenu(!colMenu)}><I n="cols" /> Columns</button>
          {colMenu && (
            <div className="d-pop d-pop--l" onMouseLeave={() => setColMenu(false)}>
              {COLS.map(([k, l]) => <label key={k}><input type="checkbox" checked={!hidden.includes(k)} onChange={() => setHidden(hidden.includes(k) ? hidden.filter((h) => h !== k) : [...hidden, k])} /> {l}</label>)}
            </div>
          )}
        </div>
        {canEdit && <button className="d-btn d-btn--primary" onClick={() => open()}><I n="plus" /> New Category</button>}
      </div>

      <div className="d-tablewrap">
        <table className="d-tbl">
          <thead>
            <tr>
              <th className="chk"><input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? sel.filter((s) => !slice.some((r) => r.id === s)) : [...new Set([...sel, ...slice.map((r) => r.id)])])} /></th>
              {shown.map(([k, l]) => {
                const sortable = k !== 'color'
                return (
                  <th key={k} className={k === 'posts' || k === 'subs' ? 'num' : ''}>
                    <button disabled={!sortable} onClick={() => setSort(sort?.k === k ? { k, dir: (sort.dir * -1) as 1 | -1 } : { k, dir: 1 })}>{l}{sortable && <I n="sort" size={12} />}</button>
                  </th>
                )
              })}
              <th className="act" />
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 && <tr><td colSpan={shown.length + 2} className="d-empty">No categories found.</td></tr>}
            {slice.map((r) => (
              <tr key={r.id}>
                <td className="chk"><input type="checkbox" checked={sel.includes(r.id)} onChange={() => setSel(sel.includes(r.id) ? sel.filter((s) => s !== r.id) : [...sel, r.id])} /></td>
                {shown.map(([k]) => {
                  if (k === 'name') return <td key={k}>{canEdit ? <button className="d-link" onClick={() => open(r)}>{r.name}</button> : r.name}</td>
                  if (k === 'color') return <td key={k}><span className="d-swatch"><i style={{ background: r.color }} /><em>{r.color}</em></span></td>
                  if (k === 'posts') return <td key={k} className="num">{r.posts}</td>
                  if (k === 'subs') return <td key={k} className="num">{r.subs}</td>
                  return <td key={k}>{r[k as 'slug']}</td>
                })}
                <td className="act d-rel">
                  <button className="d-iconbtn" aria-label="Row actions" onClick={() => setMenu(menu === r.id ? null : r.id)}><I n="dots" /></button>
                  {menu === r.id && (
                    <div className="d-pop d-pop--r" onMouseLeave={() => setMenu(null)}>
                      {canEdit && <button onClick={() => open(r)}><I n="edit" /> Edit</button>}
                      <Link href={`/category/${r.slug}`} target="_blank" rel="noopener noreferrer"><I n="eye" /> View on site</Link>
                      {canEdit && <button className="red" onClick={() => del([r.id])}><I n="trash" /> Delete</button>}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="d-foot">
        <span>{list.length} total rows</span>
        <div className="d-pager">
          <span>Rows per page</span>
          <select value={per} onChange={(e) => { setPer(+e.target.value); setPage(0) }}>{[10, 20, 50].map((n) => <option key={n}>{n}</option>)}</select>
          <span>Page {cur + 1} of {pages}</span>
          <button disabled={cur === 0} onClick={() => setPage(0)}>«</button><button disabled={cur === 0} onClick={() => setPage(cur - 1)}>‹</button>
          <button disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>›</button><button disabled={cur >= pages - 1} onClick={() => setPage(pages - 1)}>»</button>
        </div>
      </div>
      <p className="d-showing">Showing {slice.length} of {list.length} rows</p>

      {form && (
        <div className="d-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) setForm(null) }}>
          <form className="d-dialog" onSubmit={submit}>
            <h2>{form.id ? 'Edit category' : 'New category'}</h2>
            <p className="d-muted">{form.id ? 'Renaming a category moves its posts with it.' : 'Choose a parent to make a subcategory.'}</p>
            <label>Name<input required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Model 3" /></label>
            {!form.id && (
              <label>Parent<select value={form.parent} onChange={(e) => setForm({ ...form, parent: e.target.value })}>
                <option value="">None (main category)</option>
                {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></label>
            )}
            <label>Slug<input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="Generated from the name if empty" /></label>
            <div className="d-fieldrow">
              <span>Color</span>
              <div className="d-colors">
                <input type="color" aria-label="Pick a colour" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
                <input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} maxLength={7} aria-label="Hex colour" />
                {PRESETS.map((c) => <button type="button" key={c} aria-label={c} className={c === form.color ? 'on' : ''} style={{ background: c }} onClick={() => setForm({ ...form, color: c })} />)}
              </div>
            </div>
            <label>Description<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Shown on the category page (optional)" /></label>
            {err && <p className="d-err">{err}</p>}
            <div className="d-dialog__foot">
              <button type="button" className="d-btn" onClick={() => setForm(null)}>Cancel</button>
              <button className="d-btn d-btn--primary" disabled={pending}>{pending ? 'Saving…' : form.id ? 'Save changes' : 'Create category'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
