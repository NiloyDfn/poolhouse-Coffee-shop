/**
 * Server-side menu — the ONLY source of truth for prices.
 *
 * It imports the same module the React app uses, so the two can never drift,
 * but the client's copy is never trusted: every order is re-priced here.
 */
import { MENU, CATEGORIES } from '../../src/data/menu.js'

const BY_ID = new Map(MENU.map((item) => [item.id, item]))

export { MENU, CATEGORIES }

export function getMenuItem(id) {
  return BY_ID.get(String(id)) || null
}

export function isKnownItem(id) {
  return BY_ID.has(String(id))
}

/** Public menu payload (id, name, price, category) for the client. */
export function publicMenu() {
  return MENU.map(({ id, name, price, cat, desc }) => ({ id, name, price, cat, desc }))
}
