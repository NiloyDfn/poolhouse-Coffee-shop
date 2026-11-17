import { money } from '../lib/utils.js'
import { dueInfo, fmtMelbourneDay, fmtMelbourneTime, STATUS_META } from '../lib/pickup.js'

const ACTIONS = [
  { status: 'preparing', label: 'Preparing' },
  { status: 'ready', label: 'Ready' },
  { status: 'collected', label: 'Collected' },
  { status: 'cancelled', label: 'Cancel' },
]

/**
 * One order on the staff board.
 *
 * Dense on purpose: reference, pickup, who, what, notes, total and the status
 * actions all visible without opening anything — a barista reads this at a
 * glance with wet hands.
 */
export default function OrderCard({ order, onStatus, busy, now, isNew = false }) {
  const due = dueInfo(order.pickupAt, now)
  const meta = STATUS_META[order.status] || STATUS_META.received
  const isReady = order.status === 'ready'
  const isClosed = order.status === 'collected' || order.status === 'cancelled'

  const classes = [
    'order-card',
    isReady ? 'is-ready' : '',
    due.state === 'overdue' && !isClosed ? 'is-overdue' : '',
    isClosed ? 'is-closed' : '',
    isNew ? 'is-new' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <article className={classes} aria-labelledby={`ref-${order.reference}`}>
      <header className="order-card-head">
        <div className="order-card-id">
          <span className="order-ref" id={`ref-${order.reference}`}>
            {order.reference}
          </span>
          <span className={`order-status tone-${meta.tone}`}>{meta.label}</span>
        </div>
        <span className={`order-due due-${due.state}`}>{due.label}</span>
      </header>

      <div className="order-card-pickup">
        <span className="order-pickup-time">{fmtMelbourneTime(order.pickupAt) || order.pickup}</span>
        <span className="order-pickup-day">
          {fmtMelbourneDay(order.pickupAt) || 'Pickup'}
          {order.pickupAt ? '' : ' · time unknown'}
        </span>
      </div>

      <div className="order-card-customer">
        <span className="order-customer-name">{order.customer.name}</span>
        <a className="order-customer-phone" href={`tel:${String(order.customer.phone).replace(/[^0-9+]/g, '')}`}>
          {order.customer.phone}
        </a>
      </div>

      <ul className="order-lines">
        {order.items.map((line) => (
          <li key={line.id}>
            <span className="order-line-qty">{line.qty}×</span>
            <span className="order-line-name">{line.name}</span>
            <span className="order-line-total">{money(line.lineTotal)}</span>
          </li>
        ))}
      </ul>

      {order.notes ? (
        <p className="order-notes">
          <span className="order-notes-label">Note</span>
          {order.notes}
        </p>
      ) : null}

      <div className="order-card-total">
        <span>
          {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
        </span>
        <strong>{money(order.total)}</strong>
      </div>

      <div className="order-actions" role="group" aria-label={`Update status for ${order.reference}`}>
        {ACTIONS.map((action) => {
          const active = order.status === action.status
          return (
            <button
              key={action.status}
              type="button"
              className={`admin-btn admin-btn-status status-${action.status}${active ? ' is-active' : ''}`}
              onClick={() => onStatus(order.reference, action.status)}
              disabled={busy || active}
              aria-pressed={active}
              aria-label={`Mark ${order.reference} as ${action.label}`}
            >
              {action.label}
            </button>
          )
        })}
      </div>

      {busy ? <p className="order-saving" role="status">Saving…</p> : null}
    </article>
  )
}
