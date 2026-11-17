/**
 * Central configuration, read from the environment.
 *
 * Nothing here is ever exposed to the browser: the client only ever talks to
 * /api/* and never sees a key, a token or an SMTP password.
 */

function list(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function bool(value, fallback = false) {
  if (value === undefined || value === '') return fallback
  return /^(1|true|yes|on)$/i.test(String(value))
}

export function getConfig(env = process.env) {
  const isProd = env.NODE_ENV === 'production'

  // Allowed browser origins for CORS. In development we also allow the Vite
  // dev server and the local preview so the app works out of the box.
  const configuredOrigins = list(env.SITE_ORIGIN)
  const devOrigins = isProd
    ? []
    : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173']

  return {
    isProd,
    port: Number(env.PORT || 8787),
    version: env.APP_VERSION || '1.0.0',

    // CORS
    allowedOrigins: [...new Set([...configuredOrigins, ...devOrigins])],
    // Requests with no Origin header (curl, server-to-server, same-origin
    // navigations) are allowed unless explicitly locked down.
    allowNoOrigin: bool(env.CORS_ALLOW_NO_ORIGIN, true),

    // Persistence
    dataDir: env.DATA_DIR || './data',
    // 'file' | 'memory' | 'mongo'. If MONGODB_URI is set and STORE_DRIVER isn't,
    // MongoDB is used automatically (needed on Vercel: no persistent disk).
    storeDriver: env.STORE_DRIVER || (env.MONGODB_URI ? 'mongo' : 'file'),
    mongoUri: env.MONGODB_URI || '',
    mongoDb: env.MONGODB_DB || 'poolhouse',

    // Admin
    adminToken: env.ADMIN_TOKEN || '',

    // Rate limiting
    rateLimit: {
      windowMs: Number(env.RATE_LIMIT_WINDOW_MS || 10 * 60 * 1000),
      maxOrders: Number(env.RATE_LIMIT_MAX_ORDERS || 10),
      maxGeneral: Number(env.RATE_LIMIT_MAX_GENERAL || 120),
    },

    // Notification
    cafeEmail: env.CAFE_EMAIL || '',
    fromEmail: env.FROM_EMAIL || 'Poolhouse Coffee <orders@poolhousecoffee.example>',
    resendApiKey: env.RESEND_API_KEY || '',
    smtp: {
      host: env.SMTP_HOST || '',
      port: Number(env.SMTP_PORT || 587),
      secure: bool(env.SMTP_SECURE, false),
      user: env.SMTP_USER || '',
      pass: env.SMTP_PASS || '',
    },
    webhookUrl: env.ORDER_WEBHOOK_URL || '',
    webhookSecret: env.ORDER_WEBHOOK_SECRET || '',

    // Business rules
    maxItemsPerOrder: Number(env.MAX_ITEMS_PER_ORDER || 50),
    maxQtyPerItem: Number(env.MAX_QTY_PER_ITEM || 20),
    maxNotesLength: Number(env.MAX_NOTES_LENGTH || 500),
  }
}

/** True when at least one notification channel is actually configured. */
export function notificationChannels(config) {
  return {
    email: Boolean(config.cafeEmail && (config.resendApiKey || config.smtp.host)),
    webhook: Boolean(config.webhookUrl),
  }
}
