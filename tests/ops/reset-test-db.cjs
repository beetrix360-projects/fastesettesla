const mongoose = require('mongoose')
const uri = process.env.DATABASE_URI || ''
const dbName = (uri.split('?')[0].split('/').pop() || '')
if (dbName !== 'ft-test') {
  console.log('REFUSING: database is "' + dbName + '", not ft-test')
  process.exit(1)
}
mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 })
  .then(async () => {
    const cols = await mongoose.connection.db.listCollections().toArray()
    for (const c of cols) {
      try { await mongoose.connection.db.collection(c.name).drop(); console.log('dropped', c.name) }
      catch (e) { await mongoose.connection.db.collection(c.name).deleteMany({}); console.log('emptied', c.name) }
    }
    console.log('ft-test is empty')
    process.exit(0)
  })
  .catch((e) => {
    console.log('FAIL: ' + String(e.message).slice(0, 120))
    process.exit(1)
  })
