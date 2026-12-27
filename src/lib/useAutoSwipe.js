import { useCallback, useEffect, useRef, useState } from 'react'

const HOLD_AFTER_SWIPE_MS = 9000

/**
 * Drives a horizontal scroll-snap track: moves on one card at a time, and gets
 * out of the way when someone points at it, swipes it or is using a post.
 *
 * It scrolls the native track rather than dragging cards with JavaScript,
 * because a swipe that starts on an embedded post never reaches this page.
 */
export function useAutoSwipe(trackRef, { playing, reduced, interval = 4200 }) {
  const [index, setIndex] = useState(0)
  const [perView, setPerView] = useState(1)
  const [inView, setInView] = useState(false)
  const holdUntil = useRef(0)
  // Set while a scroll we started is still running, so it is not mistaken for a swipe.
  const oursUntil = useRef(0)

  const step = useCallback(() => {
    const [a, b] = trackRef.current.children
    return b ? b.offsetLeft - a.offsetLeft : a.offsetWidth
  }, [trackRef])

  const goTo = useCallback(
    (next) => {
      const track = trackRef.current
      const last = track.children.length - 1
      const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 4
      let target = next
      if (next > last || (next > index && atEnd)) target = 0
      else if (next < 0) target = last
      oursUntil.current = Date.now() + 1200
      track.scrollTo({ left: target * step(), behavior: reduced ? 'auto' : 'smooth' })
    },
    [trackRef, step, reduced, index],
  )

  useEffect(() => {
    const track = trackRef.current

    const measure = () => {
      setPerView(Math.max(1, Math.round(track.clientWidth / step())))
      setIndex(Math.round(track.scrollLeft / step()))
    }
    const onScroll = () => {
      if (Date.now() > oursUntil.current) holdUntil.current = Date.now() + HOLD_AFTER_SWIPE_MS
      setIndex(Math.round(track.scrollLeft / step()))
    }
    const onPointer = (event) => {
      if (event.pointerType === 'mouse') holdUntil.current = event.type === 'pointerenter' ? Infinity : 0
    }

    measure()
    const resizer = new ResizeObserver(measure)
    resizer.observe(track)
    const viewer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 })
    viewer.observe(track)
    track.addEventListener('scroll', onScroll, { passive: true })
    track.addEventListener('pointerenter', onPointer)
    track.addEventListener('pointerleave', onPointer)
    return () => {
      resizer.disconnect()
      viewer.disconnect()
      track.removeEventListener('scroll', onScroll)
      track.removeEventListener('pointerenter', onPointer)
      track.removeEventListener('pointerleave', onPointer)
    }
  }, [trackRef, step])

  useEffect(() => {
    if (!playing || !inView) return undefined
    const timer = setInterval(() => {
      // A focused post is one someone is playing or reading.
      const active = document.activeElement
      const inUse = active !== trackRef.current && trackRef.current.contains(active)
      if (inUse || document.hidden || Date.now() < holdUntil.current) return
      goTo(index + 1)
    }, interval)
    return () => clearInterval(timer)
  }, [trackRef, playing, inView, index, goTo, interval])

  return { index, perView, goTo }
}
