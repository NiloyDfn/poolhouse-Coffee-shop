import { useEffect, useMemo, useRef, useState } from 'react'
import { buildPickupSlots } from '../../lib/time.js'
import { money } from '../../lib/utils.js'
import { DEMO } from '../../data/site.js'

/**
 * Step 2: name, phone, pickup time and notes, with inline validation.
 * Pickup slots are generated from real trading hours in Melbourne time.
 *
 * On submit the parent POSTs to the API. While that is in flight the button
 * shows a real loading state and the form is locked; a failure shows a
 * message with a retry, and any field the server rejected is highlighted.
 */
export default function DetailsStep({
  form,
  onChange,
  onSubmit,
  onBack,
  nameRef,
  submitting = false,
  submitError = null,
  serverFields = null,
  total = 0,
  itemCount = 0,
}) {
  const slots = useMemo(() => buildPickupSlots(), [])
  const [errors, setErrors] = useState({})
  const phoneRef = useRef(null)
  const pickupRef = useRef(null)
  const errorRef = useRef(null)

  // Default to the first available slot.
  useEffect(() => {
    if (!form.pickup && slots.length) onChange('pickup', slots[0].value)
  }, [form.pickup, slots, onChange])

  // Move focus to the error banner when a submit fails, so a screen reader
  // user hears it without hunting for it.
  useEffect(() => {
    if (submitError) errorRef.current?.focus()
  }, [submitError])

  const validate = () => {
    const next = {}

    if (!form.name.trim()) {
      next.name = 'Please tell us who the order is for.'
    }

    const digits = form.phone.replace(/[^0-9]/g, '')
    if (!form.phone.trim()) {
      next.phone = 'We need a phone number in case something changes.'
    } else if (digits.length < 8) {
      next.phone = 'That number looks too short — please check it.'
    }

    if (!form.pickup) {
      next.pickup = 'Please choose a pickup time.'
    }

    setErrors(next)
    return next
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (submitting) return
    const next = validate()
    if (Object.keys(next).length > 0) {
      // Focus the first invalid control.
      if (next.name) nameRef.current?.focus()
      else if (next.phone) phoneRef.current?.focus()
      else pickupRef.current?.focus()
      return
    }
    onSubmit()
  }

  const clearError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  // A field is invalid if the client or the server rejected it.
  const fieldError = (field) => errors[field] || serverFields?.[field] || ''

  return (
    <form className="order-checkout" onSubmit={handleSubmit} noValidate aria-busy={submitting}>
      {submitError && (
        <div
          className="submit-error"
          role="alert"
          tabIndex={-1}
          ref={errorRef}
          aria-live="assertive"
        >
          <div className="submit-error-body">
            <strong>We could not place your order</strong>
            <p>{submitError.message}</p>
            {!DEMO && submitError.code === 'rate_limited' && (
              <p className="submit-error-hint">
                You can also call the cafe on{' '}
                <a href="tel:+61396396809">+61 3 9639 6809</a>.
              </p>
            )}
          </div>
          {submitError.retryable && (
            <button className="submit-retry" type="button" onClick={onSubmit} disabled={submitting}>
              Try again
            </button>
          )}
        </div>
      )}

      {DEMO && (
        <p className="demo-note">
          This is a test order. It goes to the demo dashboard, not to the cafe, so nothing will be made.
        </p>
      )}

      <div className="checkout-grid">
        <div className="field">
          <label htmlFor="custName">Name</label>
          <input
            ref={nameRef}
            id="custName"
            name="name"
            type="text"
            autoComplete="name"
            required
            disabled={submitting}
            value={form.name}
            aria-invalid={fieldError('name') ? 'true' : undefined}
            aria-describedby="errName"
            onChange={(e) => {
              onChange('name', e.target.value)
              clearError('name')
            }}
          />
          <span className="err" id="errName" role="alert">
            {fieldError('name')}
          </span>
        </div>

        <div className="field">
          <label htmlFor="custPhone">Phone</label>
          <input
            ref={phoneRef}
            id="custPhone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="04xx xxx xxx"
            required
            disabled={submitting}
            value={form.phone}
            aria-invalid={fieldError('phone') ? 'true' : undefined}
            aria-describedby="errPhone"
            onChange={(e) => {
              onChange('phone', e.target.value)
              clearError('phone')
            }}
          />
          <span className="err" id="errPhone" role="alert">
            {fieldError('phone')}
          </span>
        </div>

        <div className="field full">
          <label htmlFor="pickupTime">Pickup time</label>
          <select
            ref={pickupRef}
            id="pickupTime"
            name="pickup"
            required
            disabled={submitting}
            value={form.pickup}
            aria-invalid={fieldError('pickup') ? 'true' : undefined}
            aria-describedby="errPickup"
            onChange={(e) => {
              onChange('pickup', e.target.value)
              clearError('pickup')
            }}
          >
            {slots.length === 0 ? (
              <option value="">No pickup slots available — please call the cafe</option>
            ) : (
              slots.map((slot) => (
                <option key={slot.value} value={slot.value}>
                  {slot.label}
                </option>
              ))
            )}
          </select>
          <span className="err" id="errPickup" role="alert">
            {fieldError('pickup')}
          </span>
        </div>

        <div className="field full">
          <label htmlFor="orderNotes">
            Notes <span className="optional">(optional)</span>
          </label>
          <textarea
            id="orderNotes"
            name="notes"
            rows={3}
            maxLength={500}
            disabled={submitting}
            placeholder="Dietary needs, how you take your coffee, anything else we should know."
            value={form.notes}
            aria-invalid={fieldError('notes') ? 'true' : undefined}
            aria-describedby="errNotes"
            onChange={(e) => onChange('notes', e.target.value)}
          />
          <span className="err" id="errNotes" role="alert">
            {fieldError('notes')}
          </span>
        </div>
      </div>

      <div className="checkout-actions">
        <button className="btn-back" type="button" onClick={onBack} disabled={submitting}>
          Back to menu
        </button>
        <button className="order-next" type="submit" disabled={submitting || itemCount === 0}>
          {submitting ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Placing order…
            </>
          ) : (
            <>Place order · {money(total)}</>
          )}
        </button>
      </div>

      <p className="checkout-fineprint">
        Pay at the counter on pickup. We only use your number if something about the order changes.
      </p>
    </form>
  )
}
