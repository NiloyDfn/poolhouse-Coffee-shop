import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SITE } from '../data/site.js'
import { clearToken, getToken, listOrders, setToken, updateOrderStatus } from '../lib/adminApi.js'
import { CLOSED_STATUSES, STATUS_META, STATUS_ORDER, dueInfo } from '../lib/pickup.js'
import { useOrderChime } from '../lib/useOrderChime.js'
import AdminLogin from './AdminLogin.jsx'
import OrderCard from './OrderCard.jsx'
import SalesSummary from './SalesSummary.jsx'

const POLL_MS = 25000

const FILTERS = [
  { id: 'active', label: 'Active' },
  { id: 'all', label: 'All' },
  ...STATUS_ORDER.map((id) => ({ id, label: STATUS_META[id].label })),
]

/**
 * Staff order board.
 *
 * - Token gate (sessionStorage), 401 clears the session and returns to login.
 * - Polls every 25s, pausable, plus a manual refresh.
 * - Optimistic status changes with rollback on failure.
 * - Filter by status, search by reference or customer name.
 * - Chimes and flashes when a poll brings in an order that was not there before.
 * - Daily sales summary, computed server-side.
 */
export default function AdminPage() {
  const [token, setTokenState] = useState(() => getToken())
  const [authError, setAuthError] = useState(null)
  const [authBusy, setAuthBusy] = useState(false)

  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastSync, setLastSync] = useState(null)

  const [filter, setFilter] = useState('active')
  const [query, setQuery] = useState('')
  const [polling, setPolling] = useState(true)
  const [newCount, setNewCount] = useState(0)
  const [busyRefs, setBusyRefs] = useState(() => new Set())
  const [now, setNow] = useState(() => Date.now())
  // References that arrived on the last poll — flashed briefly, then cleared.
  const [newRefs, setNewRefs] = useState(() => new Set())
  // Bumped on every successful sync so the sales panel refetches in step with
  // the order list instead of running a second timer of its own.
  const [summaryVersion, setSummaryVersion] = useState(0)

  // Destructured so the loader depends on the STABLE `playChime` function
  // rather than a fresh object identity on every render.
  const { enabled: chimeOn, toggle: toggleChime, chime: playChime } = useOrderChime()

  const knownRefs = useRef(new Set())
  const firstLoad = useRef(true)
  const abortRef = useRef(null)

  /* --------------------------- data loading --------------------------- */

  const load = useCallback(
    async (activeToken, { silent = false } = {}) => {
      if (!activeToken) return
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      if (!silent) setLoading(true)
      try {
        const payload = await listOrders({ token: activeToken, signal: controller.signal })
        const rows = payload.orders || []

        // Count genuinely new references so staff see "3 new" without
        // re-reading the whole board.
        if (!firstLoad.current) {
          const fresh = rows.filter((o) => !knownRefs.current.has(o.reference))
          if (fresh.length) {
            setNewCount((n) => n + fresh.length)
            // Flash the new cards, and chime once per batch — three orders
            // arriving together is one alert, not three.
            setNewRefs(new Set(fresh.map((o) => o.reference)))
            playChime()
          }
        }
        rows.forEach((o) => knownRefs.current.add(o.reference))
        firstLoad.current = false

        setOrders(rows)
        setError(null)
        setLastSync(new Date())
        setSummaryVersion((v) => v + 1)
      } catch (err) {
        if (err.name === 'AbortError') return
        if (err.status === 401) {
          clearToken()
          setTokenState('')
          setAuthError('That admin token was rejected. Please sign in again.')
          return
        }
        setError(err.message || 'Could not load orders.')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [playChime],
  )

  useEffect(() => {
    if (!token) return undefined
    load(token)
    return () => abortRef.current?.abort()
  }, [token, load])

  // Clear the new-order flash after a few seconds so the board settles.
  useEffect(() => {
    if (newRefs.size === 0) return undefined
    const id = setTimeout(() => setNewRefs(new Set()), 5000)
    return () => clearTimeout(id)
  }, [newRefs])

  /* ----------------------------- polling ----------------------------- */

  useEffect(() => {
    if (!token || !polling) return undefined
    const id = setInterval(() => load(token, { silent: true }), POLL_MS)
    return () => clearInterval(id)
  }, [token, polling, load])

  /* ------------------------- clock for "due in" ----------------------- */

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20000)
    return () => clearInterval(id)
  }, [])

  /* ------------------------------ auth ------------------------------- */

  async function handleAuthed(candidate) {
    setAuthBusy(true)
    setAuthError(null)
    try {
      const payload = await listOrders({ token: candidate })
      setToken(candidate)
      setTokenState(candidate)
      const rows = payload.orders || []
      rows.forEach((o) => knownRefs.current.add(o.reference))
      firstLoad.current = false
      setOrders(rows)
      setLastSync(new Date())
      setSummaryVersion((v) => v + 1)
      setError(null)
    } catch (err) {
      setAuthError(
        err.status === 401
          ? 'That token was rejected. Check the ADMIN_TOKEN value and try again.'
          : err.message || 'Could not reach the ordering service.',
      )
    } finally {
      setAuthBusy(false)
    }
  }

  function signOut() {
    clearToken()
    setTokenState('')
    setOrders([])
    setAuthError(null)
    setNewCount(0)
    setNewRefs(new Set())
    knownRefs.current = new Set()
    firstLoad.current = true
  }

  const handleAuthError = useCallback(() => {
    clearToken()
    setTokenState('')
    setAuthError('Your session expired. Please sign in again.')
  }, [])

  /* -------------------------- status updates ------------------------- */

  const setStatus = useCallback(
    async (reference, status) => {
      const previous = orders.find((o) => o.reference === reference)
      if (!previous) return

      // Optimistic: the board updates instantly, then rolls back if the
      // server disagrees.
      setOrders((rows) =>
        rows.map((o) => (o.reference === reference ? { ...o, status } : o)),
      )
      setBusyRefs((set) => new Set(set).add(reference))

      try {
        const payload = await updateOrderStatus({ token, reference, status })
        if (payload?.order) {
          setOrders((rows) =>
            rows.map((o) => (o.reference === reference ? { ...o, ...payload.order } : o)),
          )
        }
        setError(null)
        // A status change moves money in and out of the summary (a cancelled
        // order stops counting), so refresh the figures too.
        setSummaryVersion((v) => v + 1)
      } catch (err) {
        setOrders((rows) =>
          rows.map((o) => (o.reference === reference ? { ...o, status: previous.status } : o)),
        )
        if (err.status === 401) {
          clearToken()
          setTokenState('')
          setAuthError('Your session expired. Please sign in again.')
        } else {
          setError(`Could not update ${reference}: ${err.message}`)
        }
      } finally {
        setBusyRefs((set) => {
          const next = new Set(set)
          next.delete(reference)
          return next
        })
      }
    },
    [orders, token],
  )

  /* ---------------------------- derived ------------------------------ */

  const counts = useMemo(() => {
    const base = { all: orders.length, active: 0 }
    for (const id of STATUS_ORDER) base[id] = 0
    for (const order of orders) {
      base[order.status] = (base[order.status] || 0) + 1
      if (!CLOSED_STATUSES.includes(order.status)) base.active += 1
    }
    return base
  }, [orders])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders.filter((order) => {
      if (filter === 'active' && CLOSED_STATUSES.includes(order.status)) return false
      if (filter !== 'active' && filter !== 'all' && order.status !== filter) return false
      if (!q) return true
      return (
        order.reference.toLowerCase().includes(q) ||
        String(order.customer?.name || '').toLowerCase().includes(q) ||
        String(order.customer?.phone || '').replace(/\s/g, '').includes(q.replace(/\s/g, ''))
      )
    })
  }, [orders, filter, query])

  const overdueCount = useMemo(
    () =>
      orders.filter(
        (o) => !CLOSED_STATUSES.includes(o.status) && dueInfo(o.pickupAt, now).state === 'overdue',
      ).length,
    [orders, now],
  )

  /* ------------------------------ render ----------------------------- */

  if (!token) {
    return <AdminLogin onAuthed={handleAuthed} error={authError} busy={authBusy} />
  }

  return (
    <div className="admin-shell">
      <header className="admin-top">
        <div className="admin-top-left">
          <p className="admin-eyebrow">{SITE.name} · Staff</p>
          <h1 className="admin-title">Order board</h1>
        </div>

        <div className="admin-top-right">
          <div className="admin-sync" role="status" aria-live="polite">
            {polling ? (
              <span className="admin-live">
                <span className="admin-live-dot" aria-hidden="true" />
                Live
              </span>
            ) : (
              <span className="admin-paused">Paused</span>
            )}
            <span className="admin-sync-time">
              {lastSync ? `Updated ${lastSync.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })}` : 'Not synced'}
            </span>
          </div>

          <button
            type="button"
            className={`admin-btn admin-btn-quiet${chimeOn ? ' is-on' : ''}`}
            onClick={toggleChime}
            aria-pressed={chimeOn}
            title={
              chimeOn
                ? 'New-order sound is on — click to mute'
                : 'New-order sound is off — click to turn on'
            }
          >
            {chimeOn ? '🔔 Sound on' : '🔕 Sound off'}
          </button>

          <button
            type="button"
            className="admin-btn admin-btn-quiet"
            onClick={() => setPolling((p) => !p)}
            aria-pressed={!polling}
          >
            {polling ? 'Pause' : 'Resume'}
          </button>

          <button
            type="button"
            className="admin-btn admin-btn-quiet"
            onClick={() => {
              setNewCount(0)
              load(token)
            }}
            disabled={loading}
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>

          <button type="button" className="admin-btn admin-btn-quiet" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>

      <SalesSummary token={token} version={summaryVersion} onAuthError={handleAuthError} />

      <div className="admin-stats">
        <div className="admin-stat">
          <span className="admin-stat-num">{counts.active}</span>
          <span className="admin-stat-label">Active</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-num">{counts.received}</span>
          <span className="admin-stat-label">New</span>
        </div>
        <div className="admin-stat">
          <span className="admin-stat-num">{counts.ready}</span>
          <span className="admin-stat-label">Ready</span>
        </div>
        <div className={`admin-stat${overdueCount ? ' is-alert' : ''}`}>
          <span className="admin-stat-num">{overdueCount}</span>
          <span className="admin-stat-label">Overdue</span>
        </div>
        {newCount > 0 ? (
          <button
            type="button"
            className="admin-new-pill"
            onClick={() => {
              setNewCount(0)
              setFilter('active')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          >
            {newCount} new since you last looked
          </button>
        ) : null}
      </div>

      <div className="admin-toolbar">
        <div className="admin-filters" role="group" aria-label="Filter orders by status">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`admin-chip${filter === f.id ? ' is-active' : ''}`}
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
            >
              {f.label}
              <span className="admin-chip-count">{counts[f.id] ?? 0}</span>
            </button>
          ))}
        </div>

        <label className="admin-search">
          <span className="admin-sr">Search orders</span>
          <input
            className="admin-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference, name or phone"
          />
        </label>
      </div>

      {error ? (
        <div className="admin-alert admin-alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="admin-btn admin-btn-quiet" onClick={() => load(token)}>
            Try again
          </button>
        </div>
      ) : null}

      {loading && orders.length === 0 ? (
        <div className="admin-skeletons" aria-busy="true" aria-label="Loading orders">
          {[0, 1, 2].map((i) => (
            <div className="admin-skeleton" key={i} />
          ))}
        </div>
      ) : null}

      {!loading && visible.length === 0 ? (
        <div className="admin-empty">
          <h2>{orders.length === 0 ? 'No orders yet' : 'Nothing matches'}</h2>
          <p>
            {orders.length === 0
              ? 'New pickup orders will appear here automatically. Leave this screen open behind the counter.'
              : 'Try a different status filter, or clear the search.'}
          </p>
          {orders.length > 0 ? (
            <button
              type="button"
              className="admin-btn admin-btn-quiet"
              onClick={() => {
                setFilter('all')
                setQuery('')
              }}
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="admin-grid">
        {visible.map((order) => (
          <OrderCard
            key={order.reference}
            order={order}
            onStatus={setStatus}
            busy={busyRefs.has(order.reference)}
            now={now}
            isNew={newRefs.has(order.reference)}
          />
        ))}
      </div>

      <footer className="admin-foot">
        <span>
          {visible.length} of {orders.length} orders shown
        </span>
        <a href="#/" className="admin-foot-link">
          Back to the public site
        </a>
      </footer>
    </div>
  )
}
