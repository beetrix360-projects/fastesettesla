import { getPayload } from 'payload'

let indexes: Promise<unknown> | null = null

/** Saves a nonce. Returns false if this key has already used it. */
export async function saveNonce(keyId: string, nonce: string): Promise<boolean> {
  const config = (await import('@payload-config')).default
  const payload = (await getPayload({ config })) as any
  const nonces = payload.db.connection.collection('mm_pipeline_nonces')
  indexes ??= Promise.all([
    nonces.createIndex({ keyId: 1, nonce: 1 }, { unique: true }),
    nonces.createIndex({ createdAt: 1 }, { expireAfterSeconds: 900 }),
  ]).catch((e) => {
    indexes = null // try again on the next request
    throw e
  })
  await indexes
  try {
    await nonces.insertOne({ keyId, nonce, createdAt: new Date() })
    return true
  } catch (e: any) {
    if (e?.code === 11000) return false
    throw e
  }
}
