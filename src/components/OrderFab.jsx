import { useEffect, useState } from 'react'
import { Bag } from './ui/Icons.jsx'

/**
 * Floating order button. Slides in once the visitor is past the hero and
 * carries a live item-count badge.
 */
export default function OrderFab({ count, onOrder }) {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight * 0.55)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <button
      className={`order-fab${show ? ' show' : ''}`}
      type="button"
      onClick={onOrder}
      aria-label={count > 0 ? `Order now for pickup, ${count} items in your order` : 'Order now for pickup'}
    >
      <Bag />
      <span className="fab-label">Order now</span>
      <span className="fab-count" hidden={count === 0}>
        {count}
      </span>
    </button>
  )
}
