/**
 * API tests — run with `npm test`.
 *
 * These exercise the real handler (validation, pricing, persistence,
 * notification fallback, rate limiting, CORS, admin auth) with no network
 * calls: the notifier is only reached when a channel is configured, and the
 * tests deliberately run with none configured.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from '../server/core/app.js'
import { validateOrderPayload } from '../server/core/validate.js'
import { getConfig } from '../server/core/config.js'
import { randomReference } from '../server/core/reference.js'
import { orderEmailHtml, escapeHtml } from '../server/core/emailTemplate.js'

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

const validBody = {
  items: [
    { id: 'flatwhite', qty: 2 },
    { id: 'croissant', qty: 1 },
  ],
  customer: { name: 'Ada Lovelace', phone: '0412 345 678' },
  pickup: 'Today 9:15am',
  notes: 'Oat milk please',
}

const post = (api, body, headers = { origin: ORIGIN }) =>
  api.handle({ method: 'POST', pathname: '/api/orders', headers, body, ip: '1.2.3.4' })

/* ------------------------------- health ------------------------------- */

test('GET /api/health reports healthy and notification state', async () => {
  const api = makeApi()
  const res = await api.handle({ method: 'GET', pathname: '/api/health', headers: { origin: ORIGIN } })
  assert.equal(res.status, 200)
  assert.equal(res.body.ok, true)
  assert.equal(res.body.status, 'healthy')
  assert.equal(res.body.notifications.configured, false)
  assert.equal(res.body.adminEnabled, true)
})

/* -------------------------------- menu -------------------------------- */

test('GET /api/menu returns the authoritative prices', async () => {
  const api = makeApi()
  const res = await api.handle({ method: 'GET', pathname: '/api/menu', headers: { origin: ORIGIN } })
  assert.equal(res.status, 200)
  const flat = res.body.items.find((i) => i.id === 'flatwhite')
  assert.equal(flat.price, 5)
  assert.equal(res.body.items.length, 22)
})

/* ------------------------------- orders ------------------------------- */

test('POST /api/orders creates an order with a server-issued reference', async () => {
  const api = makeApi()
  const res = await post(api, validBody)

  assert.equal(res.status, 201)
  assert.equal(res.body.ok, true)
  assert.match(res.body.order.reference, /^PH-[A-Z0-9]{6}$/)
  assert.equal(res.body.order.total, 15.5) // 2 × 5.00 + 5.50
  assert.equal(res.body.order.itemCount, 3)
  assert.equal(res.body.order.status, 'received')
  assert.equal(res.body.order.notification.state, 'not_configured')
  assert.ok(res.body.notice, 'a notice explains the cafe was not emailed')
})

test('server recomputes the total and ignores client-supplied prices', async () => {
  const api = makeApi()
  const res = await post(api, {
    ...validBody,
    items: [{ id: 'flatwhite', qty: 2, price: 0.01, lineTotal: 0.02 }],
    total: 0.02,
  })

  assert.equal(res.status, 201)
  assert.equal(res.body.order.total, 10)
  assert.equal(res.body.order.items[0].price, 5)
})

test('duplicate item ids are merged, not double-counted', async () => {
  const api = makeApi()
  const res = await post(api, {
    ...validBody,
    items: [
      { id: 'latte', qty: 1 },
      { id: 'latte', qty: 2 },
    ],
  })
  assert.equal(res.status, 201)
  assert.equal(res.body.order.items.length, 1)
  assert.equal(res.body.order.items[0].qty, 3)
  assert.equal(res.body.order.total, 15)
})

test('unknown menu item is rejected', async () => {
  const api = makeApi()
  const res = await post(api, { ...validBody, items: [{ id: 'unicorn-frappe', qty: 1 }] })
  assert.equal(res.status, 400)
  assert.equal(res.body.error.code, 'invalid_request')
})

test('empty order is rejected', async () => {
  const api = makeApi()
  const res = await post(api, { ...validBody, items: [] })
  assert.equal(res.status, 400)
  assert.ok(res.body.error.fields.items)
})

test('bad quantity is rejected', async () => {
  const api = makeApi()
  for (const qty of [0, -1, 1.5, 'two', null]) {
    // eslint-disable-next-line no-await-in-loop
    const res = await post(api, { ...validBody, items: [{ id: 'latte', qty }] })
    assert.equal(res.status, 400, `qty ${qty} should be rejected`)
  }
})

test('quantity above the per-item cap is rejected', async () => {
  const api = makeApi({ maxQtyPerItem: 5 })
  const res = await post(api, { ...validBody, items: [{ id: 'latte', qty: 6 }] })
  assert.equal(res.status, 400)
})

test('missing name and short phone return per-field errors', async () => {
  const api = makeApi()
  const res = await post(api, {
    ...validBody,
    customer: { name: '   ', phone: '0412' },
  })
  assert.equal(res.status, 400)
  assert.ok(res.body.error.fields.name)
  assert.ok(res.body.error.fields.phone)
})

test('malformed pickup time is rejected', async () => {
  const api = makeApi()
  const res = await post(api, { ...validBody, pickup: 'whenever' })
  assert.equal(res.status, 400)
  assert.ok(res.body.error.fields.pickup)
})

test('over-long notes are rejected', async () => {
  const api = makeApi({ maxNotesLength: 20 })
  const res = await post(api, { ...validBody, notes: 'x'.repeat(21) })
  assert.equal(res.status, 400)
  assert.ok(res.body.error.fields.notes)
})

test('non-object body is rejected', async () => {
  const api = makeApi()
  const res = await post(api, ['not', 'an', 'object'])
  assert.equal(res.status, 400)
})

/* ------------------------------ lookup ------------------------------- */

test('GET /api/orders/:reference returns the order', async () => {
  const api = makeApi()
  const created = await post(api, validBody)
  const ref = created.body.order.reference

  const res = await api.handle({
    method: 'GET',
    pathname: `/api/orders/${ref}`,
    headers: { origin: ORIGIN },
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.order.reference, ref)
  assert.equal(res.body.order.customer.name, 'Ada Lovelace')
})

test('GET /api/orders/:reference is case-insensitive', async () => {
  const api = makeApi()
  const created = await post(api, validBody)
  const ref = created.body.order.reference

  const res = await api.handle({
    method: 'GET',
    pathname: `/api/orders/${ref.toLowerCase()}`,
    headers: { origin: ORIGIN },
  })
  assert.equal(res.status, 200)
})

test('unknown reference returns 404', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/orders/PH-ZZZZZZ',
    headers: { origin: ORIGIN },
  })
  assert.equal(res.status, 404)
  assert.equal(res.body.error.code, 'not_found')
})

test('a malformed reference cannot escape the store', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/orders/..%2F..%2Fetc%2Fpasswd',
    headers: { origin: ORIGIN },
  })
  assert.equal(res.status, 404)
})

/* ------------------------------- admin ------------------------------- */

test('admin list requires a token', async () => {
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

test('admin list returns orders with a valid token', async () => {
  const api = makeApi()
  await post(api, validBody)
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    search: '?limit=10',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.total, 1)
  // The admin list returns full order documents (the staff board needs item
  // lines, notes and pickupAt), so the customer is nested.
  assert.equal(res.body.orders[0].customer.name, 'Ada Lovelace')
  assert.equal(res.body.orders[0].items.length, 2)
})

test('admin can update an order status', async () => {
  const api = makeApi()
  const created = await post(api, validBody)
  const ref = created.body.order.reference

  const res = await api.handle({
    method: 'PATCH',
    pathname: `/api/admin/orders/${ref}`,
    headers: { origin: ORIGIN, 'x-admin-token': 'test-token' },
    body: { status: 'ready' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.order.status, 'ready')
})

test('admin status update rejects an unknown status', async () => {
  const api = makeApi()
  const created = await post(api, validBody)
  const res = await api.handle({
    method: 'PATCH',
    pathname: `/api/admin/orders/${created.body.order.reference}`,
    headers: { origin: ORIGIN, 'x-admin-token': 'test-token' },
    body: { status: 'teleported' },
  })
  assert.equal(res.status, 400)
})

test('admin endpoints are disabled when no token is configured', async () => {
  const api = makeApi({ adminToken: '' })
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/orders',
    headers: { origin: ORIGIN },
  })
  assert.equal(res.status, 401)
  assert.match(res.body.error.message, /disabled/i)
})

/* -------------------------------- CORS ------------------------------- */

test('CORS allows the configured origin', async () => {
  const api = makeApi()
  const res = await api.handle({ method: 'GET', pathname: '/api/health', headers: { origin: ORIGIN } })
  assert.equal(res.headers['Access-Control-Allow-Origin'], ORIGIN)
})

test('CORS rejects an unknown origin', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/health',
    headers: { origin: 'https://evil.example' },
  })
  assert.equal(res.status, 403)
  assert.equal(res.body.error.code, 'cors')
})

test('preflight answers 204 with the allowed methods', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'OPTIONS',
    pathname: '/api/orders',
    headers: { origin: ORIGIN },
  })
  assert.equal(res.status, 204)
  assert.match(res.headers['Access-Control-Allow-Methods'], /POST/)
})

/* ---------------------------- rate limiting -------------------------- */

test('order rate limit kicks in after the configured maximum', async () => {
  const api = makeApi({ rateLimit: { windowMs: 60_000, maxOrders: 2, maxGeneral: 1000 } })

  const first = await post(api, validBody)
  const second = await post(api, validBody)
  const third = await post(api, validBody)

  assert.equal(first.status, 201)
  assert.equal(second.status, 201)
  assert.equal(third.status, 429)
  assert.equal(third.body.error.code, 'rate_limited')
  assert.ok(third.headers['Retry-After'])
})

test('rate limit is per client', async () => {
  const api = makeApi({ rateLimit: { windowMs: 60_000, maxOrders: 1, maxGeneral: 1000 } })
  const a = await api.handle({
    method: 'POST',
    pathname: '/api/orders',
    headers: { origin: ORIGIN },
    body: validBody,
    ip: '10.0.0.1',
  })
  const b = await api.handle({
    method: 'POST',
    pathname: '/api/orders',
    headers: { origin: ORIGIN },
    body: validBody,
    ip: '10.0.0.2',
  })
  assert.equal(a.status, 201)
  assert.equal(b.status, 201)
})

/* ------------------------------ notifier ----------------------------- */

test('notification state is not_configured with no channels', async () => {
  const api = makeApi()
  const res = await post(api, validBody)
  assert.equal(res.body.order.notification.state, 'not_configured')
  assert.deepEqual(res.body.order.notification.channels, [])
})

test('a failing webhook is reported as failed, and the order is still saved', async () => {
  const api = makeApi({ webhookUrl: 'http://127.0.0.1:9/never' })
  const res = await post(api, validBody)

  assert.equal(res.status, 201)
  assert.equal(res.body.order.notification.state, 'failed')
  assert.ok(res.body.notice)

  const lookup = await api.handle({
    method: 'GET',
    pathname: `/api/orders/${res.body.order.reference}`,
    headers: { origin: ORIGIN },
  })
  assert.equal(lookup.status, 200, 'the order survives a failed notification')
})

/* ------------------------------ helpers ------------------------------ */

test('references use an unambiguous alphabet', () => {
  for (let i = 0; i < 200; i += 1) {
    const ref = randomReference()
    assert.match(ref, /^PH-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)
    assert.ok(!/[IO01]/.test(ref.slice(3)), `${ref} contains an ambiguous character`)
  }
})

test('email HTML escapes customer input', () => {
  assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;')

  const html = orderEmailHtml({
    reference: 'PH-ABC234',
    createdAt: new Date().toISOString(),
    pickup: 'Today 9:15am',
    customer: { name: '<img src=x onerror=alert(1)>', phone: '0412 345 678' },
    notes: '"><script>bad()</script>',
    items: [{ id: 'latte', name: 'Latte', price: 5, qty: 1, lineTotal: 5 }],
    total: 5,
    itemCount: 1,
  })

  assert.ok(!html.includes('<script>bad()'))
  assert.ok(!html.includes('<img src=x'))
  assert.ok(html.includes('&lt;img src=x'))
})

test('validateOrderPayload is pure and does not mutate its input', () => {
  const config = getConfig({})
  const body = JSON.parse(JSON.stringify(validBody))
  const before = JSON.stringify(body)
  validateOrderPayload(body, config)
  assert.equal(JSON.stringify(body), before)
})

/* --------------------------- regression tests --------------------------- */

test('an out-of-range pickup time is rejected, not stored with a null pickupAt', async () => {
  const api = makeApi()

  // These all match the label pattern but are not real times. They used to be
  // accepted and then resolve to pickupAt: null, leaving the staff board with
  // an order it could not schedule.
  for (const pickup of ['Today 25:00pm', 'Today 7:99am', 'Today 0:15am', 'Today 13:15pm', 'Today 7:60am']) {
    const res = await post(api, { ...validBody, pickup })
    assert.equal(res.status, 400, `${pickup} should be rejected`)
    assert.equal(res.body.error.code, 'invalid_request')
    assert.ok(res.body.error.fields.pickup, `${pickup} should flag the pickup field`)
  }

  // The real edges of a 12-hour clock must still be accepted.
  for (const pickup of ['Today 12:00am', 'Today 12:00pm', 'Today 1:00am', 'Today 11:59pm']) {
    const res = await post(api, { ...validBody, pickup })
    assert.equal(res.status, 201, `${pickup} should be accepted`)
    assert.ok(res.body.order.pickupAt, `${pickup} should resolve to an instant`)
  }
})

test('a malformed URI returns a clean 400, never a 500', async () => {
  const api = makeApi()

  for (const pathname of ['/api/orders/%', '/api/orders/%zz']) {
    const res = await api.handle({ method: 'GET', pathname, headers: { origin: ORIGIN } })
    assert.equal(res.status, 400, `${pathname} should be a client error`)
    assert.equal(res.body.ok, false)
    assert.equal(res.body.error.code, 'invalid_request')
  }

  const patch = await api.handle({
    method: 'PATCH',
    pathname: '/api/admin/orders/%',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
    body: { status: 'ready' },
  })
  assert.equal(patch.status, 400)
  assert.equal(patch.body.error.code, 'invalid_request')
})

test('a non-numeric admin limit falls back to the default instead of an empty board', async () => {
  const api = makeApi()
  await post(api, validBody)
  await post(api, validBody)

  const headers = { origin: ORIGIN, authorization: 'Bearer test-token' }
  const list = (search) =>
    api.handle({ method: 'GET', pathname: '/api/admin/orders', search, headers })

  const bad = await list('?limit=abc')
  assert.equal(bad.status, 200)
  assert.equal(bad.body.orders.length, 2, 'a typo must not hide every order')

  const negative = await list('?limit=-5')
  assert.equal(negative.body.orders.length, 2)

  const huge = await list('?limit=99999')
  assert.equal(huge.body.orders.length, 2)

  const one = await list('?limit=1')
  assert.equal(one.body.orders.length, 1)
  assert.equal(one.body.total, 2)
})
