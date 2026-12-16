'use server'
import crypto from 'crypto'
import { revalidatePath } from 'next/cache'
import { requireUser, slugify } from '@/lib/dash'
import { cleanAppearance, cleanLayout, type AdAppearance, type AdSpacing, type Device } from '@/lib/ads'

type R = { ok: boolean; error?: string; token?: string }
const run = async (fn: () => Promise<any>, path: string): Promise<R> => {
  try { const out = await fn(); revalidatePath(path); revalidatePath('/'); return { ok: true, ...(out || {}) } }
  catch (e: any) { return { ok: false, error: e?.message || 'Something went wrong' } }
}

export async function deleteDoc(collection: 'posts' | 'ads' | 'media' | 'users' | 'subscribers', ids: string[]): Promise<R> {
  const { payload, user } = await requireUser()
  return run(async () => { for (const id of ids) await payload.delete({ collection, id, user, overrideAccess: false }) }, '/dashboard')
}

export async function setAdEnabled(id: string, enabled: boolean): Promise<R> {
  const { payload, user } = await requireUser()
  return run(() => payload.update({ collection: 'ads', id, data: { enabled }, user, overrideAccess: false }), '/dashboard/ads')
}

export async function saveSettings(data: Record<string, any>): Promise<R> {
  const { payload, user } = await requireUser()
  return run(() => payload.updateGlobal({ slug: 'site-settings', data, user, overrideAccess: false }), '/dashboard/settings')
}

// Payload keeps one API key per user: generating a token turns the key on for the signed-in user and shows it once.
export async function generateToken(): Promise<R> {
  const { payload, user } = await requireUser()
  const token = crypto.randomBytes(24).toString('hex')
  return run(async () => {
    await payload.update({ collection: 'users', id: user.id, data: { enableAPIKey: true, apiKey: token }, user, overrideAccess: false })
    return { token }
  }, '/dashboard/tokens')
}
export async function revokeToken(id: string): Promise<R> {
  const { payload, user } = await requireUser('admin')
  return run(() => payload.update({ collection: 'users', id, data: { enableAPIKey: false }, user, overrideAccess: false }), '/dashboard/tokens')
}

// ---- Categories (Dashboard -> Categories) ----
export type CategoryInput = { id?: string; name: string; slug?: string; color?: string; parent?: string | null; description?: string }
const refreshSite = () => { revalidatePath('/', 'layout'); revalidatePath('/dashboard/categories') }

export async function saveCategory(input: CategoryInput): Promise<R> {
  const { payload, user } = await requireUser('admin', 'editor')
  return run(async () => {
    const name = input.name.trim()
    if (!name) throw new Error('Name is required')
    const data: Record<string, any> = {
      name, slug: slugify(input.slug?.trim() || name),
      color: /^#[0-9a-f]{6}$/i.test(input.color || '') ? input.color : '#3498db',
      parent: input.parent || null, description: input.description?.trim() || '',
    }
    if (input.id) {
      await payload.update({ collection: 'categories', id: input.id, data, user, overrideAccess: false })
    } else {
      const last = await payload.find({ collection: 'categories', sort: '-order', limit: 1, depth: 0 })
      await payload.create({ collection: 'categories', data: { ...data, order: (last.docs[0]?.order ?? 0) + 1 }, user, overrideAccess: false })
    }
    refreshSite()
  }, '/dashboard/categories')
}

export async function deleteCategories(ids: string[]): Promise<R> {
  const { payload, user } = await requireUser('admin', 'editor')
  const errors: string[] = []
  for (const id of ids) {
    try { await payload.delete({ collection: 'categories', id, user, overrideAccess: false }) }
    catch (e: any) { errors.push(e?.message || 'Could not delete') }
  }
  refreshSite()
  return errors.length ? { ok: false, error: errors[0] + (errors.length > 1 ? ` (+${errors.length - 1} more)` : '') } : { ok: true }
}

// ---- Ads Manager ----
export type AdInput = {
  id: string; format: string; snippet: string; mediaUrl: string; clickUrl: string; enabled: boolean
  native: { title: string; excerpt: string; image: string; sponsorName: string; sponsorLabel: string }
  sizes: { desktop: string; tablet: string; mobile: string }
  showLabel: boolean; labelText: string; showClose: boolean
  layout: Record<Device, AdSpacing>; appearance: AdAppearance
}
export async function saveAd(i: AdInput): Promise<R> {
  const { payload, user } = await requireUser('admin', 'editor')
  return run(() => payload.update({
    collection: 'ads', id: i.id, user, overrideAccess: false,
    data: {
      format: ['html', 'banner', 'video', 'native'].includes(i.format) ? i.format : 'html',
      snippet: i.snippet.trim(), mediaUrl: i.mediaUrl.trim(), clickUrl: i.clickUrl.trim(), enabled: i.enabled,
      native: i.native, sizes: i.sizes, showLabel: i.showLabel, labelText: i.labelText.trim() || 'Advertisement', showClose: i.showClose,
      layout: cleanLayout(i.layout), appearance: cleanAppearance(i.appearance),
    },
  }), '/dashboard/ads')
}

export async function removeAdCode(id: string): Promise<R> {
  const { payload, user } = await requireUser('admin', 'editor')
  return run(() => payload.update({ collection: 'ads', id, data: { snippet: '', mediaUrl: '', clickUrl: '', native: { title: '', excerpt: '', image: '', sponsorName: '' } }, user, overrideAccess: false }), '/dashboard/ads')
}

// ad code / on-off for ONE article (it replaces the position's site-wide ad on that article only)
export async function saveArticleOverrides(postId: string, overrides: { slotId: string; enabled: boolean; snippet: string }[]): Promise<R> {
  const { payload, user } = await requireUser('admin', 'editor')
  return run(async () => {
    const cur: any = await payload.findByID({ collection: 'posts', id: postId, depth: 0, draft: true, overrideAccess: true })
    await payload.update({
      collection: 'posts', id: postId, user, overrideAccess: false,
      data: { adOverrides: overrides.map((o) => ({ slotId: o.slotId, enabled: o.enabled, snippet: o.snippet.trim() })), _status: cur._status },
    })
  }, '/dashboard/ads')
}
