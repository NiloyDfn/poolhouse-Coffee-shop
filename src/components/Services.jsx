import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { SERVICES } from '../data/site.js'
import { useReducedMotion } from '../lib/useMotion.js'
import Atmos from './ui/Atmos.jsx'

/**
 * "On the counter" — six cards on the dark band, with a staggered reveal
 * and a cursor-following 3D tilt on fine-pointer devices.
 */
export default function Services() {
  const rootRef = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return

      gsap.fromTo(
        '.sec-head',
        { y: 34, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.sec-head', start: 'top 88%', once: true },
        },
      )

      gsap.from('.menu-card', {
        y: 30,
        opacity: 0,
        duration: 0.75,
        ease: 'power3.out',
        stagger: 0.09,
        scrollTrigger: { trigger: '.menu-grid', start: 'top 85%', once: true },
      })

      // 3D tilt — desktop pointers only.
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

      const cards = gsap.utils.toArray('.menu-card')
      const cleanups = []

      cards.forEach((card) => {
        const rx = gsap.quickTo(card, 'rotationX', { duration: 0.4, ease: 'power2.out' })
        const ry = gsap.quickTo(card, 'rotationY', { duration: 0.4, ease: 'power2.out' })
        const ty = gsap.quickTo(card, 'y', { duration: 0.4, ease: 'power2.out' })
        gsap.set(card, { transformPerspective: 900 })

        const onMove = (e) => {
          const r = card.getBoundingClientRect()
          const px = (e.clientX - r.left) / r.width - 0.5
          const py = (e.clientY - r.top) / r.height - 0.5
          ry(px * 7)
          rx(-py * 7)
          ty(-4)
        }
        const onLeave = () => {
          rx(0)
          ry(0)
          ty(0)
        }

        card.addEventListener('mousemove', onMove)
        card.addEventListener('mouseleave', onLeave)
        cleanups.push(() => {
          card.removeEventListener('mousemove', onMove)
          card.removeEventListener('mouseleave', onLeave)
        })
      })

      return () => cleanups.forEach((fn) => fn())
    },
    { scope: rootRef, dependencies: [reduced] },
  )

  return (
    <section className="sec sec-dark" id="menu" ref={rootRef}>
      <Atmos />
      <div className="wrap">
        <div className="sec-head" style={{ marginBottom: 0 }}>
          <h2>On the counter</h2>
          <p>
            Taken from what the cafe posts on Instagram. The full menu and prices go here once the
            cafe has confirmed them.
          </p>
        </div>

        <div className="menu-grid" style={{ marginTop: 48 }}>
          {SERVICES.map((service) => (
            <article className="menu-card" key={service.title}>
              <h3>{service.title}</h3>
              <p>{service.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
