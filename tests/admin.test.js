/**
 * Pickup resolution + admin board tests.
 *
 * The pickup label the customer picks ("Today 7:15am") is relative, so the
 * server must turn it into an absolute instant in Melbourne time. These tests
 * pin that behaviour, including the DST boundary, because the staff board's
 * "due in X min" is only as good as this conversion.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { resolvePickupAt, melbourneOffsetMinutes } from '../server/core/pickup.js'
import { createApi } from '../server/core/app.js'

const ORIGIN = 'http://localhost:5173'

function makeApi(overrides = {}) {
  return createApi({
    storeDriver: 'memory',
    adminToken: 'test-token',
    allowedOrigins: [ORIGIN],
    allowNoOrigin: true,
    cafeEmail: '',
    resendApiKey: '',
    smtp: { host: '', port: 587, secure: false, user: '', pass: '' },
    webhookUrl: '',
    rateLimit: { windowMs: 60_000, maxOrders: 100, maxGeneral: 1000 },
    ...overrides,
  })
}

/* --------------------------- pickup resolution --------------------------- */

test('resolvePickupAt: "Today" resolves to the same Melbourne day', () => {
  // 2026-11-05T00:30:00Z is 11:30am Thursday in Melbourne (AEDT, +11).
  const placed = '2026-11-05T00:30:00.000Z'
  const iso = resolvePickupAt('Today 1:15pm', placed)
  assert.ok(iso, 'expected a timestamp')
  // 1:15pm AEDT = 02:15Z
  assert.equal(iso, '2026-11-05T02:15:00.000Z')
})

test('resolvePickupAt: "Tomorrow" rolls one Melbourne day forward', () => {
  const placed = '2026-11-05T00:30:00.000Z' // Thursday 11:30am Melbourne
  const iso = resolvePickupAt('Tomorrow 7:00am', placed)
  assert.equal(iso, '2026-11-05T20:00:00.000Z') // Friday 7am AEDT
})

test('resolvePickupAt: a weekday name picks the next occurrence', () => {
  const placed = '2026-11-05T00:30:00.000Z' // Thursday
  const iso = resolvePickupAt('Monday 7:00am', placed)
  // Next Monday is 9 Nov; 7am AEDT = 20:00Z on the 8th.
  assert.equal(iso, '2026-11-08T20:00:00.000Z')
})

test('resolvePickupAt: a weekday name equal to today stays today', () => {
  const placed = '2026-11-05T00:30:00.000Z' // Thursday
  const iso = resolvePickupAt('Thursday 2:00pm', placed)
  assert.equal(iso, '2026-11-05T03:00:00.000Z')
})

test('resolvePickupAt: 12am and 12pm are handled correctly', () => {
  const placed = '2026-11-05T00:30:00.000Z'
  assert.equal(resolvePickupAt('Today 12:00pm', placed), '2026-11-05T01:00:00.000Z')
  assert.equal(resolvePickupAt('Today 12:00am', placed), '2026-11-04T13:00:00.000Z')
})

test('resolvePickupAt: DST transition is respected', () => {
  // Melbourne goes to AEDT on 2026-10-04 (clocks forward 2am -> 3am).
  const beforeDst = '2026-10-01T00:00:00.000Z'
  const afterDst = '2026-10-10T00:00:00.000Z'
  assert.equal(melbourneOffsetMinutes(new Date(beforeDst)), 600) // AEST +10
  assert.equal(melbourneOffsetMinutes(new Date(afterDst)), 660) // AEDT +11

  // 7am on 1 Oct is +10 => 21:00Z on 30 Sep.
  assert.equal(resolvePickupAt('Today 7:00am', beforeDst), '2026-09-30T21:00:00.000Z')
  // 7am on 10 Oct is +11 => 20:00Z on 9 Oct.
  assert.equal(resolvePickupAt('Today 7:00am', afterDst), '2026-10-09T20:00:00.000Z')
})

test('resolvePickupAt: unparseable labels return null instead of guessing', () => {
  assert.equal(resolvePickupAt('', '2026-11-05T00:30:00.000Z'), null)
  assert.equal(resolvePickupAt('sometime', '2026-11-05T00:30:00.000Z'), null)
  assert.equal(resolvePickupAt('Today 25:00pm', '2026-11-05T00:30:00.000Z'), null)
  assert.equal(resolvePickupAt('Today 7:15am', 'not-a-date'), null)
})

/* ------------------------------ admin board ------------------------------ */

const order = {
  items: [{ id: 'flatwhite', qty: 2 }],
  customer: { name: 'Ada Lovelace', phone: '0412 345 678' },
  pickup: 'Today 9:15am',
  notes: 'Oat milk',
}

test('POST /api/orders stores an absolute pickupAt', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'POST',
    pathname: '/api/orders',
    headers: { origin: ORIGIN },
    body: order,
    ip: '1.1.1.1',
  })
  assert.equal(res.status, 201)
  assert.ok(res.body.order.pickupAt, 'pickupAt should be present')
  assert.ok(!Number.isNaN(new Date(res.body.order.pickupAt).getTime()))
  assert.equal(res.body.order.pickup, 'Today 9:15am')
})

test('admin list returns full documents with items, notes and pickupAt', async () => {
  const api = makeApi()
  await api.handle({
    method: 'POST',
    pathname: '/api/orders',
    headers: { origin: ORIGIN },
    body: order,
    ip: '1.1.1.1',
  })

  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    search: '?limit=200',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
  })

  assert.equal(res.status, 200)
  assert.equal(res.body.orders.length, 1)
  const [row] = res.body.orders
  assert.equal(row.customer.name, 'Ada Lovelace')
  assert.equal(row.notes, 'Oat milk')
  assert.equal(row.items.length, 1)
  assert.equal(row.items[0].qty, 2)
  assert.equal(row.items[0].lineTotal, 10)
  assert.equal(row.total, 10)
  assert.ok(row.pickupAt)
  assert.equal(row.status, 'received')
})

test('admin list is newest first', async () => {
  const api = makeApi()
  const refs = []
  for (let i = 0; i < 3; i += 1) {
    const res = await api.handle({
      method: 'POST',
      pathname: '/api/orders',
      headers: { origin: ORIGIN },
      body: order,
      ip: `10.0.0.${i}`,
    })
    refs.push(res.body.order.reference)
    await new Promise((r) => setTimeout(r, 5))
  }

  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
  })

  const returned = res.body.orders.map((o) => o.reference)
  assert.deepEqual(returned, [...refs].reverse())
})

test('admin status update is reflected in the list', async () => {
  const api = makeApi()
  const created = await api.handle({
    method: 'POST',
    pathname: '/api/orders',
    headers: { origin: ORIGIN },
    body: order,
    ip: '1.1.1.1',
  })
  const ref = created.body.order.reference

  const patched = await api.handle({
    method: 'PATCH',
    pathname: `/api/admin/orders/${ref}`,
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
    body: { status: 'ready' },
  })
  assert.equal(patched.status, 200)
  assert.equal(patched.body.order.status, 'ready')
  assert.ok(patched.body.order.updatedAt)

  const list = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
  })
  assert.equal(list.body.orders[0].status, 'ready')
})

test('admin list rejects a missing token', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    headers: { origin: ORIGIN },
  })
  assert.equal(res.status, 401)
})

test('admin list rejects a wrong token', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    headers: { origin: ORIGIN, authorization: 'Bearer nope' },
  })
  assert.equal(res.status, 401)
})

test('admin list accepts the X-Admin-Token header too', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    headers: { origin: ORIGIN, 'x-admin-token': 'test-token' },
  })
  assert.equal(res.status, 200)
})

test('admin list is empty (not an error) before any orders exist', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
  })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.orders, [])
  assert.equal(res.body.total, 0)
})
