/**
 * Express adapter.
 *
 * The whole API lives in core/app.js; this file only translates Express
 * req/res into the plain request/response shape and back. That keeps the
 * serverless handler a few lines and guarantees identical behaviour.
 */
import express from 'express'
import { createApi, MAX_BODY_BYTES } from './core/app.js'
import { getConfig, notificationChannels } from './core/config.js'

export function createServer(overrides = {}) {
  const api = createApi(overrides)
  const config = api.config
  const app = express()

  app.disable('x-powered-by')
  app.set('trust proxy', true)

  // JSON body parsing with a hard size cap — a huge body is rejected before
  // it can be validated or stored.
  app.use(
    express.json({
      limit: MAX_BODY_BYTES,
      strict: true,
      type: ['application/json', 'application/*+json'],
    }),
  )

  // Malformed JSON must answer in the same error shape as everything else.
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({
        ok: false,
        error: { code: 'payload_too_large', message: 'That request body is too large.' },
      })
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({
        ok: false,
        error: { code: 'invalid_json', message: 'Request body is not valid JSON.' },
      })
    }
    return next(err)
  })

  // Basic security headers. No secrets, no inline scripts from us.
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    next()
  })

  app.all('/api/*', async (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost')
    const response = await api.handle({
      method: req.method,
      pathname: url.pathname,
      search: url.search,
      headers: req.headers,
      body: req.body,
      ip: req.ip,
    })

    res.status(response.status)
    for (const [key, value] of Object.entries(response.headers || {})) {
      res.setHeader(key, value)
    }
    if (response.body === null || response.body === undefined) return res.end()
    return res.json(response.body)
  })

  // Anything else under /api is a 404 in the standard shape.
  app.use('/api', (req, res) => {
    res.status(404).json({
      ok: false,
      error: { code: 'not_found', message: `No route for ${req.method} ${req.originalUrl}.` },
    })
  })

  // Last-resort error handler. Express's own router can throw before a request
  // ever reaches the API core — a malformed percent-escape in the path, for
  // example — and its default handler answers with an HTML stack trace that
  // leaks absolute filesystem paths. Answer in the standard JSON shape instead.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    const status = Number(err?.status || err?.statusCode) || 500
    const code = status === 400 ? 'invalid_request' : 'server_error'
    const message =
      status === 400
        ? 'That request could not be understood.'
        : 'Something went wrong on the server.'
    return res.status(status).json({ ok: false, error: { code, message } })
  })

  return { app, api, config }
}

/** Start the HTTP server (used by `npm run server`). */
export async function startServer(overrides = {}) {
  const { app, config } = createServer(overrides)
  const channels = notificationChannels(config)

  return new Promise((resolve) => {
    const server = app.listen(config.port, () => {
      const base = `http://localhost:${config.port}`
      console.log('')
      console.log('  Poolhouse Coffee API')
      console.log(`  ${base}/api/health`)
      console.log('')
      console.log(`  store:        ${config.storeDriver} (${config.dataDir})`)
      console.log(`  CORS origins: ${config.allowedOrigins.join(', ') || '(none — set SITE_ORIGIN)'}`)
      console.log(`  admin:        ${config.adminToken ? 'enabled' : 'disabled (set ADMIN_TOKEN)'}`)
      console.log(
        `  notify:       ${
          channels.email
            ? `email → ${config.cafeEmail} via ${config.resendApiKey ? 'Resend' : 'SMTP'}`
            : 'email NOT configured'
        }${channels.webhook ? ' + webhook' : ''}`,
      )
      if (!channels.email && !channels.webhook) {
        console.log('')
        console.log('  ⚠  No notification channel configured. Orders will be saved and')
        console.log('     logged, but the cafe will NOT be emailed. See .env.example.')
      }
      console.log('')
      resolve(server)
    })
  })
}
