import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { SITE, NAV_LINKS } from '../data/site.js'
import { followLink } from '../lib/router.js'
import { useScrolled, useReducedMotion } from '../lib/useMotion.js'

/**
 * Sticky header. Transparent over the hero, solid once scrolled.
 * The GSAP nudge on state change is skipped for reduced-motion users.
 */
export default function Header({ onOrder, onOpenMenu, menuOpen }) {
  const headRef = useRef(null)
  const scrolled = useScrolled(40)
  const reduced = useReducedMotion()
  const prevScrolled = useRef(scrolled)

  useGSAP(
    () => {
      if (reduced) return
      if (prevScrolled.current === scrolled) return
      prevScrolled.current = scrolled
      gsap.fromTo(headRef.current, { y: scrolled ? -6 : 0 }, { y: 0, duration: 0.45, ease: 'power2.out' })
    },
    { dependencies: [scrolled, reduced] },
  )

  const handleNav = (event, href) => {
    event.preventDefault()
    followLink(href, { reduced })
  }

  return (
    <header ref={headRef} className={`site-head${scrolled ? ' scrolled' : ''}`} id="siteHead">
      <div className="wrap head-inner">
        <a
          href="#top"
          className="brand"
          aria-label={`${SITE.name} — home`}
          onClick={(e) => handleNav(e, '#top')}
        >
          <span className="brand-mark" aria-hidden="true">
            P
          </span>
          <span>
            <span className="brand-name">{SITE.shortName}</span>
            <span className="brand-sub">{SITE.brandSub}</span>
          </span>
        </a>

        <nav className="nav" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} onClick={(e) => handleNav(e, link.href)}>
              {link.label}
            </a>
          ))}
        </nav>

        <button className="nav-cta" type="button" onClick={onOrder}>
          Order now
        </button>

        <button
          className="burger"
          type="button"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="mobileMenu"
          onClick={onOpenMenu}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </header>
  )
}
