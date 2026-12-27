import { CLOSURE, HOURS } from '../data/site.js'

const DAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/**
 * Current wall-clock time in Melbourne, regardless of the visitor's timezone.
 * Falls back to the local clock if Intl timezone data is unavailable.
 */
export function melbourneNow(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-AU', {
      timeZone: 'Australia/Melbourne',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date)

    const map = {}
    for (const part of parts) map[part.type] = part.value

    return {
      day: DAY_INDEX[map.weekday],
      hour: parseInt(map.hour, 10) % 24,
      minute: parseInt(map.minute, 10),
    }
  } catch {
    return { day: date.getDay(), hour: date.getHours(), minute: date.getMinutes() }
  }
}

/** The date in Melbourne as YYYY-MM-DD. */
export function melbourneDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Melbourne' }).format(date)
}

/** "On holiday, back Monday 4 January", or null when trading as normal. */
export function closureLabel(date = new Date(), closure = CLOSURE) {
  const today = melbourneDate(date)
  if (!closure || today < closure.from || today >= closure.reopens) return null
  const back = new Intl.DateTimeFormat('en-AU', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${closure.reopens}T00:00:00Z`))
  return `On holiday, back ${back.replace(',', '')}`
}

/** 435 -> "7:15am" */
export function fmtTime(mins) {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  const ampm = h >= 12 ? 'pm' : 'am'
  let hh = h % 12
  if (hh === 0) hh = 12
  return `${hh}:${m < 10 ? '0' + m : m}${ampm}`
}

/**
 * Live open/closed state plus the human label shown in the status pill.
 */
export function getOpenStatus(now = melbourneNow(), closed = closureLabel()) {
  if (closed) return { isOpen: false, label: closed }

  const today = HOURS[now.day]
  const mins = now.hour * 60 + now.minute

  if (!today) {
    return { isOpen: false, label: 'Closed today · back Monday at 7am' }
  }

  const [openH, closeH] = today
  const openM = openH * 60
  const closeM = closeH * 60
  const closeLabel = closeH === 15 ? '3pm' : '2pm'

  if (mins >= openM && mins < closeM) {
    return { isOpen: true, label: `Open now · until ${closeLabel}` }
  }
  if (mins < openM) {
    return { isOpen: false, label: 'Opens today at 7am' }
  }

  // Past closing — is tomorrow a trading day?
  const nextDay = (now.day + 1) % 7
  return HOURS[nextDay]
    ? { isOpen: false, label: 'Closed now · back tomorrow at 7am' }
    : { isOpen: false, label: 'Closed now · back Monday at 7am' }
}

/**
 * Pickup slots generated from real trading hours in Melbourne time.
 * Starts 25 minutes out, rounds to the next quarter hour, skips closed days,
 * and rolls forward to the next open day. Capped at 12 slots.
 */
export function buildPickupSlots(now = melbourneNow(), max = 12) {
  const slots = []

  for (let offset = 0; offset < 8 && slots.length < max; offset += 1) {
    const day = (now.day + offset) % 7
    const hours = HOURS[day]
    if (!hours) continue

    const startMin = hours[0] * 60
    const endMin = hours[1] * 60 - 15
    const earliest = offset === 0 ? Math.max(startMin, now.hour * 60 + now.minute + 25) : startMin
    const from = Math.ceil(earliest / 15) * 15

    for (let m = from; m <= endMin && slots.length < max; m += 15) {
      const dayLabel = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : DAY_NAMES[day]
      slots.push({
        label: `${dayLabel} · ${fmtTime(m)}`,
        value: `${dayLabel} ${fmtTime(m)}`,
      })
    }
  }

  return slots
}
