import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { SITE } from '../data/site.js'
import { useReducedMotion } from '../lib/useMotion.js'
import Atmos from './ui/Atmos.jsx'

const FIGURES = [
  { value: 4.3, decimals: 1, suffix: '', label: 'Google rating' },
  { value: 7, decimals: 0, suffix: 'am', label: 'Doors open' },
  { value: 6, decimals: 0, suffix: '', label: 'Franklin Street' },
  { value: 9, decimals: 0, suffix: '', label: 'Reviews & counting' },
]

/**
 * About section: copy, stat counters that count up on scroll, and a two-image
 * composition with parallax on the main shot.
 */
export default function About() {
  const rootRef = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      gsap.fromTo(
        '.about-copy',
        { y: 34, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.about-copy', start: 'top 88%', once: true },
        },
      )

      gsap.fromTo(
        '.about-media',
        { y: 34, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.about-media', start: 'top 88%', once: true },
        },
      )

      gsap.from('.about-figures .fig', {
        y: 20,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        stagger: 0.08,
        scrollTrigger: { trigger: '.about-figures', start: 'top 85%', once: true },
      })

      // Stat counters
      gsap.utils.toArray('.fig b[data-count]').forEach((el) => {
        const end = parseFloat(el.dataset.count)
        const dec = parseInt(el.dataset.decimals || '0', 10)
        const suffix = el.dataset.suffix || ''
        const obj = { v: 0 }

        gsap.to(obj, {
          v: end,
          duration: 1.5,
          ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          onUpdate: () => {
            el.textContent = obj.v.toFixed(dec) + suffix
          },
          onComplete: () => {
            el.textContent = end.toFixed(dec) + suffix
          },
        })
      })

      // Image parallax
      gsap.fromTo(
        '.about-media .shot-main',
        { yPercent: -4 },
        {
          yPercent: 4,
          ease: 'none',
          scrollTrigger: { trigger: '.about-media', start: 'top bottom', end: 'bottom top', scrub: true },
        },
      )

      gsap.from('.about-media .shot-inset', {
        scale: 0.86,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.about-media', start: 'top 82%', once: true },
      })
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <section className="sec" id="about" ref={rootRef}>
      <Atmos />
      <div className="wrap about-grid">
        <div className="about-copy">
          <p className="eyebrow">The cafe</p>
          <p className="lead">
            Poolhouse is the kind of place that earns a regular. Small room, honest coffee, and a
            team that remembers how you take it.
          </p>
          <p style={{ marginTop: 22 }}>
            We sit on Franklin Street, a short walk from the Queen Victoria Market and the top end of
            the CBD — close enough to the offices, far enough from the rush. The focus is simple:
            carefully sourced beans, dialled-in daily, and milk textured properly every time.
          </p>
          <p>
            The menu stays deliberately short. Espresso and filter, the usual espresso-based drinks
            done well, and a rotating single origin for anyone who wants to taste something
            different. Pair it with something small from the counter and you have the version of a
            morning that actually works.
          </p>

          <div className="about-figures">
            {FIGURES.map((fig) => (
              <div className="fig" key={fig.label}>
                <b data-count={fig.value} data-decimals={fig.decimals} data-suffix={fig.suffix}>
                  {fig.value.toFixed(fig.decimals) + fig.suffix}
                </b>
                <span>{fig.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="about-media">
          <img
            className="shot-main"
            src="images/latte.jpg"
            alt="Milk being poured into a flat white to form latte art"
          />
          <img
            className="shot-inset"
            src="images/pastries.webp"
            alt="Fresh pastries on the counter at Poolhouse Coffee"
          />
        </div>
      </div>
    </section>
  )
}
