/**
 * Payload validation for POST /api/orders.
 *
 * Deliberately strict and dependency-free: every field is checked, unknown
 * item ids are rejected, quantities are bounded, and prices are NEVER read
 * from the request — they are looked up from the server menu afterwards.
 */
import { badRequest } from './errors.js'
import { getMenuItem } from './menu.js'

const PICKUP_RE = /^(Today|Tomorrow|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)\s+(\d{1,2}):(\d{2})(am|pm)$/

function str(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function digits(value) {
  return String(value || '').replace(/[^0-9]/g, '')
}

/**
 * @returns {{ items: Array<{id:string,name:string,price:number,qty:number,lineTotal:number}>,
 *             customer: {name:string, phone:string},
 *             pickup: string, notes: string, total: number, itemCount: number }}
 */
export function validateOrderPayload(body, config) {
  const fields = {}

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Request body must be a JSON object.')
  }

  /* ---------------- items ---------------- */
  const rawItems = body.items
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw badRequest('Your order is empty — add at least one item.', {
      items: 'Add at least one item to your order.',
    })
  }
  if (rawItems.length > 60) {
    throw badRequest('Too many distinct items in one order.', {
      items: 'Please split this into smaller orders.',
    })
  }

  const merged = new Map()
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') {
      throw badRequest('Each item must be an object with an id and a quantity.')
    }

    const id = str(raw.id)
    if (!id) {
      throw badRequest('Every item needs an id.', { items: 'An item is missing its id.' })
    }

    const item = getMenuItem(id)
    if (!item) {
      throw badRequest(`"${id}" is not on the menu.`, {
        items: `"${id}" is not on the menu.`,
      })
    }

    const qty = Number(raw.qty)
    if (!Number.isInteger(qty) || qty < 1) {
      throw badRequest(`Quantity for ${item.name} must be a whole number of 1 or more.`, {
        items: `Quantity for ${item.name} is invalid.`,
      })
    }
    if (qty > config.maxQtyPerItem) {
      throw badRequest(`Maximum ${config.maxQtyPerItem} of any one item.`, {
        items: `Maximum ${config.maxQtyPerItem} × ${item.name}.`,
      })
    }

    // Duplicate ids are merged rather than rejected — the client may send
    // the same item twice and the customer should not lose a coffee.
    merged.set(id, (merged.get(id) || 0) + qty)
  }

  const items = []
  let total = 0
  let itemCount = 0

  for (const [id, qty] of merged) {
    const item = getMenuItem(id)
    if (qty > config.maxQtyPerItem) {
      throw badRequest(`Maximum ${config.maxQtyPerItem} of any one item.`, {
        items: `Maximum ${config.maxQtyPerItem} × ${item.name}.`,
      })
    }
    // Price comes from the server menu, never from the request.
    const lineTotal = Math.round(item.price * qty * 100) / 100
    total = Math.round((total + lineTotal) * 100) / 100
    itemCount += qty
    items.push({ id, name: item.name, price: item.price, qty, lineTotal })
  }

  if (itemCount > config.maxItemsPerOrder) {
    throw badRequest(`Maximum ${config.maxItemsPerOrder} items per order.`, {
      items: `Maximum ${config.maxItemsPerOrder} items per order.`,
    })
  }

  /* ---------------- customer ---------------- */
  const customer = body.customer && typeof body.customer === 'object' ? body.customer : {}
  const name = str(customer.name)
  const phone = str(customer.phone)

  if (!name) {
    fields.name = 'Please tell us who the order is for.'
  } else if (name.length > 80) {
    fields.name = 'That name is too long (80 characters max).'
  }

  const phoneDigits = digits(phone)
  if (!phone) {
    fields.phone = 'We need a phone number in case something changes.'
  } else if (phoneDigits.length < 8) {
    fields.phone = 'That number looks too short — please check it.'
  } else if (phoneDigits.length > 15) {
    fields.phone = 'That number looks too long — please check it.'
  }

  /* ---------------- pickup ---------------- */
  const pickup = str(body.pickup)
  if (!pickup) {
    fields.pickup = 'Please choose a pickup time.'
  } else {
    // The format check alone is not enough: "Today 25:00pm" and "Today 7:99am"
    // match the pattern but are not real times. They used to pass validation
    // and then resolve to a null pickupAt, leaving the staff board with an
    // order it could not schedule. Check the ranges here so the customer is
    // told, and the order is never stored with a broken pickup time.
    const match = pickup.length <= 40 ? PICKUP_RE.exec(pickup) : null
    const hour12 = match ? Number(match[2]) : NaN
    const minute = match ? Number(match[3]) : NaN
    if (!match || hour12 < 1 || hour12 > 12 || minute > 59) {
      fields.pickup = 'That pickup time is not one of the available slots.'
    }
  }

  /* ---------------- notes ---------------- */
  const notes = str(body.notes)
  if (notes.length > config.maxNotesLength) {
    fields.notes = `Notes are limited to ${config.maxNotesLength} characters.`
  }

  if (Object.keys(fields).length > 0) {
    throw badRequest('Please check the highlighted fields.', fields)
  }

  return {
    items,
    customer: { name, phone },
    pickup,
    notes,
    total,
    itemCount,
  }
}
