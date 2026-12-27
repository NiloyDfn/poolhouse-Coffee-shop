import { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { SITE } from '../../data/site.js'
import { money } from '../../lib/utils.js'
import { useReducedMotion } from '../../lib/useMotion.js'
import { submitOrder } from '../../lib/api.js'
import MenuStep from './MenuStep.jsx'
import CartPanel from './CartPanel.jsx'
import DetailsStep from './DetailsStep.jsx'
import ConfirmationStep from './ConfirmationStep.jsx'

const STEPS = [
  { n: 1, label: 'Menu' },
  { n: 2, label: 'Details' },
  { n: 3, label: 'Done' },
]

const EMPTY_FORM = { name: '', phone: '', pickup: '', notes: '' }

/**
 * Order flow dialog: menu + cart → details → confirmation.
 *
 * The order is POSTed to the API on submit; the reference shown on the
 * confirmation screen is the one the server issued, never a client guess.
 * Handles dialog semantics, focus trap, Escape, backdrop click, body scroll
 * lock, and the aria-live cart announcement.
 */
export default function OrderModal({ open, onClose, cart }) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)
  const [step, setStep] = useState(1)
  const [activeCat, setActiveCat] = useState('coffee')
  const [form, setForm] = useState(EMPTY_FORM)
  const [order, setOrder] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [serverFields, setServerFields] = useState(null)

  const panelRef = useRef(null)
  const overlayRef = useRef(null)
  const closeRef = useRef(null)
  const nameRef = useRef(null)
  const menuListRef = useRef(null)
  const lastFocusRef = useRef(null)
  const abortRef = useRef(null)
  const reduced = useReducedMotion()

  const { lines, count, total, add, increment, decrement, remove, clear } = cart

  /* ---------- mount / unmount with the CSS transition ---------- */
  useEffect(() => {
    if (open) {
      lastFocusRef.current = document.activeElement
      setMounted(true)
      setStep(1)
      setOrder(null)
      setSubmitError(null)
      setServerFields(null)
      setSubmitting(false)
      document.body.classList.add('order-open')
      document.body.style.overflow = 'hidden'
      const raf = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(raf)
    }

    setVisible(false)
    document.body.classList.remove('order-open')
    document.body.style.overflow = ''
    const timer = setTimeout(() => {
      setMounted(false)
      if (lastFocusRef.current?.focus) lastFocusRef.current.focus()
    }, 300)
    return () => clearTimeout(timer)
  }, [open])

  /* ---------- cancel any in-flight request on unmount ---------- */
  useEffect(
    () => () => {
      abortRef.current?.abort()
    },
    [],
  )

  /* ---------- entrance animation + initial focus ---------- */
  useEffect(() => {
    if (!visible) return
    if (!reduced) {
      // The window itself slides in with CSS. Moving it here as well could leave it
      // stuck partway on a slow phone.
      gsap.from('.order-head > div > *', {
        y: 10,
        opacity: 0,
        duration: 0.4,
        stagger: 0.05,
        delay: 0.1,
      })
    }
    const timer = setTimeout(() => closeRef.current?.focus(), 80)
    return () => clearTimeout(timer)
  }, [visible, reduced])

  /* ---------- Escape + focus trap ---------- */
  useEffect(() => {
    if (!mounted) return undefined

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab') return

      const panel = panelRef.current
      if (!panel) return
      const focusable = Array.from(
        panel.querySelectorAll(
          'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)

      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mounted, onClose])

  /* ---------- step transitions ---------- */
  const goToStep = useCallback((n) => {
    setStep(n)
    if (n === 2) {
      setTimeout(() => nameRef.current?.focus(), 60)
    } else if (n === 1) {
      setTimeout(() => document.getElementById('tab-coffee')?.focus(), 60)
    }
  }, [])

  const handleAdd = (id) => {
    add(id)
    if (reduced) return
    const btn = menuListRef.current?.querySelector(`[data-add="${id}"]`)
    if (btn) gsap.fromTo(btn, { scale: 0.8 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' })
  }

  const handleSelectCat = (cat) => {
    setActiveCat(cat)
    if (reduced) return
    requestAnimationFrame(() => {
      const items = menuListRef.current?.querySelectorAll('.menu-item')
      if (items?.length) {
        gsap.from(items, { y: 12, opacity: 0, duration: 0.35, stagger: 0.03, ease: 'power2.out' })
      }
    })
  }

  const handleFieldChange = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    // Clear a server-side field error as soon as the customer edits it.
    setServerFields((prev) => {
      if (!prev || !prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return Object.keys(next).length ? next : null
    })
  }, [])

  /**
   * Submit to the API. The server re-prices the order, issues the reference
   * and notifies the cafe; we only show what it returns.
   */
  const handlePlaceOrder = async () => {
    if (submitting) return

    setSubmitting(true)
    setSubmitError(null)
    setServerFields(null)

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const payload = await submitOrder(
        {
          items: lines.map(({ item, qty }) => ({ id: item.id, qty })),
          customer: { name: form.name.trim(), phone: form.phone.trim() },
          pickup: form.pickup,
          notes: form.notes.trim(),
        },
        { signal: controller.signal },
      )

      setOrder({ ...payload.order, notice: payload.notice })
      goToStep(3)
      clear()
    } catch (error) {
      if (error.name === 'AbortError') return
      setSubmitError({
        message: error.message,
        code: error.code,
        retryable: error.retryable !== false,
      })
      if (error.fields) {
        setServerFields(error.fields)
        // Focus the first field the server rejected.
        const first = ['name', 'phone', 'pickup', 'notes'].find((f) => error.fields[f])
        if (first === 'name') nameRef.current?.focus()
        else if (first) document.getElementById(`field-${first}`)?.focus()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleNewOrder = () => {
    setForm(EMPTY_FORM)
    setOrder(null)
    setSubmitError(null)
    setServerFields(null)
    goToStep(1)
  }

  const handleBackdrop = (e) => {
    if (e.target === overlayRef.current) onClose()
  }

  if (!mounted) return null

  return (
    <div
      className={`order-overlay${visible ? ' open' : ''}`}
      ref={overlayRef}
      onClick={handleBackdrop}
    >
      <div
        className="order-panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="orderTitle"
        aria-describedby="orderDesc"
      >
        <div className="order-head">
          <div>
            <p className="order-eyebrow">Pickup order</p>
            <h2 id="orderTitle">Order from Poolhouse</h2>
            <p id="orderDesc" className="order-sub">
              {SITE.address.short} · pay at the counter on pickup
            </p>
          </div>
          <button
            ref={closeRef}
            className="order-close"
            type="button"
            aria-label="Close order panel"
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <div className="order-steps" aria-hidden="true">
          {STEPS.map((s) => (
            <span
              key={s.n}
              className={`order-step${step === s.n ? ' active' : ''}${step > s.n ? ' done' : ''}`}
            >
              <span className="n">{s.n}</span> {s.label}
            </span>
          ))}
        </div>

        {step === 1 && (
          <div className="order-body">
            <MenuStep
              activeCat={activeCat}
              onSelectCat={handleSelectCat}
              onAdd={handleAdd}
              listRef={menuListRef}
            />
            <CartPanel
              lines={lines}
              total={total}
              onIncrement={increment}
              onDecrement={decrement}
              onRemove={remove}
              onContinue={() => goToStep(2)}
            />
          </div>
        )}

        {step === 2 && (
          <DetailsStep
            form={form}
            onChange={handleFieldChange}
            onSubmit={handlePlaceOrder}
            onBack={() => goToStep(1)}
            nameRef={nameRef}
            submitting={submitting}
            submitError={submitError}
            serverFields={serverFields}
            total={total}
            itemCount={count}
          />
        )}

        {step === 3 && order && (
          <ConfirmationStep order={order} onNewOrder={handleNewOrder} onClose={onClose} />
        )}

        <p className="sr-only" aria-live="polite">
          {count === 0
            ? 'Your order is empty.'
            : `${count} item${count === 1 ? '' : 's'} in your order, total ${money(total)}.`}
        </p>
      </div>
    </div>
  )
}
