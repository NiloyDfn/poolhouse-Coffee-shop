import { useMemo, useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { SITE } from '../data/site.js'
import { getOpenStatus } from '../lib/time.js'
import { useReducedMotion } from '../lib/useMotion.js'
import { Bag, ArrowUpRight, Stars } from './ui/Icons.jsx'
import FloatingCup from './ui/FloatingCup.jsx'
import PoolWater from './ui/PoolWater.jsx'

/**
 * Hero: the cafe's own "get poolside" line painted on the floor of a pool,
 * with one of its blue cups drifting over it.
 */
export default function Hero({ onOrder }) {
  const rootRef = useRef(null)
  const signRef = useRef(null)
  const cupRef = useRef(null)
  const reduced = useReducedMotion()
  const status = useMemo(() => getOpenStatus(), [])

  useGSAP(
    () => {
      if (reduced) return
      gsap.from('.hero-panel', { y: 46, opacity: 0, duration: 1.1, ease: 'expo.out', delay: 0.5 })
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <section className="hero" id="top" ref={rootRef}>
      <PoolWater signRef={signRef} floatRef={cupRef} still={reduced} />

      <div className="wrap hero-inner">
        <h1 className="hero-sign" ref={signRef}>
          <span>Get</span> <span>poolside</span>
        </h1>
        <FloatingCup ref={cupRef} />

        <div className="hero-panel glass">
          <div>
            <p className="hero-lede">
              Coffee under the Melbourne City Baths, at the Swanston Street end of Franklin Street.
            </p>
            <div className="hero-cta">
              <button className="btn btn-order" type="button" onClick={onOrder}>
                <Bag />
                Order now
              </button>
              <a className="btn btn-primary" href={SITE.links.directions} target="_blank" rel="noopener">
                Get directions
                <ArrowUpRight />
              </a>
            </div>
          </div>

          <div className="hero-facts">
            <p className={`status-pill${status.isOpen ? '' : ' closed-state'}`}>
              <span className="status-dot" aria-hidden="true" />
              {status.label}
            </p>
            <p>
              Monday to Thursday, 7am to 3pm
              <br />
              Friday, 7am to 2pm
            </p>
            <a className="hero-rating" href={SITE.links.reviews} target="_blank" rel="noopener">
              <Stars label={`Rated ${SITE.rating} out of 5 on Google`} />
              {SITE.rating} from {SITE.reviewCount} Google reviews
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
