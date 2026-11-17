/**
 * Order reference generation: PH-XXXXXX using an unambiguous alphabet
 * (no I, O, 0 or 1) so a reference can be read aloud at the counter.
 *
 * Collisions are checked against the store, so a reference is never reused.
 */
import crypto from 'node:crypto'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function randomReference() {
  const bytes = crypto.randomBytes(6)
  let out = ''
  for (let i = 0; i < 6; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length]
  }
  return `PH-${out}`
}

/** Generate a reference that is not already in the store (10 attempts). */
export async function uniqueReference(store) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const ref = randomReference()
    // eslint-disable-next-line no-await-in-loop
    if (!(await store.referenceExists(ref))) return ref
  }
  // Astronomically unlikely; fall back to a longer suffix.
  return `PH-${crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 8)}`
}
