/**
 * Serverless entry point.
 *
 * Works unchanged on Vercel (Node runtime), Netlify Functions and any host
 * that speaks the Web-standard Request/Response pair (Cloudflare Workers,
 * Deno Deploy). No Express, no listening socket.
 *
 *   Vercel:    api/[...path].js  →  export default handler
 *   Netlify:   netlify/functions/api.js → export const handler
 *   Workers:   export default { fetch: handler }
 */
import { createApi, MAX_BODY_BYTES } from './core/app.js'

let cached = null

function getApi() {
  if (!cached) cached = createApi()
  return cached
}

/** Read the body, enforcing the same size cap as the Express adapter. */
async function readJson(request) {
  const method = request.method || 'GET'
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return null

  const text = await request.text()
  if (!text) return null
  if (text.length > MAX_BODY_BYTES) {
    const error = new Error('payload_too_large')
    error.code = 'payload_too_large'
    throw error
  }
  try {
    return JSON.parse(text)
  } catch {
    const error = new Error('invalid_json')
    error.code = 'invalid_json'
    throw error
  }
}

function clientIp(request) {
  const headers = request.headers
  const forwarded = headers.get?.('x-forwarded-for') || headers['x-forwarded-for']
  if (forwarded) return String(forwarded).split(',')[0].trim()
  const real = headers.get?.('x-real-ip') || headers['x-real-ip']
  return real ? String(real) : 'unknown'
}

function toHeaders(request) {
  const out = {}
  if (request.headers?.forEach) {
    request.headers.forEach((value, key) => {
      out[key.toLowerCase()] = value
    })
  } else {
    for (const [key, value] of Object.entries(request.headers || {})) {
      out[key.toLowerCase()] = value
    }
  }
  return out
}

/**
 * Web-standard handler: (Request) => Response.
 */
export async function handler(request) {
  const url = new URL(request.url)
  const api = getApi()

  let body = null
  try {
    body = await readJson(request)
  } catch (error) {
    const status = error.code === 'payload_too_large' ? 413 : 400
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: error.code,
          message:
            error.code === 'payload_too_large'
              ? 'That request body is too large.'
              : 'Request body is not valid JSON.',
        },
      }),
      { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
    )
  }

  const response = await api.handle({
    method: request.method,
    pathname: url.pathname,
    search: url.search,
    headers: toHeaders(request),
    body,
    ip: clientIp(request),
  })

  const headers = { ...(response.headers || {}) }
  if (response.body === null || response.body === undefined) {
    return new Response(null, { status: response.status, headers })
  }
  return new Response(JSON.stringify(response.body), {
    status: response.status,
    headers,
  })
}

export default handler

/**
 * Netlify Functions adapter (event/context style).
 */
export async function netlifyHandler(event) {
  const url = new URL(event.rawUrl || `https://x${event.path}`)
  const api = getApi()

  let body = null
  if (event.body) {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body
    try {
      body = raw ? JSON.parse(raw) : null
    } catch {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ok: false,
          error: { code: 'invalid_json', message: 'Request body is not valid JSON.' },
        }),
      }
    }
  }

  const response = await api.handle({
    method: event.httpMethod,
    pathname: url.pathname,
    search: url.search,
    headers: event.headers || {},
    body,
    ip: (event.headers?.['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown',
  })

  return {
    statusCode: response.status,
    headers: response.headers || {},
    body: response.body === null ? '' : JSON.stringify(response.body),
  }
}
