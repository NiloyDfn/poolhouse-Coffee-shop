/**
 * Daily sales summary for the staff board.
 *
 * Everything is bucketed by MELBOURNE calendar day — not the server's own
 * timezone and not UTC. A cafe's "today" is the day the counter is open, so an
 * order placed at 11pm Melbourne time must land on that day's takings even
 * though it is already tomorrow in UTC.
 *
 * Orders are bucketed by when they were PLACED (`createdAt`). Cancelled orders
 * are counted in the status breakdown but excluded from revenue, average order
 * value and items sold — a cancelled order is not a sale.
 *
 * `computeSummary` is pure: it takes the orders and a clock, and returns a
 * plain object. That keeps it cheap to test at any date, including across a
 * daylight-saving boundary.
 */

const DAY_KEY_FMT = new Intl.DateTimeFormat('en-AU', {
  timeZone: 'Australia/Melbourne',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const RANGES = [
  { id: 'today', label: 'Today', days: 1 },
  { id: 'yesterday', label: 'Yesterday', days: 1 },
  { id: '7d', label: 'Last 7 days', days: 7 },
]

export const RANGE_IDS = RANGES.map((r) => r.id)

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

/** "2026-11-08" — the Melbourne calendar day an instant falls on. */
export function melbourneDayKey(value) {
  // `new Date(null)` is the epoch, not an invalid date, so a missing createdAt
  // would otherwise be silently bucketed into 1970. Reject it explicitly.
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null

  const map = {}
  for (const part of DAY_KEY_FMT.formatToParts(date)) map[part.type] = part.value
  return `${map.year}-${map.month}-${map.day}`
}

/**
 * Shift a day key by whole calendar days.
 *
 * Pure calendar arithmetic on the key itself (via UTC), so it can never be
 * knocked off course by a daylight-saving transition the way adding 24 hours
 * to an instant can.
 */
export function shiftDayKey(key, delta) {
  const [y, m, d] = String(key).split('-').map(Number)
  if (!y || !m || !d) return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + delta)
  return dt.toISOString().slice(0, 10)
}

/** The Melbourne day keys a range covers, oldest first. */
export function rangeDayKeys(rangeId, now = new Date()) {
  const today = melbourneDayKey(now)
  if (!today) return null

  if (rangeId === 'today') return [today]
  if (rangeId === 'yesterday') return [shiftDayKey(today, -1)]

  if (rangeId === '7d') {
    const keys = []
    // The 7 days ending today, inclusive — what a cafe means by "last 7 days".
    for (let i = 6; i >= 0; i -= 1) keys.push(shiftDayKey(today, -i))
    return keys
  }

  return null
}

/** "Sat 8 Nov" for a day key. */
export function dayLabel(key) {
  const [y, m, d] = String(key).split('-').map(Number)
  if (!y || !m || !d) return String(key)
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${weekday} ${d} ${MONTHS[m - 1]}`
}

/**
 * @param {Array} orders  full order documents
 * @param {{range?: string, now?: Date}} options
 * @returns {object|null} the summary, or null for an unknown range
 */
export function computeSummary(orders, { range = 'today', now = new Date() } = {}) {
  const keys = rangeDayKeys(range, now)
  if (!keys) return null

  const wanted = new Set(keys)
  const inRange = (Array.isArray(orders) ? orders : []).filter((order) => {
    const key = melbourneDayKey(order?.createdAt)
    return key ? wanted.has(key) : false
  })

  const byStatus = { received: 0, preparing: 0, ready: 0, collected: 0, cancelled: 0 }
  const itemMap = new Map()
  const dayMap = new Map(
    keys.map((k) => [k, { day: k, label: dayLabel(k), orders: 0, revenue: 0 }]),
  )

  let revenue = 0
  let revenueOrders = 0
  let itemsSold = 0

  for (const order of inRange) {
    const status = byStatus[order.status] === undefined ? 'received' : order.status
    byStatus[status] += 1

    const day = dayMap.get(melbourneDayKey(order.createdAt))
    if (day) day.orders += 1

    // A cancelled order is not a sale: it stays in the status breakdown but
    // contributes nothing to revenue, AOV or items sold.
    if (order.status === 'cancelled') continue

    const total = Number(order.total) || 0
    revenue += total
    revenueOrders += 1
    itemsSold += Number(order.itemCount) || 0
    if (day) day.revenue += total

    for (const line of order.items || []) {
      const id = String(line.id)
      const entry = itemMap.get(id) || { id, name: line.name, qty: 0, revenue: 0 }
      entry.qty += Number(line.qty) || 0
      entry.revenue += Number(line.lineTotal) || 0
      itemMap.set(id, entry)
    }
  }

  const topItems = [...itemMap.values()]
    .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue || String(a.name).localeCompare(String(b.name)))
    .map((item) => ({ ...item, revenue: round2(item.revenue) }))

  return {
    range: {
      id: range,
      label: RANGES.find((r) => r.id === range)?.label || range,
      days: keys.length,
      from: keys[0],
      to: keys[keys.length - 1],
    },
    orders: inRange.length,
    revenueOrders,
    cancelled: byStatus.cancelled,
    revenue: round2(revenue),
    avgOrderValue: revenueOrders ? round2(revenue / revenueOrders) : 0,
    itemsSold,
    byStatus,
    topItems,
    byDay: keys.map((k) => {
      const day = dayMap.get(k)
      return { ...day, revenue: round2(day.revenue) }
    }),
  }
}
