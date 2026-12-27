import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { SITE } from '../data/site.js'
import { useReducedMotion } from '../lib/useMotion.js'
import { ABOUT_POST } from '../data/gallery.js'
import { useNear } from '../lib/useMotion.js'
import InstagramPost from './InstagramPost.jsx'
import Atmos from './ui/Atmos.jsx'

const FIGURES = [
  { value: SITE.rating, decimals: 1, suffix: '', label: 'On Google' },
  { value: SITE.reviewCount, decimals: 0, suffix: '', label: 'Google reviews' },
  { value: 7, decimals: 0, suffix: 'am', label: 'Doors open' },
  { value: 80, decimals: 0, suffix: ' m', label: 'To State Library Station' },
]

/**
 * About section: copy, stat counters that count up on scroll, and one of the
 * cafe's own photos.
 */
export default function About() {
  const rootRef = useRef(null)
  const near = useNear(rootRef, '500px')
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

    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <section className="sec" id="about" ref={rootRef}>
      <Atmos />
      <div className="wrap about-grid">
        <div className="about-copy">
          <h2 className="lead">
            Under the Melbourne City Baths there is a marble counter, a stack of blue cups and a
            light that glows like the deep end.
          </h2>
          <p>
            Poolhouse Coffee sits below the pool, where Franklin Street meets Swanston Street. State
            Library Station is about a minute away, and RMIT is just next door.
          </p>
          <p>
            Come by for a quick flat white before work or class, or take a seat by the plants and
            stay for a toastie.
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

        <div className="about-media glass">
          <InstagramPost post={ABOUT_POST} load={near} />
        </div>
      </div>
    </section>
  )
}
