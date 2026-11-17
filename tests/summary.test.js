/**
 * Daily sales summary tests.
 *
 * The summary is bucketed by MELBOURNE calendar day, so these tests pin the
 * day-key maths (including a daylight-saving boundary) and the revenue rules
 * (cancelled orders are counted but never earn) independently of the server's
 * own timezone.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  computeSummary,
  dayLabel,
  melbourneDayKey,
  rangeDayKeys,
  shiftDayKey,
} from '../server/core/summary.js'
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

/** A stored order document with a chosen creation instant. */
function order({ reference, createdAt, status = 'received', items, total, itemCount }) {
  return {
    reference,
    status,
    createdAt,
    pickup: 'Today 9:15am',
    pickupAt: createdAt,
    customer: { name: 'Ada Lovelace', phone: '0412 345 678' },
    notes: '',
    items,
    total,
    itemCount,
    currency: 'AUD',
    source: 'web',
    notification: { state: 'not_configured', channels: [] },
  }
}

const line = (id, name, price, qty) => ({
  id,
  name,
  price,
  qty,
  lineTotal: Math.round(price * qty * 100) / 100,
})

/* ------------------------------ day keys ------------------------------ */

test('melbourneDayKey uses the Melbourne calendar day, not UTC', () => {
  // 2026-11-07T23:30:00Z is already 10:30am on the 8th in Melbourne (AEDT +11).
  assert.equal(melbourneDayKey('2026-11-07T23:30:00.000Z'), '2026-11-08')
  // 2026-11-08T12:00:00Z is 11pm on the 8th in Melbourne.
  assert.equal(melbourneDayKey('2026-11-08T12:00:00.000Z'), '2026-11-08')
  // 2026-11-08T13:30:00Z is 12:30am on the 9th in Melbourne.
  assert.equal(melbourneDayKey('2026-11-08T13:30:00.000Z'), '2026-11-09')
})

test('melbourneDayKey returns null for an unparseable date', () => {
  assert.equal(melbourneDayKey('not-a-date'), null)
  assert.equal(melbourneDayKey(null), null)
})

test('shiftDayKey walks calendar days across a month boundary', () => {
  assert.equal(shiftDayKey('2026-11-01', -1), '2026-10-31')
  assert.equal(shiftDayKey('2026-11-30', 1), '2026-12-01')
  assert.equal(shiftDayKey('2026-11-08', -6), '2026-11-02')
})

test('shiftDayKey is unaffected by the daylight-saving transition', () => {
  // Melbourne goes to AEDT on 2026-10-04. Adding 24h to an instant would skip
  // or repeat an hour; calendar arithmetic on the key cannot.
  assert.equal(shiftDayKey('2026-10-05', -1), '2026-10-04')
  assert.equal(shiftDayKey('2026-10-04', -1), '2026-10-03')
})

test('rangeDayKeys covers today, yesterday and the 7 days ending today', () => {
  const now = new Date('2026-11-08T02:00:00.000Z') // 1pm on the 8th in Melbourne
  assert.deepEqual(rangeDayKeys('today', now), ['2026-11-08'])
  assert.deepEqual(rangeDayKeys('yesterday', now), ['2026-11-07'])
  assert.deepEqual(rangeDayKeys('7d', now), [
    '2026-11-02',
    '2026-11-03',
    '2026-11-04',
    '2026-11-05',
    '2026-11-06',
    '2026-11-07',
    '2026-11-08',
  ])
  assert.equal(rangeDayKeys('nonsense', now), null)
})

test('dayLabel renders a readable Melbourne day', () => {
  assert.equal(dayLabel('2026-11-08'), 'Sun 8 Nov')
  assert.equal(dayLabel('2026-11-02'), 'Mon 2 Nov')
})

/* ---------------------------- computeSummary --------------------------- */

const NOW = new Date('2026-11-08T02:00:00.000Z') // 1pm Sun 8 Nov Melbourne

const SAMPLE = [
  // Today: two live orders.
  order({
    reference: 'PH-AAAAAA',
    createdAt: '2026-11-08T00:00:00.000Z', // 11am Melbourne
    status: 'collected',
    items: [line('flatwhite', 'Flat White', 5, 2), line('croissant', 'Butter Croissant', 5.5, 1)],
    total: 15.5,
    itemCount: 3,
  }),
  order({
    reference: 'PH-BBBBBB',
    createdAt: '2026-11-08T01:00:00.000Z',
    status: 'ready',
    items: [line('latte', 'Latte', 5, 4)],
    total: 20,
    itemCount: 4,
  }),
  // Today: cancelled — counted, but earns nothing.
  order({
    reference: 'PH-CCCCCC',
    createdAt: '2026-11-08T01:30:00.000Z',
    status: 'cancelled',
    items: [line('reuben', 'Reuben Toastie', 12, 1)],
    total: 12,
    itemCount: 1,
  }),
  // Yesterday.
  order({
    reference: 'PH-DDDDDD',
    createdAt: '2026-11-07T00:00:00.000Z',
    status: 'collected',
    items: [line('flatwhite', 'Flat White', 5, 1)],
    total: 5,
    itemCount: 1,
  }),
  // Six days ago — inside the 7-day window.
  order({
    reference: 'PH-EEEEEE',
    createdAt: '2026-11-02T00:00:00.000Z',
    status: 'collected',
    items: [line('mocha', 'Mocha', 5.5, 2)],
    total: 11,
    itemCount: 2,
  }),
  // Eight days ago — outside every range.
  order({
    reference: 'PH-FFFFFF',
    createdAt: '2026-10-31T00:00:00.000Z',
    status: 'collected',
    items: [line('latte', 'Latte', 5, 9)],
    total: 45,
    itemCount: 9,
  }),
]

test('today: revenue excludes cancelled orders but counts them in the breakdown', () => {
  const s = computeSummary(SAMPLE, { range: 'today', now: NOW })
  assert.equal(s.orders, 3)
  assert.equal(s.revenueOrders, 2)
  assert.equal(s.cancelled, 1)
  assert.equal(s.revenue, 35.5) // 15.50 + 20.00, never the cancelled 12.00
  assert.equal(s.avgOrderValue, 17.75) // 35.50 / 2, not / 3
  assert.equal(s.itemsSold, 7) // 3 + 4, not the cancelled item
  assert.deepEqual(s.byStatus, {
    received: 0,
    preparing: 0,
    ready: 1,
    collected: 1,
    cancelled: 1,
  })
})

test('today: top items are sorted by quantity and exclude cancelled lines', () => {
  const s = computeSummary(SAMPLE, { range: 'today', now: NOW })
  assert.equal(s.topItems[0].id, 'latte')
  assert.equal(s.topItems[0].qty, 4)
  assert.equal(s.topItems[0].revenue, 20)
  assert.equal(s.topItems[1].id, 'flatwhite')
  assert.equal(s.topItems[1].qty, 2)
  assert.equal(s.topItems[1].revenue, 10)
  assert.equal(s.topItems[2].id, 'croissant')
  assert.equal(s.topItems[2].qty, 1)
  // The cancelled Reuben must not appear at all.
  assert.ok(!s.topItems.some((i) => i.id === 'reuben'))
})

test('yesterday: only the previous Melbourne day', () => {
  const s = computeSummary(SAMPLE, { range: 'yesterday', now: NOW })
  assert.equal(s.orders, 1)
  assert.equal(s.revenue, 5)
  assert.equal(s.avgOrderValue, 5)
  assert.equal(s.range.from, '2026-11-07')
  assert.equal(s.range.to, '2026-11-07')
})

test('7d: the seven days ending today, with a per-day breakdown', () => {
  const s = computeSummary(SAMPLE, { range: '7d', now: NOW })
  assert.equal(s.orders, 5) // everything except the 31 Oct order
  assert.equal(s.revenue, 51.5) // 35.50 + 5 + 11
  assert.equal(s.range.days, 7)
  assert.equal(s.range.from, '2026-11-02')
  assert.equal(s.range.to, '2026-11-08')
  assert.equal(s.byDay.length, 7)
  assert.equal(s.byDay[0].day, '2026-11-02')
  assert.equal(s.byDay[0].revenue, 11)
  assert.equal(s.byDay[6].day, '2026-11-08')
  assert.equal(s.byDay[6].revenue, 35.5)
  // Days with no orders are present and zeroed, not missing.
  assert.equal(s.byDay[1].revenue, 0)
  assert.equal(s.byDay[1].orders, 0)
})

test('an empty day returns zeros rather than nulls', () => {
  const s = computeSummary([], { range: 'today', now: NOW })
  assert.equal(s.orders, 0)
  assert.equal(s.revenue, 0)
  assert.equal(s.avgOrderValue, 0)
  assert.equal(s.itemsSold, 0)
  assert.deepEqual(s.topItems, [])
  assert.equal(s.byDay.length, 1)
})

test('an unknown range returns null', () => {
  assert.equal(computeSummary(SAMPLE, { range: 'all-time', now: NOW }), null)
})

test('an order with an unparseable createdAt is ignored, not crashed on', () => {
  const s = computeSummary(
    [order({ reference: 'PH-ZZZZZZ', createdAt: 'nope', items: [], total: 0, itemCount: 0 })],
    { range: 'today', now: NOW },
  )
  assert.equal(s.orders, 0)
})

/* ------------------------------- endpoint ------------------------------ */

async function seed(api, orders) {
  for (const o of orders) {
    // eslint-disable-next-line no-await-in-loop
    await api.store.save(o)
  }
}

test('GET /api/admin/summary requires a token', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/summary',
    search: '?range=today',
    headers: { origin: ORIGIN },
  })
  assert.equal(res.status, 401)
})

test('GET /api/admin/summary rejects a wrong token', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/summary',
    search: '?range=today',
    headers: { origin: ORIGIN, authorization: 'Bearer nope' },
  })
  assert.equal(res.status, 401)
})

test('GET /api/admin/summary rejects an unknown range', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/summary',
    search: '?range=forever',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
  })
  assert.equal(res.status, 400)
  assert.equal(res.body.error.code, 'invalid_request')
  assert.ok(res.body.error.fields.range)
})

test('GET /api/admin/summary defaults to today and computes from stored orders', async () => {
  const api = makeApi()
  const today = melbourneDayKey(new Date())
  await seed(api, [
    order({
      reference: 'PH-AAAAAA',
      createdAt: new Date().toISOString(),
      status: 'collected',
      items: [line('flatwhite', 'Flat White', 5, 2)],
      total: 10,
      itemCount: 2,
    }),
    order({
      reference: 'PH-BBBBBB',
      createdAt: new Date().toISOString(),
      status: 'cancelled',
      items: [line('latte', 'Latte', 5, 1)],
      total: 5,
      itemCount: 1,
    }),
  ])

  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/summary',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
  })

  assert.equal(res.status, 200)
  assert.equal(res.body.ok, true)
  assert.equal(res.body.summary.range.id, 'today')
  assert.equal(res.body.summary.range.to, today)
  assert.equal(res.body.summary.orders, 2)
  assert.equal(res.body.summary.revenue, 10)
  assert.equal(res.body.summary.cancelled, 1)
  assert.equal(res.body.summary.avgOrderValue, 10)
  assert.equal(res.body.summary.topItems[0].id, 'flatwhite')
})

test('GET /api/admin/summary accepts the X-Admin-Token header too', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/summary',
    search: '?range=7d',
    headers: { origin: ORIGIN, 'x-admin-token': 'test-token' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.summary.range.id, '7d')
  assert.equal(res.body.summary.byDay.length, 7)
})

test('GET /api/admin/summary is empty (not an error) before any orders exist', async () => {
  const api = makeApi()
  const res = await api.handle({
    method: 'GET',
    pathname: '/api/admin/summary',
    search: '?range=today',
    headers: { origin: ORIGIN, authorization: 'Bearer test-token' },
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.summary.orders, 0)
  assert.equal(res.body.summary.revenue, 0)
  assert.deepEqual(res.body.summary.topItems, [])
})
