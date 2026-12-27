import { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

import Header from './components/Header.jsx'
import MobileMenu from './components/MobileMenu.jsx'
import DemoBar from './components/DemoBar.jsx'
import Hero from './components/Hero.jsx'
import PhotoStrip from './components/PhotoStrip.jsx'
import GalleryPage from './components/GalleryPage.jsx'
import About from './components/About.jsx'
import Services from './components/Services.jsx'
import OpeningHours from './components/OpeningHours.jsx'
import Location from './components/Location.jsx'
import Contact from './components/Contact.jsx'
import Footer from './components/Footer.jsx'
import OrderFab from './components/OrderFab.jsx'
import OrderModal from './components/order/OrderModal.jsx'

import { useCart } from './lib/useCart.js'
import { useReducedMotion } from './lib/useMotion.js'
import { scrollToId } from './lib/utils.js'

gsap.registerPlugin(ScrollTrigger, useGSAP)

export default function App({ page = 'home' }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [orderOpen, setOrderOpen] = useState(false)
  const cart = useCart()
  const reduced = useReducedMotion()

  // Flag the document so the CSS reveal fallback stands down once GSAP is live.
  useEffect(() => {
    if (!reduced) document.documentElement.classList.add('gsap-on')
    else document.documentElement.classList.remove('gsap-on')
  }, [reduced])

  // Recalculate trigger positions once fonts and images have settled.
  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh()
    window.addEventListener('load', refresh)
    const timer = setTimeout(refresh, 600)
    return () => {
      window.removeEventListener('load', refresh)
      clearTimeout(timer)
    }
  }, [])

  // A new page starts at the top, unless the address names a section on it.
  const shown = useRef(null)
  useEffect(() => {
    const first = shown.current === null
    shown.current = page
    const { hash } = window.location
    if (page === 'home' && /^#[a-z]/i.test(hash)) scrollToId(hash, { reduced: true })
    else if (!first) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [page])

  const openOrder = useCallback(() => {
    setMenuOpen(false)
    setOrderOpen(true)
  }, [])

  const closeOrder = useCallback(() => setOrderOpen(false), [])

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      <DemoBar />

      <Header
        onOrder={openOrder}
        onOpenMenu={() => setMenuOpen(true)}
        menuOpen={menuOpen}
      />

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} onOrder={openOrder} />

      <main id="main">
        {page === 'gallery' ? (
          <GalleryPage onOrder={openOrder} />
        ) : (
          <>
            <Hero onOrder={openOrder} />
            <PhotoStrip />
            <About />
            <Services />
            <OpeningHours />
            <Location />
            <Contact />
          </>
        )}
      </main>

      <Footer />

      <OrderFab count={cart.count} onOrder={openOrder} />

      <OrderModal open={orderOpen} onClose={closeOrder} cart={cart} />
    </>
  )
}
