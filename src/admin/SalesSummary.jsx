import { useCallback, useEffect, useRef, useState } from 'react'
import { getSummary } from '../lib/adminApi.js'
import { money } from '../lib/utils.js'

const RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
]

const STATUS_ROWS = [
  { id: 'received', label: 'New' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'collected', label: 'Collected' },
  { id: 'cancelled', label: 'Cancelled' },
]

/**
 * Daily sales summary.
 *
 * Every figure comes from GET /api/admin/summary — the board never aggregates
 * client-side, so the numbers are the same on every device and cannot drift
 * from what the server actually stored. Days are Melbourne calendar days, and
 * cancelled orders are counted in the breakdown but excluded from revenue.
 */
export default function SalesSummary({ token, version = 0, onAuthError }) {
  const [range, setRange] = useState('today')
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const abortRef = useRef(null)

  const load = useCallback(async () => {
    if (!token) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    try {
      const payload = await getSummary({ token, range, signal: controller.signal })
      setSummary(payload.summary)
      setError(null)
    } catch (err) {
      if (err.name === 'AbortError') return
      if (err.status === 401) {
        onAuthError?.()
        return
      }
      setError(err.message || 'Could not load the sales summary.')
    } finally {
      setLoading(false)
    }
  }, [token, range, onAuthError])

  // Refetch on range change, and whenever the board syncs (so the figures
  // track the order list without a second timer of their own).
  useEffect(() => {
    load()
    return () => abortRef.current?.abort()
  }, [load, version])

  const maxDayRevenue = summary?.byDay?.length
    ? Math.max(...summary.byDay.map((d) => d.revenue), 1)
    : 1

  return (
    <section className="admin-summary" aria-labelledby="sales-summary-title">
      <div className="admin-summary-head">
        <h2 className="admin-summary-title" id="sales-summary-title">
          Sales
          {summary ? (
            <span className="admin-summary-range-label">
              {summary.range.id === '7d'
                ? `${summary.range.from} → ${summary.range.to}`
                : summary.range.to}
            </span>
          ) : null}
        </h2>

        <div className="admin-range" role="group" aria-label="Sales summary period">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`admin-range-btn${range === r.id ? ' is-active' : ''}`}
              onClick={() => setRange(r.id)}
              aria-pressed={range === r.id}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="admin-summary-error" role="alert">
          <span>{error}</span>
          <button type="button" className="admin-btn admin-btn-quiet" onClick={load}>
            Try again
          </button>
        </p>
      ) : null}

      {loading && !summary ? (
        <p className="admin-summary-loading" aria-busy="true">
          Loading sales…
        </p>
      ) : null}

      {summary ? (
        <>
          <div className="admin-summary-figures">
            <div className="admin-figure">
              <span className="admin-figure-num">{money(summary.revenue)}</span>
              <span className="admin-figure-label">Revenue</span>
            </div>
            <div className="admin-figure">
              <span className="admin-figure-num">{summary.orders}</span>
              <span className="admin-figure-label">
                {summary.orders === 1 ? 'Order' : 'Orders'}
              </span>
            </div>
            <div className="admin-figure">
              <span className="admin-figure-num">{money(summary.avgOrderValue)}</span>
              <span className="admin-figure-label">Avg order</span>
            </div>
            <div className="admin-figure">
              <span className="admin-figure-num">{summary.itemsSold}</span>
              <span className="admin-figure-label">Items sold</span>
            </div>
          </div>

          <div className="admin-summary-cols">
            <div>
              <h3 className="admin-summary-sub">Top items</h3>
              {summary.topItems.length === 0 ? (
                <p className="admin-top-empty">Nothing sold in this period yet.</p>
              ) : (
                <ul className="admin-top-items">
                  {summary.topItems.slice(0, 6).map((item) => (
                    <li key={item.id}>
                      <span className="admin-top-qty">{item.qty}×</span>
                      <span className="admin-top-name">{item.name}</span>
                      <span className="admin-top-rev">{money(item.revenue)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="admin-summary-sub">By status</h3>
              <ul className="admin-status-breakdown">
                {STATUS_ROWS.map((row) => {
                  const count = summary.byStatus?.[row.id] ?? 0
                  return (
                    <li
                      key={row.id}
                      className={[
                        count === 0 ? 'is-zero' : '',
                        row.id === 'cancelled' ? 'is-cancelled' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <span>{row.label}</span>
                      <span className="admin-status-count">{count}</span>
                    </li>
                  )
                })}
              </ul>
              {summary.cancelled > 0 ? (
                <p className="admin-top-empty" style={{ marginTop: '8px' }}>
                  Cancelled orders are excluded from revenue.
                </p>
              ) : null}
            </div>
          </div>

          {summary.range.id === '7d' && summary.byDay.length > 1 ? (
            <div className="admin-byday" aria-label="Revenue by day">
              {summary.byDay.map((day) => (
                <div className="admin-byday-col" key={day.day}>
                  <span className="admin-byday-value">
                    {day.revenue > 0 ? money(day.revenue) : '—'}
                  </span>
                  <span
                    className="admin-byday-bar"
                    style={{ height: `${Math.max(3, (day.revenue / maxDayRevenue) * 46)}px` }}
                    aria-hidden="true"
                  />
                  <span className="admin-byday-label">{day.label}</span>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  )
}
