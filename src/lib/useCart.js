import { useCallback, useEffect, useMemo, useState } from 'react'
import { findMenuItem } from '../data/menu.js'

const STORAGE_KEY = 'ph-cart'

function readStoredCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    if (!raw || typeof raw !== 'object') return {}
    // Drop anything that is no longer on the menu or has a bad quantity.
    const clean = {}
    for (const [id, qty] of Object.entries(raw)) {
      const n = Number(qty)
      if (findMenuItem(id) && Number.isFinite(n) && n > 0) clean[id] = Math.floor(n)
    }
    return clean
  } catch {
    return {}
  }
}

/**
 * Cart state with localStorage persistence.
 * Shape: { [menuItemId]: quantity }
 */
export function useCart() {
  const [cart, setCart] = useState(readStoredCart)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart))
    } catch {
      /* storage full or blocked — the cart still works for this session */
    }
  }, [cart])

  const add = useCallback((id) => {
    setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
  }, [])

  const increment = useCallback((id) => {
    setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
  }, [])

  const decrement = useCallback((id) => {
    setCart((prev) => {
      const next = { ...prev }
      const q = (next[id] || 0) - 1
      if (q <= 0) delete next[id]
      else next[id] = q
      return next
    })
  }, [])

  const remove = useCallback((id) => {
    setCart((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  const clear = useCallback(() => setCart({}), [])

  const lines = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => ({ item: findMenuItem(id), qty }))
        .filter((line) => line.item && line.qty > 0),
    [cart],
  )

  const count = useMemo(() => lines.reduce((sum, l) => sum + l.qty, 0), [lines])
  const total = useMemo(
    () => lines.reduce((sum, l) => sum + l.item.price * l.qty, 0),
    [lines],
  )

  return { cart, lines, count, total, add, increment, decrement, remove, clear }
}
