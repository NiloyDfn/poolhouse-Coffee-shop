import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { CONTACT_CELLS, SITE } from '../data/site.js'
import { Icon, Stars } from './ui/Icons.jsx'
import { useReducedMotion } from '../lib/useMotion.js'
import Atmos from './ui/Atmos.jsx'

/**
 * Contact: four large clickable cells plus the rating card.
 */
export default function Contact() {
  const rootRef = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      gsap.fromTo(
        '.contact-grid',
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.contact-grid', start: 'top 88%', once: true },
        },
      )

      gsap.from('.contact-cell', {
        y: 30,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        stagger: 0.09,
        scrollTrigger: { trigger: '.contact-grid', start: 'top 85%', once: true },
      })

      gsap.fromTo(
        '.rating-card',
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.rating-card', start: 'top 92%', once: true },
        },
      )
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <section className="sec sec-cream" id="contact" ref={rootRef}>
      <Atmos />
      <div className="wrap">
        <div className="sec-head">
          <h2>Say hello</h2>
          <p>The phone is fastest while the cafe is open. Email works any time.</p>
        </div>

        <div className="contact-grid">
          {CONTACT_CELLS.map((cell) => (
            <a
              className="contact-cell"
              key={cell.label}
              href={cell.href}
              {...(cell.external ? { target: '_blank', rel: 'noopener' } : {})}
            >
              <span className="cell-label">
                <Icon name={cell.icon} />
                {cell.label}
              </span>
              <span className="cell-value">{cell.value}</span>
              <span className="cell-meta">{cell.meta}</span>
              <span className="arrow">{cell.arrow}</span>
            </a>
          ))}
        </div>

        <div className="rating-card">
          <div className="rating-score">{SITE.rating}</div>
          <div className="rating-meta">
            <Stars label={`Rated ${SITE.rating} out of 5`} />
            <p>
              {SITE.rating} out of 5 on Google, from {SITE.reviewCount} reviews
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
