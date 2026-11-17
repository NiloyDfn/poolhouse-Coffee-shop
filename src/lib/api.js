/**
 * Thin client for the Poolhouse API.
 *
 * - Base URL comes from VITE_API_BASE_URL at build time; empty means
 *   same-origin (Vite proxies /api in development, and a reverse proxy or
 *   serverless function handles it in production).
 * - Every call has a timeout and maps failures to a friendly message plus a
 *   machine code, so the UI can offer a retry.
 * - No secrets live here: the browser only ever sees public endpoints.
 */

const BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TIMEOUT_MS = 15000

export class ApiClientError extends Error {
  constructor(message, { code = 'network_error', status = 0, fields = null, retryable = true } = {}) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.status = status
    this.fields = fields
    this.retryable = retryable
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true })

  let response
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (error) {
    clearTimeout(timer)
    if (error.name === 'AbortError') {
      throw new ApiClientError('That took too long. Check your connection and try again.', {
        code: 'timeout',
      })
    }
    throw new ApiClientError(
      'We could not reach the cafe’s ordering service. Check your connection and try again.',
      { code: 'network_error' },
    )
  } finally {
    clearTimeout(timer)
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  // A response that is not our JSON envelope means we did not reach the API at
  // all — a static host answering 404/405 with an HTML error page, a proxy
  // error, or a captive portal. That is a service problem, not a bad order, so
  // it must be reported as unavailable and offered a retry. Treating it as a
  // client error (the old behaviour) blamed the customer's order and hid the
  // retry button, leaving them stuck with no way forward.
  const reachedApi = payload !== null && typeof payload === 'object' && 'ok' in payload

  if (!reachedApi) {
    throw new ApiClientError(
      'The ordering service is unavailable right now. Please try again in a moment, or call the cafe on +61 3 9639 6809.',
      {
        code: 'service_unavailable',
        status: response.status,
        retryable: true,
      },
    )
  }

  if (!response.ok || !payload.ok) {
    const err = payload.error || {}
    const retryable = response.status >= 500 || response.status === 429
    const fallback =
      response.status >= 500
        ? 'The ordering service is unavailable right now. Please try again in a moment, or call the cafe.'
        : 'Something went wrong placing your order. Please try again.'
    throw new ApiClientError(err.message || fallback, {
        code: err.code || `http_${response.status}`,
        status: response.status,
        fields: err.fields || null,
        retryable,
      },
    )
  }

  return payload
}

/** POST /api/orders — the server re-prices everything and issues the reference. */
export function submitOrder({ items, customer, pickup, notes }, options = {}) {
  return request('/api/orders', {
    method: 'POST',
    body: { items, customer, pickup, notes },
    ...options,
  })
}

/** GET /api/orders/:reference */
export function fetchOrder(reference, options = {}) {
  return request(`/api/orders/${encodeURIComponent(reference)}`, options)
}

/** GET /api/health — used to show a clear "ordering unavailable" state. */
export function fetchHealth(options = {}) {
  return request('/api/health', options)
}

/** GET /api/menu — the server's authoritative menu (prices included). */
export function fetchMenu(options = {}) {
  return request('/api/menu', options)
}
