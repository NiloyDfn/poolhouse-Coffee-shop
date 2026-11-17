/**
 * Pickup timing helpers for the staff board.
 *
 * Everything is expressed in Melbourne time so a tablet behind the counter
 * reads the same clock as the kitchen, whatever the device's own timezone is.
 */

const TIME_FMT = new Intl.DateTimeFormat('en-AU', {
  timeZone: 'Australia/Melbourne',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

const DAY_FMT = new Intl.DateTimeFormat('en-AU', {
  timeZone: 'Australia/Melbourne',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

/** "7:15 am" in Melbourne. */
export function fmtMelbourneTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return TIME_FMT.format(date).replace(/\s/g, ' ').toLowerCase()
}

/** "Thu 5 Nov" in Melbourne. */
export function fmtMelbourneDay(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return DAY_FMT.format(date)
}

function fmtDuration(mins) {
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

/**
 * How long until pickup, or how late it is.
 *
 * @returns {{state:'overdue'|'due'|'soon'|'upcoming'|'unknown', label:string, mins:number|null}}
 */
export function dueInfo(pickupAt, now = Date.now()) {
  if (!pickupAt) return { state: 'unknown', label: 'No pickup time', mins: null }

  const target = new Date(pickupAt).getTime()
  if (Number.isNaN(target)) return { state: 'unknown', label: 'No pickup time', mins: null }

  const mins = Math.round((target - now) / 60000)

  if (mins < 0) {
    return { state: 'overdue', label: `Overdue ${fmtDuration(Math.abs(mins))}`, mins }
  }
  if (mins <= 5) {
    return { state: 'due', label: mins <= 0 ? 'Due now' : `Due in ${mins} min`, mins }
  }
  if (mins <= 20) {
    return { state: 'soon', label: `Due in ${mins} min`, mins }
  }
  return { state: 'upcoming', label: `Due in ${fmtDuration(mins)}`, mins }
}

/** Statuses that no longer need action. */
export const CLOSED_STATUSES = ['collected', 'cancelled']

export const STATUS_META = {
  received: { label: 'New', tone: 'new' },
  preparing: { label: 'Preparing', tone: 'preparing' },
  ready: { label: 'Ready', tone: 'ready' },
  collected: { label: 'Collected', tone: 'done' },
  cancelled: { label: 'Cancelled', tone: 'cancelled' },
}

export const STATUS_ORDER = ['received', 'preparing', 'ready', 'collected', 'cancelled']
