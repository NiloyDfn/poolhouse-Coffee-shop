import { useEffect, useRef } from 'react'
import { SITE, NAV_LINKS } from '../data/site.js'
import { followLink } from '../lib/router.js'
import { useReducedMotion } from '../lib/useMotion.js'

/**
 * Full-screen mobile navigation. Focus moves to the close button on open and
 * returns to the trigger on close; Escape closes it.
 */
export default function MobileMenu({ open, onClose, onOrder }) {
  const closeRef = useRef(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!open) return undefined
    const timer = setTimeout(() => closeRef.current?.focus(), 60)
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const handleNav = (event, href) => {
    event.preventDefault()
    onClose()
    // Let the panel start closing before scrolling.
    setTimeout(() => followLink(href, { reduced }), 10)
  }

  return (
    <div
      className={`mobile-menu${open ? ' open' : ''}`}
      id="mobileMenu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      aria-hidden={!open}
    >
      <button ref={closeRef} className="close" type="button" aria-label="Close menu" onClick={onClose}>
        &times;
      </button>
      {NAV_LINKS.map((link) => (
        <a key={link.href} href={link.href} onClick={(e) => handleNav(e, link.href)} tabIndex={open ? 0 : -1}>
          {link.label}
        </a>
      ))}
      <button className="mm-order" type="button" onClick={onOrder} tabIndex={open ? 0 : -1}>
        Order now
      </button>
      <a className="mm-staff" href="#/admin" onClick={onClose} tabIndex={open ? 0 : -1}>
        Staff login
      </a>
      <span className="mm-foot">{SITE.address.short}</span>
    </div>
  )
}
