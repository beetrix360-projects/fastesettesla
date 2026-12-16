import { randomUUID } from 'crypto'
import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/dash'
import { rolesOf } from '@/lib/access'
import { PageHead } from '@/components/dash/ui'

const field = { display: 'block', width: '100%', marginTop: 6, padding: 10, borderRadius: 8, border: '1px solid #333', background: 'transparent', color: 'inherit' }
const button = { justifySelf: 'start', padding: '10px 20px', borderRadius: 8, border: 0, background: '#2f6fed', color: '#fff', cursor: 'pointer' }

export default async function Account() {
  const { payload, user } = await requireUser()
  const me: any = await payload.findByID({ collection: 'users', id: user.id, user, overrideAccess: false, showHiddenFields: true })
  const roles: string[] = rolesOf(me)
  const isAdmin = roles.includes('admin')

  async function save(formData: FormData) {
    'use server'
    const { payload, user } = await requireUser()
    const password = String(formData.get('password') || '')
    const data: any = {
      email: String(formData.get('email') || '').trim(),
      name: String(formData.get('name') || '').trim(),
    }
    if (password) data.password = password
    // admins keep their own admin role, so you can't lock yourself out
    if (rolesOf(user).includes('admin')) data.roles = ['admin', ...formData.getAll('roles').map(String)]
    await payload.update({ collection: 'users', id: user.id, data, user, overrideAccess: false })
    revalidatePath('/dashboard', 'layout')
  }

  async function newKey() {
    'use server'
    const { payload, user } = await requireUser()
    await payload.update({ collection: 'users', id: user.id, data: { enableAPIKey: true, apiKey: randomUUID() } as any, user, overrideAccess: false })
    revalidatePath('/dashboard/account')
  }

  return (
    <>
      <PageHead title="Account" sub="Manage your profile and sign-in details." icon="users" />
      <form action={save} style={{ maxWidth: 420, display: 'grid', gap: 16 }}>
        <small style={{ opacity: 0.6 }}>Created {new Date(me.createdAt).toLocaleString()} · Last modified {new Date(me.updatedAt).toLocaleString()}</small>
        <label>Email<input name="email" type="email" required defaultValue={me.email} style={field} /></label>
        <label>Name<input name="name" defaultValue={me.name || ''} style={field} /></label>
        <label>New password (leave blank to keep current)<input name="password" type="password" minLength={8} autoComplete="new-password" style={field} /></label>
        <fieldset style={{ border: 0, padding: 0, display: 'flex', gap: 16 }}>
          <legend>Roles</legend>
          {['admin', 'editor', 'author'].map((r) => (
            <label key={r}><input type="checkbox" name="roles" value={r} defaultChecked={roles.includes(r)} disabled={!isAdmin || r === 'admin'} /> {r}</label>
          ))}
        </fieldset>
        <button type="submit" style={button}>Save</button>
        <label>API key<input readOnly value={me.apiKey || ''} placeholder="No key yet" style={field} /></label>
        <button formAction={newKey} formNoValidate style={button}>Generate new API key</button>
      </form>
    </>
  )
}
