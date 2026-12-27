import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { DEMO, SITE } from '../data/site.js'
import { Lock } from './ui/Icons.jsx'
import { useReducedMotion } from '../lib/useMotion.js'

/**
 * Footer: four boxes (the cafe, visit, hours, follow) and a staggered reveal.
 */
export default function Footer() {
  const rootRef = useRef(null)
  const reduced = useReducedMotion()
  const year = new Date().getFullYear()

  useGSAP(
    () => {
      if (reduced) return

      gsap.from('.foot-top > div', {
        y: 24,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        stagger: 0.1,
        scrollTrigger: { trigger: '.foot-top', start: 'top 92%', once: true },
      })

      gsap.from('.foot-bottom', {
        opacity: 0,
        y: 14,
        duration: 0.7,
        scrollTrigger: { trigger: '.foot-bottom', start: 'top 95%', once: true },
      })
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <footer className="site-foot" ref={rootRef}>
      <div className="wrap">
        <div className="foot-top">
          <div>
            <div className="foot-brand">
              <span className="brand-mark" aria-hidden="true">
                P
              </span>
              <span className="brand-name" style={{ color: 'var(--milk)' }}>
                {SITE.name}
              </span>
            </div>
            <p>
              Coffee under the Melbourne City Baths, weekdays from 7am.
            </p>
          </div>

          <div className="foot-col">
            <h4>Visit</h4>
            <ul>
              <li>
                {SITE.address.street}
                <br />
                {SITE.address.city}
              </li>
              <li>
                <a href={SITE.phoneHref}>{SITE.phone}</a>
              </li>
              <li>
                <a href={SITE.links.directions} target="_blank" rel="noopener">
                  Get directions
                </a>
              </li>
            </ul>
          </div>

          <div className="foot-col">
            <h4>Hours</h4>
            <ul>
              <li>Mon to Thu, 7am to 3pm</li>
              <li>Fri, 7am to 2pm</li>
              <li>Weekends closed</li>
            </ul>
          </div>

          <div className="foot-col">
            <h4>Follow</h4>
            <ul>
              <li>
                <a href="#/gallery">Photo gallery</a>
              </li>
              <li>
                <a href={SITE.links.instagram} target="_blank" rel="noopener">
                  Instagram
                </a>
              </li>
              <li>
                <a href={SITE.links.facebook} target="_blank" rel="noopener">
                  Facebook
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="foot-bottom">
          <span>
            {DEMO
              ? `Concept by Niloy, not an official site. Photos belong to ${SITE.name} and load from its Instagram.`
              : `© ${year} ${SITE.name}, Melbourne`}
          </span>
          <a className="foot-staff" href="#/admin">
            <Lock />
            Staff login
          </a>
        </div>
      </div>
    </footer>
  )
}
