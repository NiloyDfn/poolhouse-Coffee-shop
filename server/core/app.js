/**
 * Framework-agnostic API core.
 *
 * `createApi(config)` returns a single `handle()` function that takes a plain
 * request description and returns a plain response description. Express and
 * the serverless handler are both thin adapters over this, so the behaviour
 * (validation, rate limiting, CORS, persistence, notification) is identical
 * wherever it runs.
 */
import crypto from 'node:crypto'
import { getConfig, notificationChannels } from './config.js'
import { ApiError, badRequest, notFound, serverError, unauthorized } from './errors.js'
import { validateOrderPayload } from './validate.js'
import { createStore } from './store.js'
import { uniqueReference } from './reference.js'
import { createRateLimiter, clientKey } from './rateLimit.js'
import { notifyCafe } from './notifier.js'
import { publicMenu, CATEGORIES } from './menu.js'
import { resolvePickupAt } from './pickup.js'
import { computeSummary, RANGE_IDS } from './summary.js'
import { SITE } from '../../src/data/site.js'

const MAX_BODY_BYTES = 32 * 1024

/**
 * Decode a URL path segment, returning null instead of throwing on a
 * malformed escape (e.g. "/api/orders/%"). A bad URI is a client error, not a
 * server fault, so it must never surface as a 500.
 */
function safeDecode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

/**
 * Parse an integer query parameter. A missing, non-numeric or below-minimum
 * value falls back to `fallback`; anything above `max` is clamped down.
 */
function clampInt(raw, fallback, min, max) {
  if (raw === null || raw === undefined || String(raw).trim() === '') return fallback
  const n = Number(raw)
  if (!Number.isFinite(n) || n < min) return fallback
  return Math.min(max, Math.trunc(n))
}

function json(status, body, extraHeaders = {}) {
  return {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders },
    body,
  }
}

/** Public shape of an order — never leaks internal fields. */
function publicOrder(order) {
  return {
    reference: order.reference,
    status: order.status,
    createdAt: order.createdAt,
    pickup: order.pickup,
    pickupAt: order.pickupAt || null,
    updatedAt: order.updatedAt || null,
    customer: { name: order.customer.name, phone: order.customer.phone },
    notes: order.notes,
    items: order.items,
    total: order.total,
    itemCount: order.itemCount,
    currency: 'AUD',
    notification: {
      state: order.notification?.state || 'unknown',
      channels: order.notification?.channels || [],
    },
  }
}

export function createApi(overrides = {}) {
  const config = { ...getConfig(), ...overrides }
  const store = createStore(config)
  const orderLimiter = createRateLimiter({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.maxOrders,
  })
  const generalLimiter = createRateLimiter({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.maxGeneral,
  })

  const ready = store.init()

  /* ------------------------------ CORS ------------------------------ */

  function corsHeaders(origin, host) {
    const allowed = config.allowedOrigins
    // A page calling the API on its own host (e.g. the site and /api both on
    // Vercel) is same-origin, so it never needs a SITE_ORIGIN entry.
    let sameOrigin = false
    try {
      sameOrigin = Boolean(origin && host && new URL(origin).host === host)
    } catch {
      sameOrigin = false
    }
    const isAllowed = origin ? sameOrigin || allowed.includes(origin) : config.allowNoOrigin

    if (!isAllowed) return null

    return {
      'Access-Control-Allow-Origin': origin || '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Admin-Token',
      'Access-Control-Max-Age': '600',
      Vary: 'Origin',
    }
  }

  /* --------------------------- Admin auth --------------------------- */

  function requireAdmin(headers) {
    if (!config.adminToken) {
      throw unauthorized(
        'Admin access is disabled — set ADMIN_TOKEN in the server environment to enable it.',
      )
    }
    const bearer = String(headers.authorization || '').replace(/^Bearer\s+/i, '')
    const header = String(headers['x-admin-token'] || '')
    const provided = bearer || header

    // Constant-time compare to avoid leaking the token by timing.
    const a = Buffer.from(provided)
    const b = Buffer.from(config.adminToken)
    const ok = a.length === b.length && crypto.timingSafeEqual(a, b)
    if (!ok) throw unauthorized('Invalid admin token.')
  }

  /* ----------------------------- Routes ----------------------------- */

  async function route({ method, pathname, search = '', headers, body, ip }) {
    const origin = headers.origin
    const cors = corsHeaders(origin, headers.host)

    if (method === 'OPTIONS') {
      if (!cors) return json(403, { ok: false, error: { code: 'cors', message: 'Origin not allowed.' } })
      return { status: 204, headers: cors, body: null }
    }

    if (!cors) {
      return json(403, {
        ok: false,
        error: { code: 'cors', message: 'This origin is not allowed to call the API.' },
      })
    }

    const key = ip || 'unknown'

    /* ---- GET /api/health ---- */
    if (pathname === '/api/health' && method === 'GET') {
      const channels = notificationChannels(config)
      return json(
        200,
        {
          ok: true,
          status: 'healthy',
          version: config.version,
          time: new Date().toISOString(),
          store: config.storeDriver,
          notifications: {
            email: channels.email,
            webhook: channels.webhook,
            // Explicit, so a deployer can see at a glance whether orders
            // will actually reach the cafe.
            configured: channels.email || channels.webhook,
          },
          adminEnabled: Boolean(config.adminToken),
        },
        cors,
      )
    }

    /* ---- GET /api/menu ---- */
    if (pathname === '/api/menu' && method === 'GET') {
      return json(200, { ok: true, categories: CATEGORIES, items: publicMenu() }, cors)
    }

    /* ---- POST /api/orders ---- */
    if (pathname === '/api/orders' && method === 'POST') {
      const limit = orderLimiter(key)
      if (!limit.allowed) {
        return json(
          429,
          {
            ok: false,
            error: {
              code: 'rate_limited',
              message: 'Too many orders from this connection — please wait a few minutes and try again.',
            },
          },
          { ...cors, 'Retry-After': String(limit.retryAfter) },
        )
      }

      const parsed = validateOrderPayload(body, config)
      const reference = await uniqueReference(store)
      const createdAt = new Date().toISOString()

      const order = {
        reference,
        status: 'received',
        createdAt,
        pickup: parsed.pickup,
        // Absolute instant, resolved from the relative label at creation time
        // so the staff board can compute "due in X min" without guessing.
        pickupAt: resolvePickupAt(parsed.pickup, createdAt),
        customer: parsed.customer,
        notes: parsed.notes,
        items: parsed.items,
        total: parsed.total,
        itemCount: parsed.itemCount,
        currency: 'AUD',
        source: 'web',
        notification: { state: 'pending', channels: [], attempts: [] },
      }

      // Persist BEFORE notifying: an order must never be lost because the
      // mail provider was down.
      await store.save(order)

      const result = await notifyCafe(config, order)
      order.notification = {
        state: result.state,
        channels: result.channels,
        attempts: result.attempts,
        message: result.message,
        at: new Date().toISOString(),
      }
      await store.save(order)

      return json(
        201,
        {
          ok: true,
          order: publicOrder(order),
          // The client shows this verbatim when the cafe could not be reached.
          notice: result.state === 'sent' ? null : result.message,
        },
        cors,
      )
    }

    /* ---- GET /api/orders/:reference ---- */
    const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/)
    if (orderMatch && method === 'GET') {
      const limit = generalLimiter(key)
      if (!limit.allowed) {
        return json(
          429,
          { ok: false, error: { code: 'rate_limited', message: 'Too many requests — please slow down.' } },
          { ...cors, 'Retry-After': String(limit.retryAfter) },
        )
      }

      const decoded = safeDecode(orderMatch[1])
      if (decoded === null) throw badRequest('That order reference is not valid.')
      const order = await store.get(decoded.toUpperCase())
      if (!order) throw notFound('No order found with that reference.')

      return json(200, { ok: true, order: publicOrder(order) }, cors)
    }

    /* ---- GET /api/admin/orders ---- */
    if (pathname === '/api/admin/orders' && method === 'GET') {
      requireAdmin(headers)
      const params = new URLSearchParams(search)
      // A non-numeric limit used to become NaN, and `slice(0, NaN)` returns an
      // empty array \u2014 so a typo in the query string silently showed staff an
      // empty board instead of an error. Fall back to the default instead.
      const limit = clampInt(params.get('limit'), 50, 1, 200)
      const offset = clampInt(params.get('offset'), 0, 0, Number.MAX_SAFE_INTEGER)
      // Full documents: the staff board needs item lines, notes and pickupAt,
      // none of which live in the lightweight index.
      const result = await store.listDetailed({ limit, offset })
      return json(
        200,
        {
          ok: true,
          ...result,
          orders: result.orders.map((order) => ({
            ...publicOrder(order),
            notification: {
              state: order.notification?.state || 'unknown',
              channels: order.notification?.channels || [],
              message: order.notification?.message || null,
            },
          })),
        },
        cors,
      )
    }

    /* ---- GET /api/admin/summary ---- */
    if (pathname === '/api/admin/summary' && method === 'GET') {
      requireAdmin(headers)
      const params = new URLSearchParams(search)
      const range = String(params.get('range') || 'today').toLowerCase()
      if (!RANGE_IDS.includes(range)) {
        throw badRequest(`range must be one of: ${RANGE_IDS.join(', ')}.`, {
          range: 'Unknown range.',
        })
      }
      // Computed server-side from the stored orders, so the board never has to
      // hold every order in the browser to show a total.
      const orders = await store.listAll()
      return json(200, { ok: true, summary: computeSummary(orders, { range }) }, cors)
    }

    /* ---- PATCH /api/admin/orders/:reference ---- */
    const adminMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)$/)
    if (adminMatch && method === 'PATCH') {
      requireAdmin(headers)
      const decoded = safeDecode(adminMatch[1])
      if (decoded === null) throw badRequest('That order reference is not valid.')
      const reference = decoded.toUpperCase()
      const status = String(body?.status || '')
      const allowed = ['received', 'preparing', 'ready', 'collected', 'cancelled']
      if (!allowed.includes(status)) {
        throw badRequest(`status must be one of: ${allowed.join(', ')}.`, {
          status: 'Invalid status.',
        })
      }
      const updated = await store.updateStatus(reference, status)
      if (!updated) throw notFound('No order found with that reference.')
      return json(200, { ok: true, order: publicOrder(updated) }, cors)
    }

    /* ---- GET /api/site ---- */
    if (pathname === '/api/site' && method === 'GET') {
      return json(
        200,
        {
          ok: true,
          site: {
            name: SITE.name,
            phone: SITE.phone,
            address: SITE.address,
            links: SITE.links,
          },
        },
        cors,
      )
    }

    throw notFound(`No route for ${method} ${pathname}.`)
  }

  /* ----------------------------- Handler ---------------------------- */

  async function handle(request) {
    const started = Date.now()
    const { method = 'GET', pathname = '/', search = '', headers = {}, body = null, ip } = request

    try {
      await ready
      const response = await route({ method, pathname, search, headers, body, ip })
      response.headers = { ...response.headers, 'X-Response-Time': `${Date.now() - started}ms` }
      return response
    } catch (error) {
      if (error instanceof ApiError) {
        const cors = corsHeaders(headers.origin, headers.host) || {}
        return json(error.status, error.toJSON(), cors)
      }
      // Never leak a stack trace to the client.
      console.error('[api] unhandled error:', error)
      const cors = corsHeaders(headers.origin, headers.host) || {}
      return json(500, serverError().toJSON(), cors)
    }
  }

  return { handle, config, store, MAX_BODY_BYTES }
}

export { MAX_BODY_BYTES }
