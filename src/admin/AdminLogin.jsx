import { useEffect, useRef, useState } from 'react'

/**
 * Token gate.
 *
 * The token is typed by staff, held in component state only long enough to be
 * verified, then handed to the parent which stores it in sessionStorage. It is
 * never hardcoded, never in the bundle, never in a URL.
 */
export default function AdminLogin({ onAuthed, error, busy }) {
  const [value, setValue] = useState('')
  const [show, setShow] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function submit(event) {
    event.preventDefault()
    const token = value.trim()
    if (!token) return
    onAuthed(token)
  }

  return (
    <div className="admin-gate">
      <form className="admin-gate-card" onSubmit={submit} noValidate>
        <p className="admin-eyebrow">Poolhouse Coffee</p>
        <h1 className="admin-gate-title">Staff sign in</h1>
        <p className="admin-gate-sub">
          Enter the admin token to open the order board. It is kept for this browser tab only
          and is cleared when you close it.
        </p>

        <label className="admin-field">
          <span className="admin-label">Admin token</span>
          <span className="admin-input-row">
            <input
              ref={inputRef}
              className="admin-input"
              type={show ? 'text' : 'password'}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck="false"
              aria-invalid={error ? 'true' : undefined}
              aria-describedby={error ? 'admin-gate-error' : undefined}
              placeholder="Paste the ADMIN_TOKEN"
            />
            <button
              type="button"
              className="admin-btn admin-btn-quiet"
              onClick={() => setShow((s) => !s)}
              aria-pressed={show}
            >
              {show ? 'Hide' : 'Show'}
            </button>
          </span>
        </label>

        {error ? (
          <p className="admin-alert admin-alert-error" id="admin-gate-error" role="alert">
            {error}
          </p>
        ) : null}

        <button className="admin-btn admin-btn-primary admin-gate-submit" type="submit" disabled={busy || !value.trim()}>
          {busy ? 'Checking…' : 'Open order board'}
        </button>

        <p className="admin-gate-foot">
          Lost the token? It is the <code>ADMIN_TOKEN</code> value in the server environment.
          Ask whoever deployed the site.
        </p>
      </form>
    </div>
  )
}
