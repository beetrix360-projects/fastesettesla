import { requireUser } from '@/lib/dash'
import { rolesOf } from '@/lib/access'
import { PageHead } from '@/components/dash/ui'
import DataTable from '@/components/dash/DataTable'
import { deleteDoc } from '../../actions'

// Newsletter sign-ups from the website form (saved by POST /api/newsletter).
export default async function Subscribers() {
  const { payload, user } = await requireUser('admin', 'editor')
  const r = await payload.find({ collection: 'subscribers', limit: 5000, pagination: false, depth: 0, sort: '-createdAt', overrideAccess: true })
  const rows = r.docs.map((d: any) => ({
    id: String(d.id), email: d.email, source: d.source || 'site',
    subscribed: d.createdAt ? new Date(d.createdAt).toISOString().slice(0, 16).replace('T', ' ') : '-', // sorts correctly as text
    edit: `/admin/collections/subscribers/${d.id}`,
  }))
  return (
    <>
      <PageHead title="Subscribers" sub="People who signed up to the newsletter on the website." icon="mail">
        <a className="d-btn" href="/dashboard/subscribers/export" download>Export CSV</a>
      </PageHead>
      <DataTable noun="subscribers" placeholder="Search subscribers by email" editBase="/admin/collections/subscribers"
        deleteAction={deleteDoc.bind(null, 'subscribers')} canDelete={rolesOf(user).includes('admin')}
        cols={[{ key: 'email', label: 'Email' }, { key: 'source', label: 'Source' }, { key: 'subscribed', label: 'Subscribed (UTC)' }]} rows={rows} />
    </>
  )
}
