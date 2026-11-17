/**
 * Resolve a pickup label into an absolute instant.
 *
 * The client sends a human label ("Today 7:15am", "Tomorrow 7:15am",
 * "Friday 7:15am") because that is what the customer picked. That label is
 * relative to the moment the order was placed, so the server converts it to a
 * real UTC timestamp at creation time and stores it as `pickupAt`.
 *
 * Without this the admin board could not say "due in 12 min" — it would have
 * to re-derive the day from the label every time, and "Today" would silently
 * become wrong after midnight.
 *
 * All wall-clock arithmetic is done in Australia/Melbourne, never in the
 * server's own timezone.
 */

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

const LABEL_RE = /^(Today|Tomorrow|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)\s+(\d{1,2}):(\d{2})(am|pm)$/i

/** Melbourne wall-clock parts for a given instant. */
function melbourneParts(date) {
  const parts = new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Melbourne',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const map = {}
  for (const part of parts) map[part.type] = part.value

  const weekdayIndex = DAY_NAMES.findIndex((name) =>
    name.toLowerCase().startsWith(String(map.weekday).toLowerCase()),
  )

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
    second: Number(map.second),
    weekday: weekdayIndex === -1 ? date.getUTCDay() : weekdayIndex,
  }
}

/**
 * Offset of Melbourne from UTC, in minutes, at a given instant.
 * +600 for AEST, +660 for AEDT — derived, never hardcoded, so daylight
 * saving transitions are handled by the platform's tz database.
 */
function melbourneOffsetMinutes(date) {
  const p = melbourneParts(date)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((asUtc - date.getTime()) / 60000)
}

/** Convert a Melbourne wall-clock time to a UTC Date. */
function melbourneWallClockToUtc(year, month, day, hour, minute) {
  const naive = Date.UTC(year, month - 1, day, hour, minute, 0)
  // Two passes: the first guess can land on the wrong side of a DST change,
  // the second corrects it.
  let guess = naive - melbourneOffsetMinutes(new Date(naive)) * 60000
  guess = naive - melbourneOffsetMinutes(new Date(guess)) * 60000
  return new Date(guess)
}

/**
 * @param {string} label  e.g. "Today 7:15am"
 * @param {string|Date} createdAt  when the order was placed
 * @returns {string|null} ISO timestamp, or null if the label is unparseable
 */
export function resolvePickupAt(label, createdAt = new Date()) {
  const match = LABEL_RE.exec(String(label || '').trim())
  if (!match) return null

  const [, dayToken, hourRaw, minuteRaw, meridiem] = match
  const placed = createdAt instanceof Date ? createdAt : new Date(createdAt)
  if (Number.isNaN(placed.getTime())) return null

  // A 12-hour clock only has 1..12. Reject 0 and 13+ rather than silently
  // wrapping them into a plausible-looking but wrong time.
  const hour12 = Number(hourRaw)
  if (!Number.isInteger(hour12) || hour12 < 1 || hour12 > 12) return null

  let hour = hour12 % 12
  if (String(meridiem).toLowerCase() === 'pm') hour += 12
  const minute = Number(minuteRaw)
  if (minute > 59) return null

  const today = melbourneParts(placed)
  const token = dayToken.toLowerCase()

  let offsetDays
  if (token === 'today') {
    offsetDays = 0
  } else if (token === 'tomorrow') {
    offsetDays = 1
  } else {
    const target = DAY_NAMES.findIndex((name) => name.toLowerCase() === token)
    if (target === -1) return null
    // Next occurrence of that weekday, today included.
    offsetDays = (target - today.weekday + 7) % 7
  }

  // Walk forward in calendar days from the Melbourne date of `placed`.
  const base = new Date(Date.UTC(today.year, today.month - 1, today.day))
  base.setUTCDate(base.getUTCDate() + offsetDays)

  return melbourneWallClockToUtc(
    base.getUTCFullYear(),
    base.getUTCMonth() + 1,
    base.getUTCDate(),
    hour,
    minute,
  ).toISOString()
}

export { melbourneParts, melbourneOffsetMinutes }
