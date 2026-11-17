/**
 * Admin client for the Poolhouse API.
 *
 * The token is entered by staff and kept in sessionStorage only — it is never
 * baked into the bundle, never in localStorage, and never in a URL. Closing
 * the tab ends the session.
 */

const BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TOKEN_KEY = 'poolhouse.admin.token'
const TIMEOUT_MS = 15000

export class AdminError extends Error {
  constructor(message, { status = 0, code = 'network_error' } = {}) {
    super(message)
    this.name = 'AdminError'
    this.status = status
    this.code = code
  }
}

export function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* private mode — the session simply will not persist */
  }
}

export function clearToken() {
  setToken('')
}

async function adminRequest(path, { method = 'GET', body, token, signal } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true })

  let response
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : null),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new AdminError('The request timed out. Check the connection and try again.', {
        code: 'timeout',
      })
    }
    throw new AdminError('Could not reach the ordering service. Is the API running?', {
      code: 'network_error',
    })
  } finally {
    clearTimeout(timer)
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (response.status === 401) {
    throw new AdminError(
      payload?.error?.message || 'That admin token was rejected.',
      { status: 401, code: 'unauthorized' },
    )
  }

  // Not our JSON envelope: the request never reached the API (a static host
  // answering 404/405 with an HTML page, or a proxy error). Say that plainly
  // instead of surfacing a bare status code staff cannot act on.
  const reachedApi = payload !== null && typeof payload === 'object' && 'ok' in payload
  if (!reachedApi) {
    throw new AdminError(
      'Could not reach the ordering service. The API is not responding at this address — check that it is deployed and VITE_API_BASE_URL points at it.',
      { status: response.status, code: 'service_unavailable' },
    )
  }

  if (!response.ok || !payload.ok) {
    throw new AdminError(
      payload.error?.message || `The server returned ${response.status}.`,
      { status: response.status, code: payload.error?.code || `http_${response.status}` },
    )
  }

  return payload
}

/** GET /api/admin/orders — newest first, with full item lines and notes. */
export function listOrders({ token, signal } = {}) {
  return adminRequest('/api/admin/orders?limit=200', { token, signal })
}

/** PATCH /api/admin/orders/:reference */
export function updateOrderStatus({ token, reference, status, signal } = {}) {
  return adminRequest(`/api/admin/orders/${encodeURIComponent(reference)}`, {
    method: 'PATCH',
    body: { status },
    token,
    signal,
  })
}

/**
 * GET /api/admin/summary?range=today|yesterday|7d
 *
 * Computed server-side from the stored orders, so every device shows the same
 * figures and the board never has to hold every order to total them.
 */
export function getSummary({ token, range = 'today', signal } = {}) {
  return adminRequest(`/api/admin/summary?range=${encodeURIComponent(range)}`, { token, signal })
}
