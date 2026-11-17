import test from 'node:test'
import assert from 'node:assert/strict'
import { MongoStore, createStore } from '../server/core/store.js'
import { getConfig } from '../server/core/config.js'

// Minimal in-memory stand-in for a MongoDB collection (only what MongoStore uses).
function fakeCollection() {
  const docs = new Map()
  const cursor = (rows) => ({
    _rows: rows,
    sort(spec) {
      const [[k, dir]] = Object.entries(spec)
      this._rows = [...this._rows].sort((a, b) => String(a[k]).localeCompare(String(b[k])) * dir)
      return this
    },
    skip(n) { this._rows = this._rows.slice(n); return this },
    limit(n) { this._rows = this._rows.slice(0, n); return this },
    async toArray() { return this._rows },
  })
  return {
    async createIndex() {},
    async replaceOne(f, doc) { docs.set(f._id, structuredClone(doc)) },
    async findOne(f) { return docs.has(f._id) ? structuredClone(docs.get(f._id)) : null },
    async countDocuments() { return docs.size },
    find() { return cursor([...docs.values()].map((d) => structuredClone(d))) },
  }
}

const order = (ref, createdAt) => ({
  reference: ref, status: 'received', createdAt, pickup: 'Today 9:00am',
  customer: { name: 'Ada' }, total: 10, itemCount: 2, items: [], notification: { state: 'sent' },
})

test('MongoStore: save/get round-trip hides _id', async () => {
  const s = new MongoStore({ collection: fakeCollection() })
  await s.save(order('PH-AAAAAA', '2026-11-16T01:00:00Z'))
  const got = await s.get('PH-AAAAAA')
  assert.equal(got.reference, 'PH-AAAAAA')
  assert.equal('_id' in got, false)
  assert.equal(await s.get('nope'), null)
  assert.equal(await s.referenceExists('PH-AAAAAA'), true)
})

test('MongoStore: updateStatus, newest-first listing, paging', async () => {
  const s = new MongoStore({ collection: fakeCollection() })
  await s.save(order('PH-AAAAAA', '2026-11-16T01:00:00Z'))
  await s.save(order('PH-BBBBBB', '2026-11-16T02:00:00Z'))
  const updated = await s.updateStatus('PH-AAAAAA', 'ready')
  assert.equal(updated.status, 'ready')
  const all = await s.listAll()
  assert.deepEqual(all.map((o) => o.reference), ['PH-BBBBBB', 'PH-AAAAAA'])
  const page = await s.listDetailed({ limit: 1, offset: 1 })
  assert.equal(page.total, 2)
  assert.equal(page.orders[0].reference, 'PH-AAAAAA')
  assert.equal((await s.list()).orders[0].customerName, 'Ada')
  assert.equal(await s.updateStatus('PH-ZZZZZZ', 'ready'), null)
})

test('config picks mongo automatically when MONGODB_URI is set', () => {
  assert.equal(getConfig({ MONGODB_URI: 'mongodb://x' }).storeDriver, 'mongo')
  assert.equal(getConfig({}).storeDriver, 'file')
  assert.equal(getConfig({ MONGODB_URI: 'mongodb://x', STORE_DRIVER: 'memory' }).storeDriver, 'memory')
  assert.ok(createStore({ storeDriver: 'mongo', mongoUri: 'mongodb://x' }) instanceof MongoStore)
})
