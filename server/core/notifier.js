/**
 * Notification delivery.
 *
 * Channels, in order of preference:
 *   1. Email via Resend  (RESEND_API_KEY + CAFE_EMAIL)
 *   2. Email via SMTP    (SMTP_HOST + CAFE_EMAIL)
 *   3. Webhook           (ORDER_WEBHOOK_URL, optional HMAC signature)
 *
 * If nothing is configured the order is still persisted and the API answers
 * with an explicit `not_configured` state — it never pretends the cafe was
 * told. A failed send is reported as `failed` with the reason, and the order
 * is kept so it can be re-sent from the admin list.
 */
import crypto from 'node:crypto'
import { notificationChannels } from './config.js'
import { orderEmailHtml, orderEmailSubject, orderEmailText } from './emailTemplate.js'

const TIMEOUT_MS = 10_000

async function withTimeout(fn, ms = TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await fn(controller.signal)
  } finally {
    clearTimeout(timer)
  }
}

/* ------------------------------- Resend ------------------------------- */

async function sendViaResend(config, order) {
  const res = await withTimeout((signal) =>
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal,
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.fromEmail,
        to: [config.cafeEmail],
        subject: orderEmailSubject(order),
        html: orderEmailHtml(order),
        text: orderEmailText(order),
      }),
    }),
  )

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Resend responded ${res.status}: ${body.slice(0, 300)}`)
  }
  const data = await res.json().catch(() => ({}))
  return { provider: 'resend', messageId: data.id || null }
}

/* -------------------------------- SMTP -------------------------------- */

async function sendViaSmtp(config, order) {
  // Imported lazily so the dependency is only needed when SMTP is used.
  const nodemailer = await import('nodemailer')
  const transport = nodemailer.default.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  })

  const info = await transport.sendMail({
    from: config.fromEmail,
    to: config.cafeEmail,
    subject: orderEmailSubject(order),
    text: orderEmailText(order),
    html: orderEmailHtml(order),
  })

  transport.close()
  return { provider: 'smtp', messageId: info.messageId || null }
}

/* ------------------------------- Webhook ------------------------------ */

async function sendViaWebhook(config, order) {
  const payload = JSON.stringify({
    event: 'order.created',
    sentAt: new Date().toISOString(),
    order: {
      reference: order.reference,
      createdAt: order.createdAt,
      pickup: order.pickup,
      customer: order.customer,
      notes: order.notes,
      items: order.items,
      total: order.total,
      itemCount: order.itemCount,
      currency: 'AUD',
    },
  })

  const headers = { 'Content-Type': 'application/json' }
  if (config.webhookSecret) {
    headers['X-Poolhouse-Signature'] = `sha256=${crypto
      .createHmac('sha256', config.webhookSecret)
      .update(payload)
      .digest('hex')}`
  }

  const res = await withTimeout((signal) =>
    fetch(config.webhookUrl, { method: 'POST', signal, headers, body: payload }),
  )

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Webhook responded ${res.status}: ${body.slice(0, 300)}`)
  }
  return { provider: 'webhook', messageId: null }
}

/* ------------------------------ Dispatcher ---------------------------- */

/**
 * Deliver an order to the cafe.
 * @returns {Promise<{state:'sent'|'not_configured'|'failed', channels:string[],
 *                    attempts:Array<{channel:string,ok:boolean,error?:string}>, message?:string}>}
 */
export async function notifyCafe(config, order, logger = console) {
  const channels = notificationChannels(config)
  const attempts = []

  if (!channels.email && !channels.webhook) {
    logger.warn(
      `[notify] No notification channel configured — order ${order.reference} was saved but NOT sent to the cafe. ` +
        'Set CAFE_EMAIL + RESEND_API_KEY (or SMTP_HOST), or ORDER_WEBHOOK_URL.',
    )
    return {
      state: 'not_configured',
      channels: [],
      attempts,
      message:
        'Order saved, but no notification channel is configured — the cafe has not been emailed. ' +
        'Set CAFE_EMAIL with RESEND_API_KEY or SMTP_HOST, or ORDER_WEBHOOK_URL.',
    }
  }

  if (channels.email) {
    const channel = config.resendApiKey ? 'email:resend' : 'email:smtp'
    try {
      const result = config.resendApiKey
        ? await sendViaResend(config, order)
        : await sendViaSmtp(config, order)
      attempts.push({ channel, ok: true, messageId: result.messageId })
      logger.info(`[notify] ${order.reference} emailed to ${config.cafeEmail} via ${result.provider}`)
    } catch (error) {
      attempts.push({ channel, ok: false, error: error.message })
      logger.error(`[notify] ${order.reference} email failed: ${error.message}`)
    }
  }

  if (channels.webhook) {
    try {
      await sendViaWebhook(config, order)
      attempts.push({ channel: 'webhook', ok: true })
      logger.info(`[notify] ${order.reference} posted to webhook`)
    } catch (error) {
      attempts.push({ channel: 'webhook', ok: false, error: error.message })
      logger.error(`[notify] ${order.reference} webhook failed: ${error.message}`)
    }
  }

  const anyOk = attempts.some((a) => a.ok)
  if (anyOk) {
    return { state: 'sent', channels: attempts.filter((a) => a.ok).map((a) => a.channel), attempts }
  }

  return {
    state: 'failed',
    channels: [],
    attempts,
    message:
      'Order saved, but we could not reach the cafe automatically. Please call the cafe to confirm.',
  }
}
