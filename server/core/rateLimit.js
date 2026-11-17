/**
 * Fixed-window rate limiter, in memory.
 *
 * Good enough for a single cafe: it stops a scripted flood and a customer
 * double-tapping submit, without adding a Redis dependency. Behind multiple
 * instances each instance keeps its own window, which is acceptable here.
 */
export function createRateLimiter({ windowMs, max }) {
  const hits = new Map()

  function sweep(now) {
    if (hits.size < 5000) return
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key)
    }
  }

  return function limit(key) {
    const now = Date.now()
    sweep(now)

    let entry = hits.get(key)
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs }
      hits.set(key, entry)
    }

    entry.count += 1

    const remaining = Math.max(0, max - entry.count)
    return {
      allowed: entry.count <= max,
      remaining,
      limit: max,
      retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      resetAt: entry.resetAt,
    }
  }
}

/** Best-effort client identity: proxy headers first, then the socket. */
export function clientKey(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim()
  }
  return req.socket?.remoteAddress || req.ip || 'unknown'
}
