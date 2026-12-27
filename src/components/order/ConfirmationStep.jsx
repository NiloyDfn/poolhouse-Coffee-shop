import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { money } from '../../lib/utils.js'
import { DEMO } from '../../data/site.js'
import { Check } from '../ui/Icons.jsx'
import { useReducedMotion } from '../../lib/useMotion.js'

/**
 * Step 3: confirmation with the SERVER-issued reference, pickup time,
 * customer details and an itemised summary.
 *
 * Focus lands on the heading (not the last button) so the panel never scrolls
 * past the reference. If the cafe could not be notified automatically the
 * server's notice is shown prominently rather than hidden.
 */
export default function ConfirmationStep({ order, onNewOrder, onClose }) {
  const headingRef = useRef(null)
  const rootRef = useRef(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    // Reset scroll and focus the heading without scrolling.
    const panel = rootRef.current?.closest('.order-panel')
    if (rootRef.current) rootRef.current.scrollTop = 0
    if (panel) panel.scrollTop = 0
    const timer = setTimeout(() => headingRef.current?.focus({ preventScroll: true }), 60)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (reduced) return
    const ctx = gsap.context(() => {
      gsap.from('.confirm-mark', { scale: 0, rotate: -30, duration: 0.6, ease: 'back.out(2.2)' })
      gsap.from('.order-confirm h3, .order-confirm .confirm-lede, .ref-box', {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        delay: 0.1,
      })
    }, rootRef)
    return () => ctx.revert()
  }, [reduced])

  const firstName = (order.customer?.name || '').trim().split(' ')[0] || 'there'
  const notice = order.notice
  const notSent = order.notification?.state && order.notification.state !== 'sent'

  return (
    <div className="order-confirm" ref={rootRef}>
      <div className="confirm-mark" aria-hidden="true">
        <Check />
      </div>

      <h3 ref={headingRef} tabIndex={-1}>
        {DEMO ? 'Test order received' : 'Order received'}
      </h3>
      <p className="confirm-lede">
        {DEMO
          ? `Thanks ${firstName}. This went to the demo dashboard only. The cafe has not seen it, so there is nothing to collect.`
          : `Thanks ${firstName} — we have your order. Show this reference at the counter when you arrive.`}
      </p>

      {!DEMO && notSent && notice && (
        <div className="confirm-notice" role="status">
          <strong>Heads up</strong>
          <p>{notice}</p>
          <p className="confirm-notice-hint">
            Your reference is saved — call{' '}
            <a href="tel:+61396396809">+61 3 9639 6809</a> to confirm.
          </p>
        </div>
      )}

      <div className="ref-box">
        <div>
          <div className="ref-label">Order reference</div>
          <div className="ref-value">{order.reference}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="ref-label">Pickup</div>
          <div className="ref-pickup">{order.pickup}</div>
        </div>
      </div>

      <div className="confirm-grid">
        <div className="confirm-block">
          <h4>Name</h4>
          <p>{order.customer?.name}</p>
        </div>
        <div className="confirm-block">
          <h4>Phone</h4>
          <p>{order.customer?.phone}</p>
        </div>
        <div className="confirm-block full">
          <h4>Notes</h4>
          <p>{order.notes?.trim() || 'No notes added.'}</p>
        </div>
      </div>

      <h4 className="confirm-items-head">Order summary</h4>
      <ul className="confirm-items">
        {order.items.map((item) => (
          <li key={item.id}>
            <span>
              {item.qty} × {item.name}
            </span>
            <span>{money(item.lineTotal ?? item.price * item.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="confirm-total">
        <span>Total</span>
        <span>{money(order.total)}</span>
      </div>

      <div className="confirm-actions">
        <button className="order-next" type="button" onClick={onNewOrder}>
          Start a new order
        </button>
        <button className="btn-back" type="button" onClick={onClose}>
          Back to the site
        </button>
      </div>
    </div>
  )
}
