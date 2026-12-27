import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { POSTS, PROFILE_URL } from '../data/gallery.js'
import { useNear, useReducedMotion } from '../lib/useMotion.js'
import InstagramPost from './InstagramPost.jsx'
import PoolWater from './ui/PoolWater.jsx'
import { ArrowUpRight, Bag } from './ui/Icons.jsx'

const FLOOR_METRES = 3.5

function DiveCard({ post }) {
  const ref = useRef(null)
  const near = useNear(ref, '700px')
  return (
    <li className="dive-card glass" ref={ref}>
      <InstagramPost post={post} load={near} />
    </li>
  )
}

/**
 * Every photo and video. Scrolling is a dive: the water gets deeper and
 * darker, a gauge counts the metres, and the photos float up past you.
 */
export default function GalleryPage({ onOrder }) {
  const rootRef = useRef(null)
  const depthRef = useRef(0)
  const [metres, setMetres] = useState(0)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: rootRef.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => {
          depthRef.current = progress
          rootRef.current.style.setProperty('--depth', progress.toFixed(3))
          setMetres(Math.round(progress * FLOOR_METRES * 10) / 10)
        },
      })
      if (reduced) return

      gsap.utils.toArray('.dive-card').forEach((card, i) => {
        const lean = i % 2 ? 1 : -1
        gsap.fromTo(
          card,
          { y: 150 + (i % 3) * 50, rotation: lean * 4.5, scale: 0.94 },
          {
            y: -30 - (i % 3) * 26,
            rotation: lean * -0.6,
            scale: 1,
            ease: 'power1.out',
            scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom 35%', scrub: 0.9 },
          },
        )
      })
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  // Posts change height once they arrive, which moves everything below them.
  useEffect(() => {
    let timer
    const resizer = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(() => ScrollTrigger.refresh(), 200)
    })
    resizer.observe(rootRef.current)
    return () => {
      clearTimeout(timer)
      resizer.disconnect()
    }
  }, [])

  return (
    <div className="dive" ref={rootRef}>
      <div className="dive-water" aria-hidden="true">
        <PoolWater depthRef={depthRef} still={reduced} />
      </div>

      <p className="gauge" aria-hidden="true">
        <span className="gauge-tube">
          <i />
        </span>
        <b>{metres.toFixed(1)} m</b>
      </p>

      <header className="wrap dive-head">
        <h1>Dive in</h1>
        <p>
          Every photo and video we picked from{' '}
          <a href={PROFILE_URL} target="_blank" rel="noopener">
            @poolhousecoffee
          </a>
          . Keep scrolling, it gets deeper.
        </p>
      </header>

      <ul className="wrap dive-grid">
        {POSTS.map((post) => (
          <DiveCard key={post.code} post={post} />
        ))}
      </ul>

      <footer className="wrap dive-end">
        <h2>That is the bottom of the pool</h2>
        <div className="hero-cta">
          <button className="btn btn-order" type="button" onClick={onOrder}>
            <Bag />
            Come up for a coffee
          </button>
          <a className="btn btn-ghost" href={PROFILE_URL} target="_blank" rel="noopener">
            More on Instagram
            <ArrowUpRight />
          </a>
        </div>
      </footer>
    </div>
  )
}
