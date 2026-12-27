import { useMemo, useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { HOURS_ROWS, SITE } from '../data/site.js'
import { closureLabel, getOpenStatus, melbourneNow } from '../lib/time.js'
import { Pin, Phone } from './ui/Icons.jsx'
import { useReducedMotion } from '../lib/useMotion.js'
import Atmos from './ui/Atmos.jsx'

/**
 * Opening hours: live open/closed pill computed in Melbourne time, today's row
 * highlighted, and rows that slide in on scroll.
 */
export default function OpeningHours() {
  const rootRef = useRef(null)
  const reduced = useReducedMotion()

  // Computed once per mount — the pill reflects the moment the page loaded.
  const { today, status } = useMemo(() => {
    const now = melbourneNow()
    // No row is "today" while the cafe is on holiday.
    return { today: closureLabel() ? null : now.day, status: getOpenStatus(now) }
  }, [])

  useGSAP(
    () => {
      if (reduced) return

      gsap.fromTo(
        '.hours-grid .sec-head, .hours-grid > div > .status-pill',
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          ease: 'power3.out',
          stagger: 0.08,
          scrollTrigger: { trigger: '.hours-grid', start: 'top 88%', once: true },
        },
      )

      gsap.from('.hours-row', {
        x: -26,
        opacity: 0,
        duration: 0.6,
        ease: 'power2.out',
        stagger: 0.07,
        scrollTrigger: { trigger: '.hours-list', start: 'top 86%', once: true },
      })

      gsap.fromTo(
        '.hours-aside',
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.hours-aside', start: 'top 88%', once: true },
        },
      )
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <section className="sec sec-cream" id="hours" ref={rootRef}>
      <Atmos />
      <div className="wrap">
        <div className="sec-head">
          <h2>Open early on weekdays</h2>
          <p>
            From 7am, Monday to Friday. We close at 3pm, or 2pm on a Friday, and take the weekend off.
          </p>
        </div>

        <div className="hours-grid">
          <div>
            <div className={`status-pill${status.isOpen ? '' : ' closed-state'}`}>
              <span className="status-dot" aria-hidden="true" />
              <span>{status.label}</span>
            </div>

            <div className="hours-list" role="table" aria-label="Opening hours">
              {HOURS_ROWS.map((row) => (
                <div
                  className={`hours-row${row.day === today ? ' today' : ''}`}
                  role="row"
                  key={row.name}
                >
                  <span className="day" role="cell">
                    {row.name}
                  </span>
                  <span className={`time${row.closed ? ' closed' : ''}`} role="cell">
                    {row.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="hours-note">
              <p>
                <strong>Public holidays:</strong> hours can change. Give us a call on{' '}
                <a href={SITE.phoneHref}>{SITE.phone}</a> before you make the trip and we will let
                you know.
              </p>
            </div>
          </div>

          <aside className="hours-aside">
            <h3>Planning a visit?</h3>
            <p>
              Coming with a group, or need step-free access? There are stairs on the way in, so call
              ahead and ask.
            </p>
            <p>
              The closest train stop is State Library Station, about 80 metres from the baths. Trams
              run along Swanston Street.
            </p>
            <div className="cta-line">
              <a className="link-line" href={SITE.links.directions} target="_blank" rel="noopener">
                <Pin />
                Get directions to Franklin St
              </a>
              <a className="link-line" href={SITE.phoneHref}>
                <Phone />
                Call the cafe
              </a>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
