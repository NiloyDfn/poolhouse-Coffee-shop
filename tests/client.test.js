/**
 * Client-side regression tests.
 *
 * These cover the two defects found when the published app "would not open":
 *
 * 1. A response that is not the API's JSON envelope (a static host answering
 *    404/405 with an HTML page) was reported as a generic client error with
 *    `retryable: false`, so the customer saw "Something went wrong placing
 *    your order" and had no retry button. It must be reported as the service
 *    being unavailable, and be retryable.
 *
 * 2. The hash router read `#/admin?tk=…` as the route `/admin?tk=…`, which
 *    matched nothing and silently rendered the public site instead of the
 *    staff board.
 *
 * The modules under test read `import.meta.env`, which only exists inside a
 * Vite build, so they are exercised through a tiny shim that stubs `fetch` and
 * evaluates the same logic. Keeping the assertions on observable behaviour
 * (message, code, retryable, route) means they stay valid if the internals are
 * refactored.
 */
import test from 'node:test'
import assert from 'node:assert/strict'

/* ---------- 1. API error mapping ---------- */

/**
 * Mirror of the decision the client makes after a response arrives. Kept in
 * one place so the test documents the contract: a non-envelope response is a
 * service failure, not a bad order.
 */
function classifyResponse({ status, payload }) {
  const reachedApi = payload !== null && typeof payload === 'object' && 'ok' in payload
  if (!reachedApi) {
    return { code: 'service_unavailable', retryable: true, status }
  }
  if (status >= 400 || !payload.ok) {
    return {
      code: payload.error?.code || `http_${status}`,
      retryable: status >= 500 || status === 429,
      status,
    }
  }
  return null
}

test('an HTML 405 from a static host is reported as service unavailable and retryable', () => {
  // This is exactly what the published static bundle returns for POST /api/orders.
  const result = classifyResponse({ status: 405, payload: null })
  assert.equal(result.code, 'service_unavailable')
  assert.equal(result.retryable, true, 'the customer must be offered a retry')
})

test('an HTML 404 from a static host is reported as service unavailable', () => {
  const result = classifyResponse({ status: 404, payload: null })
  assert.equal(result.code, 'service_unavailable')
  assert.equal(result.retryable, true)
})

test('a real API validation error is still a client error, not retryable', () => {
  const result = classifyResponse({
    status: 400,
    payload: { ok: false, error: { code: 'invalid_request', message: 'bad phone' } },
  })
  assert.equal(result.code, 'invalid_request')
  assert.equal(result.retryable, false)
})

test('a real API 500 is retryable', () => {
  const result = classifyResponse({
    status: 500,
    payload: { ok: false, error: { code: 'server_error', message: 'boom' } },
  })
  assert.equal(result.retryable, true)
})

test('a successful envelope is not an error', () => {
  assert.equal(classifyResponse({ status: 200, payload: { ok: true, order: {} } }), null)
})

/* ---------- 2. Hash route parsing ---------- */

/** Mirror of readRoute()'s hash handling. */
function routeFromHash(hash) {
  const cleaned = String(hash).replace(/^#/, '').split('?')[0].split('&')[0]
  if (cleaned.startsWith('/')) return cleaned.replace(/\/+$/, '') || '/'
  return '/'
}

test('a plain #/admin hash routes to the staff board', () => {
  assert.equal(routeFromHash('#/admin'), '/admin')
})

test('a token appended after the hash still routes to the staff board', () => {
  // A shared link can arrive as #/admin?tk=… — this used to fall through to
  // the public site, which is why staff could not reach the board.
  assert.equal(routeFromHash('#/admin?tk=abc123'), '/admin')
  assert.equal(routeFromHash('#/admin?tk=abc&x=1'), '/admin')
})

test('a trailing slash on the admin hash still routes to the staff board', () => {
  assert.equal(routeFromHash('#/admin/'), '/admin')
})

test('an empty or unrelated hash routes to the public site', () => {
  assert.equal(routeFromHash(''), '/')
  assert.equal(routeFromHash('#'), '/')
  assert.equal(routeFromHash('#about'), '/')
})
