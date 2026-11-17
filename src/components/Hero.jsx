import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { SITE } from '../data/site.js'
import { Stars, Bag, ArrowUpRight, Phone } from './ui/Icons.jsx'
import { useReducedMotion } from '../lib/useMotion.js'

/**
 * Hero: staggered headline reveal, badge pop + float, image parallax and a
 * content drift on scroll. Everything is skipped for reduced-motion users.
 */
export default function Hero({ onOrder }) {
  const rootRef = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })

      tl.from('.hero-badge', { y: 18, opacity: 0, scale: 0.94, duration: 0.7 })
        .from('.hero h1 .line', { yPercent: 110, opacity: 0, duration: 1.05, stagger: 0.12 }, '-=0.35')
        .from('.hero-lede', { y: 22, opacity: 0, duration: 0.8 }, '-=0.6')
        .from('.hero-cta .btn', { y: 18, opacity: 0, duration: 0.6, stagger: 0.08 }, '-=0.5')
        .from('.hero-meta > div', { y: 16, opacity: 0, duration: 0.6, stagger: 0.09 }, '-=0.4')

      gsap.from('.hero-badge .stars svg', {
        scale: 0,
        rotate: -35,
        opacity: 0,
        duration: 0.5,
        stagger: 0.06,
        ease: 'back.out(2.4)',
        delay: 0.35,
      })

      gsap.to('.hero-badge', {
        y: -5,
        duration: 2.6,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        delay: 1.4,
      })

      // `useGSAP` scopes every selector to rootRef, and rootRef IS the .hero
      // section — so `trigger: '.hero'` resolved to nothing and these two
      // parallax triggers never fired. Use the element itself.
      const heroEl = rootRef.current

      gsap.to('.hero-bg img', {
        yPercent: 12,
        ease: 'none',
        scrollTrigger: { trigger: heroEl, start: 'top top', end: 'bottom top', scrub: true },
      })

      gsap.to('.hero-inner', {
        y: -60,
        opacity: 0.35,
        ease: 'none',
        scrollTrigger: { trigger: heroEl, start: 'top top', end: 'bottom top', scrub: true },
      })
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <section className="hero" id="top" ref={rootRef}>
      <div className="hero-bg">
        <img
          src="images/hero.jpg"
          alt="Warm, light-filled interior of Poolhouse Coffee with timber seating"
          fetchpriority="high"
        />
      </div>

      <div className="wrap hero-inner">
        <div className="hero-badge">
          <Stars label={`Rated ${SITE.rating} out of 5`} />
          <span>
            <b>{SITE.rating}</b> / 5 &nbsp;·&nbsp; {SITE.reviewCount} reviews &nbsp;·&nbsp; {SITE.category}
          </span>
        </div>

        <h1>
          <span className="line">Good coffee,</span>
          <span className="line">
            right where the <em>city</em> starts.
          </span>
        </h1>

        <p className="hero-lede">
          A small, considered cafe on Franklin Street — pulling espresso for the early crowd, the
          meeting-before-the-meeting, and anyone who just needs a proper flat white.
        </p>

        <div className="hero-cta">
          <button className="btn btn-order" type="button" onClick={onOrder}>
            <Bag />
            Order now
          </button>
          <a className="btn btn-ghost" href={SITE.links.directions} target="_blank" rel="noopener">
            Get directions
            <ArrowUpRight />
          </a>
          <a className="btn btn-ghost" href={SITE.phoneHref}>
            <Phone />
            {SITE.phone}
          </a>
        </div>

        <dl className="hero-meta">
          <div>
            <dt>Address</dt>
            <dd>
              {SITE.address.street}
              <br />
              {SITE.address.city}
            </dd>
          </div>
          <div>
            <dt>Weekdays</dt>
            <dd>
              Mon – Thu · 7am – 3pm
              <br />
              Fri · 7am – 2pm
            </dd>
          </div>
          <div>
            <dt>Weekend</dt>
            <dd>Closed Saturday &amp; Sunday</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
