/**
 * HTML order summary for the cafe's inbox.
 *
 * Table-based layout with inline styles — email clients are not browsers.
 * Every value is escaped: customer input must never become markup.
 */
import { SITE } from '../../src/data/site.js'

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const money = (n) => `$${Number(n).toFixed(2)}`

export function orderEmailSubject(order) {
  return `New pickup order ${order.reference} — ${order.customer.name} · ${money(order.total)}`
}

export function orderEmailText(order) {
  const lines = order.items.map((i) => `  ${i.qty} x ${i.name} — ${money(i.lineTotal)}`)
  return [
    `NEW PICKUP ORDER ${order.reference}`,
    '',
    `Placed:  ${order.createdAt}`,
    `Pickup:  ${order.pickup}`,
    `Name:    ${order.customer.name}`,
    `Phone:   ${order.customer.phone}`,
    `Notes:   ${order.notes || '—'}`,
    '',
    'ITEMS',
    ...lines,
    '',
    `TOTAL:   ${money(order.total)} (${order.itemCount} items)`,
    '',
    `Pay at the counter on pickup. ${SITE.address.short}`,
  ].join('\n')
}

export function orderEmailHtml(order) {
  const rows = order.items
    .map(
      (item) => `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #ece5da;font:15px/1.4 Helvetica,Arial,sans-serif;color:#2b1d14;">
            <strong style="display:inline-block;min-width:26px;color:#a8641f;">${item.qty}&times;</strong>
            ${escapeHtml(item.name)}
          </td>
          <td align="right" style="padding:10px 0;border-bottom:1px solid #ece5da;font:15px/1.4 Helvetica,Arial,sans-serif;color:#2b1d14;white-space:nowrap;">
            ${money(item.lineTotal)}
          </td>
        </tr>`,
    )
    .join('')

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>New order ${escapeHtml(order.reference)}</title></head>
<body style="margin:0;padding:0;background:#f4efe7;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe7;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fffdf9;border:1px solid #e6dccd;border-radius:14px;overflow:hidden;">

        <tr><td style="background:#2b1d14;padding:22px 26px;">
          <div style="font:600 12px/1 Helvetica,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#d9a05b;">New pickup order</div>
          <div style="font:700 26px/1.2 Georgia,'Times New Roman',serif;color:#fdf8f0;margin-top:8px;">${escapeHtml(order.reference)}</div>
          <div style="font:14px/1.4 Helvetica,Arial,sans-serif;color:#c9b8a4;margin-top:6px;">${escapeHtml(order.pickup)} &middot; ${order.itemCount} item${order.itemCount === 1 ? '' : 's'} &middot; ${money(order.total)}</div>
        </td></tr>

        <tr><td style="padding:24px 26px 8px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="padding:0 0 14px;font:13px/1.4 Helvetica,Arial,sans-serif;color:#7a6a5a;width:90px;">Customer</td>
              <td style="padding:0 0 14px;font:600 15px/1.4 Helvetica,Arial,sans-serif;color:#2b1d14;">${escapeHtml(order.customer.name)}</td>
            </tr>
            <tr>
              <td style="padding:0 0 14px;font:13px/1.4 Helvetica,Arial,sans-serif;color:#7a6a5a;">Phone</td>
              <td style="padding:0 0 14px;font:15px/1.4 Helvetica,Arial,sans-serif;color:#2b1d14;">
                <a href="tel:${escapeHtml(order.customer.phone.replace(/[^0-9+]/g, ''))}" style="color:#a8641f;text-decoration:none;">${escapeHtml(order.customer.phone)}</a>
              </td>
            </tr>
            <tr>
              <td style="padding:0 0 14px;font:13px/1.4 Helvetica,Arial,sans-serif;color:#7a6a5a;">Pickup</td>
              <td style="padding:0 0 14px;font:600 15px/1.4 Helvetica,Arial,sans-serif;color:#2b1d14;">${escapeHtml(order.pickup)}</td>
            </tr>
            <tr>
              <td style="padding:0 0 4px;font:13px/1.4 Helvetica,Arial,sans-serif;color:#7a6a5a;vertical-align:top;">Notes</td>
              <td style="padding:0 0 4px;font:15px/1.5 Helvetica,Arial,sans-serif;color:#2b1d14;">${order.notes ? escapeHtml(order.notes) : '<span style="color:#a99a8a;">No notes</span>'}</td>
            </tr>
          </table>
        </td></tr>

        <tr><td style="padding:8px 26px 0;">
          <div style="font:600 12px/1 Helvetica,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#7a6a5a;padding:14px 0 6px;border-top:1px solid #ece5da;">Items</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
        </td></tr>

        <tr><td style="padding:14px 26px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="font:700 16px/1.4 Helvetica,Arial,sans-serif;color:#2b1d14;padding-top:6px;">Total</td>
              <td align="right" style="font:700 20px/1.4 Georgia,serif;color:#2b1d14;padding-top:6px;">${money(order.total)}</td>
            </tr>
          </table>
        </td></tr>

        <tr><td style="padding:20px 26px 26px;">
          <div style="background:#f7f1e7;border-radius:10px;padding:14px 16px;font:13px/1.6 Helvetica,Arial,sans-serif;color:#6b5b4b;">
            Pay at the counter on pickup. ${escapeHtml(SITE.address.short)} &middot;
            <a href="${escapeHtml(SITE.phoneHref)}" style="color:#a8641f;text-decoration:none;">${escapeHtml(SITE.phone)}</a>
          </div>
          <div style="font:12px/1.6 Helvetica,Arial,sans-serif;color:#a99a8a;padding-top:14px;">
            Placed ${escapeHtml(order.createdAt)} &middot; reference ${escapeHtml(order.reference)}
          </div>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`
}
