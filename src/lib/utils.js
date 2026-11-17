export function money(n) {
  return `$${Number(n).toFixed(2)}`
}

/** Order reference like PH-F2HJAS — no ambiguous characters (no I, O, 0, 1). */
export function makeOrderRef() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i += 1) {
    out += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return `PH-${out}`
}

/** Scroll to an in-page section, offset for the sticky header. */
export function scrollToId(hash, { reduced = false, offset = 74 } = {}) {
  if (!hash || hash === '#') return
  const target = document.querySelector(hash)
  if (!target) return
  const top = target.getBoundingClientRect().top + window.scrollY - offset
  if (reduced) {
    window.scrollTo(0, top)
  } else {
    window.scrollTo({ top, behavior: 'smooth' })
  }
}
