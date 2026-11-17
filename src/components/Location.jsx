import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { LOCATION_FACTS, SITE } from '../data/site.js'
import { Icon, ArrowUpRight, Pin, Send } from './ui/Icons.jsx'
import { useReducedMotion } from '../lib/useMotion.js'
import Atmos from './ui/Atmos.jsx'

/**
 * Location: address, getting-here facts, and a photo card with the directions
 * link. The card image drifts on scroll.
 */
export default function Location() {
  const rootRef = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      gsap.fromTo(
        '.loc-copy',
        { y: 34, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.loc-copy', start: 'top 88%', once: true },
        },
      )

      gsap.from('.loc-fact', {
        x: -18,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        stagger: 0.1,
        scrollTrigger: { trigger: '.loc-facts', start: 'top 85%', once: true },
      })

      gsap.fromTo(
        '.map-card',
        { y: 34, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.map-card', start: 'top 88%', once: true },
        },
      )

      gsap.fromTo(
        '.map-card img',
        { yPercent: -4 },
        {
          yPercent: 4,
          ease: 'none',
          scrollTrigger: { trigger: '.map-card', start: 'top bottom', end: 'bottom top', scrub: true },
        },
      )
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <section className="sec" id="visit" ref={rootRef}>
      <Atmos />
      <div className="wrap">
        <div className="loc-grid">
          <div className="loc-copy">
            <p className="eyebrow">Find us</p>
            <h2>On Franklin Street, top end of the CBD.</h2>
            <p className="addr">
              {SITE.address.line1}
              <br />
              {SITE.address.line2}
              <br />
              {SITE.address.line3}
            </p>
            <p className="addr-sub">{SITE.address.short}</p>

            <div className="loc-facts">
              {LOCATION_FACTS.map((fact) => (
                <div className="loc-fact" key={fact.title}>
                  <Icon name={fact.icon} />
                  <div>
                    <strong>{fact.title}</strong>
                    <span>{fact.body}</span>
                  </div>
                </div>
              ))}
            </div>

            <a
              className="btn btn-primary"
              style={{ background: 'var(--espresso)', color: 'var(--cream)' }}
              href={SITE.links.directions}
              target="_blank"
              rel="noopener"
            >
              Open in maps
              <ArrowUpRight />
            </a>
          </div>

          <div className="map-card">
            <img src="images/interior.jpg" alt="Seating area inside Poolhouse Coffee" />
            <div className="map-body">
              <div className="map-pin" aria-hidden="true">
                <Pin />
              </div>
              <h3>{SITE.name}</h3>
              <p>
                {SITE.address.short}
                <br />
                Mon–Thu 7am–3pm · Fri 7am–2pm
              </p>
              <a className="map-btn" href={SITE.links.directions} target="_blank" rel="noopener">
                <Send />
                Directions
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
