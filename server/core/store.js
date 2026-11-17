/**
 * Order persistence.
 *
 * Three drivers, same interface ('file', 'memory', 'mongo'):
 *   - 'file'   — one JSON document per order under DATA_DIR/orders, written
 *                atomically (temp file + rename) so a crash mid-write cannot
 *                corrupt an existing order. Survives restarts.
 *   - 'memory' — for tests and ephemeral serverless runs.
 *
 * A small in-process index keeps GET /api/orders/:reference O(1) without
 * reading every file.
 */
import fs from 'node:fs/promises'
import path from 'node:path'

const REF_RE = /^PH-[A-Z0-9]{6}$/

export class FileStore {
  constructor(dataDir) {
    this.dataDir = dataDir
    this.ordersDir = path.join(dataDir, 'orders')
    this.indexPath = path.join(dataDir, 'index.json')
    this.index = null
    this.ready = null
  }

  async init() {
    if (this.ready) return this.ready
    this.ready = (async () => {
      await fs.mkdir(this.ordersDir, { recursive: true })
      try {
        const raw = await fs.readFile(this.indexPath, 'utf8')
        this.index = JSON.parse(raw)
      } catch {
        this.index = {}
      }
      return this
    })()
    return this.ready
  }

  async _writeIndex() {
    const tmp = `${this.indexPath}.${process.pid}.tmp`
    await fs.writeFile(tmp, JSON.stringify(this.index, null, 2), 'utf8')
    await fs.rename(tmp, this.indexPath)
  }

  async save(order) {
    await this.init()
    const file = path.join(this.ordersDir, `${order.reference}.json`)
    const tmp = `${file}.${process.pid}.tmp`
    await fs.writeFile(tmp, JSON.stringify(order, null, 2), 'utf8')
    await fs.rename(tmp, file)

    this.index[order.reference] = {
      reference: order.reference,
      createdAt: order.createdAt,
      pickup: order.pickup,
      pickupAt: order.pickupAt || null,
      customerName: order.customer.name,
      total: order.total,
      itemCount: order.itemCount,
      status: order.status,
      notification: order.notification?.state || 'unknown',
    }
    await this._writeIndex()
    return order
  }

  async get(reference) {
    await this.init()
    if (!REF_RE.test(String(reference || ''))) return null
    try {
      const raw = await fs.readFile(path.join(this.ordersDir, `${reference}.json`), 'utf8')
      return JSON.parse(raw)
    } catch {
      return null
    }
  }

  async list({ limit = 50, offset = 0 } = {}) {
    await this.init()
    const rows = Object.values(this.index).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt)),
    )
    return {
      total: rows.length,
      limit,
      offset,
      orders: rows.slice(offset, offset + limit),
    }
  }

  async updateStatus(reference, status) {
    const order = await this.get(reference)
    if (!order) return null
    order.status = status
    order.updatedAt = new Date().toISOString()
    return this.save(order)
  }

  async referenceExists(reference) {
    await this.init()
    return Boolean(this.index[reference])
  }

  /**
   * Every order document, newest first — what the sales summary aggregates.
   *
   * Uncapped on purpose: a summary over "last 7 days" must see all of them,
   * not the first page. Fine for a single cafe; a busy shop should move this
   * aggregation into SQL (see the README).
   */
  async listAll() {
    await this.init()
    const rows = Object.values(this.index).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt)),
    )
    const orders = await Promise.all(rows.map((row) => this.get(row.reference)))
    return orders.filter(Boolean)
  }

  /**
   * Full order documents, newest first — what the staff board needs.
   * The index alone has no item lines or notes, so each document is read.
   * Bounded by `limit` (max 200) to keep a single request cheap.
   */
  async listDetailed({ limit = 200, offset = 0 } = {}) {
    await this.init()
    const rows = Object.values(this.index).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt)),
    )
    const page = rows.slice(offset, offset + limit)
    const orders = await Promise.all(page.map((row) => this.get(row.reference)))
    return {
      total: rows.length,
      limit,
      offset,
      orders: orders.filter(Boolean),
    }
  }
}

export class MemoryStore {
  constructor() {
    this.orders = new Map()
  }

  async init() {
    return this
  }

  async save(order) {
    this.orders.set(order.reference, order)
    return order
  }

  async get(reference) {
    if (!REF_RE.test(String(reference || ''))) return null
    return this.orders.get(reference) || null
  }

  async list({ limit = 50, offset = 0 } = {}) {
    const rows = [...this.orders.values()]
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map((o) => ({
        reference: o.reference,
        createdAt: o.createdAt,
        pickup: o.pickup,
        customerName: o.customer.name,
        total: o.total,
        itemCount: o.itemCount,
        status: o.status,
        notification: o.notification?.state || 'unknown',
      }))
    return { total: rows.length, limit, offset, orders: rows.slice(offset, offset + limit) }
  }

  async updateStatus(reference, status) {
    const order = await this.get(reference)
    if (!order) return null
    order.status = status
    order.updatedAt = new Date().toISOString()
    return this.save(order)
  }

  async referenceExists(reference) {
    return this.orders.has(reference)
  }

  async listAll() {
    return [...this.orders.values()].sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt)),
    )
  }

  async listDetailed({ limit = 200, offset = 0 } = {}) {
    const rows = [...this.orders.values()].sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt)),
    )
    return {
      total: rows.length,
      limit,
      offset,
      orders: rows.slice(offset, offset + limit),
    }
  }
}


/**
 * MongoDB driver (use on Vercel / any host without a persistent disk).
 * One document per order, `_id` = the order reference. Same interface as the
 * other stores. The client is cached on `globalThis` so warm serverless
 * invocations reuse one connection.
 *
 * `collection` can be injected (tests do this); otherwise it is created from
 * MONGODB_URI / MONGODB_DB.
 */
export class MongoStore {
  constructor({ uri, dbName = 'poolhouse', collection = null } = {}) {
    this.uri = uri
    this.dbName = dbName
    this.col = collection
    this.ready = null
  }

  async init() {
    if (this.ready) return this.ready
    this.ready = (async () => {
      if (!this.col) {
        if (!this.uri) throw new Error('MONGODB_URI is not set')
        const { MongoClient } = await import('mongodb')
        globalThis.__poolhouseMongo ||= new MongoClient(this.uri, {
          serverSelectionTimeoutMS: 8000,
        }).connect()
        const client = await globalThis.__poolhouseMongo
        this.col = client.db(this.dbName).collection('orders')
        await this.col.createIndex({ createdAt: -1 })
      }
      return this
    })()
    // If connecting failed, allow a retry on the next request.
    this.ready.catch(() => {
      this.ready = null
      globalThis.__poolhouseMongo = undefined
    })
    return this.ready
  }

  _strip(doc) {
    if (!doc) return null
    const { _id, ...rest } = doc
    return rest
  }

  async save(order) {
    await this.init()
    await this.col.replaceOne({ _id: order.reference }, { _id: order.reference, ...order }, { upsert: true })
    return order
  }

  async get(reference) {
    await this.init()
    if (!REF_RE.test(String(reference || ''))) return null
    return this._strip(await this.col.findOne({ _id: reference }))
  }

  async list({ limit = 50, offset = 0 } = {}) {
    await this.init()
    const [total, docs] = await Promise.all([
      this.col.countDocuments({}),
      this.col.find({}).sort({ createdAt: -1 }).skip(offset).limit(limit).toArray(),
    ])
    const orders = docs.map((o) => ({
      reference: o.reference,
      createdAt: o.createdAt,
      pickup: o.pickup,
      pickupAt: o.pickupAt || null,
      customerName: o.customer?.name,
      total: o.total,
      itemCount: o.itemCount,
      status: o.status,
      notification: o.notification?.state || 'unknown',
    }))
    return { total, limit, offset, orders }
  }

  async updateStatus(reference, status) {
    const order = await this.get(reference)
    if (!order) return null
    order.status = status
    order.updatedAt = new Date().toISOString()
    return this.save(order)
  }

  async referenceExists(reference) {
    await this.init()
    return Boolean(await this.col.findOne({ _id: reference }, { projection: { _id: 1 } }))
  }

  async listAll() {
    await this.init()
    const docs = await this.col.find({}).sort({ createdAt: -1 }).toArray()
    return docs.map((d) => this._strip(d))
  }

  async listDetailed({ limit = 200, offset = 0 } = {}) {
    await this.init()
    const [total, docs] = await Promise.all([
      this.col.countDocuments({}),
      this.col.find({}).sort({ createdAt: -1 }).skip(offset).limit(limit).toArray(),
    ])
    return { total, limit, offset, orders: docs.map((d) => this._strip(d)) }
  }
}

export function createStore(config) {
  if (config.storeDriver === 'memory') return new MemoryStore()
  if (config.storeDriver === 'mongo') {
    return new MongoStore({ uri: config.mongoUri, dbName: config.mongoDb })
  }
  return new FileStore(config.dataDir)
}
