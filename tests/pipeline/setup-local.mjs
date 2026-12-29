// Adds the three categories and four grey test ad boxes. LOCAL database only. Run after "npm run seed".
//   node --env-file=.env tests/pipeline/setup-local.mjs
import mongoose from 'mongoose'

const uri = process.env.DATABASE_URI || ''
if (!/^mongodb:\/\/([^@/]*@)?(localhost|127\.0\.0\.1)(:\d+)?\//.test(uri)) {
  console.error('Stopped: DATABASE_URI must point at a database on this computer.')
  process.exit(1)
}
await mongoose.connect(uri)
const db = mongoose.connection.db

const parent = await db.collection('categories').findOne({ slug: 'news-rumors-industry-analysis' })
if (!parent) {
  console.error('Stopped: run "npm run seed" first.')
  process.exit(1)
}
const now = new Date()
for (const [i, name] of ['Automotive', 'Technology', 'Business'].entries()) {
  await db.collection('categories').updateOne(
    { slug: name.toLowerCase() },
    { $set: { name, parent: parent._id, updatedAt: now }, $setOnInsert: { slug: name.toLowerCase(), order: 90 + i, createdAt: now } },
    { upsert: true },
  )
  console.log('category', name)
}
for (const id of ['article-top-leaderboard', 'article-sidebar-box', 'article-after-content', 'article-sticky-footer']) {
  const snippet = `<div style="background:#bbb;color:#000;font:16px sans-serif;display:flex;align-items:center;justify-content:center;height:90px">MM-TEST-${id}</div>`
  const r = await db.collection('ads').updateOne({ slotId: id }, { $set: { format: 'html', snippet, enabled: true, updatedAt: now } })
  console.log('test ad', id, r.matchedCount ? 'ok' : 'NOT FOUND')
}
await mongoose.disconnect()
