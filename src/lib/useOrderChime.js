/**
 * New-order chime for the staff board.
 *
 * The sound is synthesised with the Web Audio API — no audio file to ship, no
 * network request, and it keeps working offline behind the counter.
 *
 * Two rules shape the design:
 *
 *   1. It starts MUTED. Browsers refuse to start audio before a user gesture,
 *      so the staff member's click on "Sound on" is what unlocks the audio
 *      context. Defaulting to on would silently do nothing at all.
 *   2. The preference is remembered in localStorage, so a tablet that gets
 *      reloaded at the start of a shift comes back the way it was left.
 *
 * `chime` and `toggle` are deliberately STABLE across renders (they read the
 * current preference from a ref). The board's data loader depends on `chime`,
 * so an unstable identity here would re-create the loader on every render and
 * turn the poll into a fetch loop.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

const PREF_KEY = 'poolhouse.admin.chime'

function readPref() {
  try {
    return localStorage.getItem(PREF_KEY) === 'on'
  } catch {
    return false
  }
}

function writePref(on) {
  try {
    localStorage.setItem(PREF_KEY, on ? 'on' : 'off')
  } catch {
    /* private mode — the preference simply will not persist */
  }
}

/**
 * A short, bright three-note chime: A5 – D6 – G6, a rising major triad.
 * Pleasant enough to hear all day, distinct enough to cut through cafe noise.
 */
function playChime(ctx) {
  const t0 = ctx.currentTime + 0.01

  const notes = [
    { freq: 880.0, at: 0 },
    { freq: 1174.66, at: 0.11 },
    { freq: 1567.98, at: 0.22 },
  ]

  for (const { freq, at } of notes) {
    const start = t0 + at
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, start)
    // Exponential ramps cannot touch zero, so start from a tiny value.
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + 0.6)
  }

  // A soft octave-down body so it does not sound thin on a tablet speaker.
  const body = ctx.createOscillator()
  const bodyGain = ctx.createGain()
  body.type = 'triangle'
  body.frequency.setValueAtTime(440, t0)
  bodyGain.gain.setValueAtTime(0.0001, t0)
  bodyGain.gain.exponentialRampToValueAtTime(0.07, t0 + 0.02)
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5)
  body.connect(bodyGain)
  bodyGain.connect(ctx.destination)
  body.start(t0)
  body.stop(t0 + 0.55)
}

export function useOrderChime() {
  const [enabled, setEnabled] = useState(readPref)
  const enabledRef = useRef(enabled)
  const ctxRef = useRef(null)

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  // Release the audio context when the board unmounts.
  useEffect(
    () => () => {
      try {
        ctxRef.current?.close?.()
      } catch {
        /* already closed */
      }
      ctxRef.current = null
    },
    [],
  )

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null
    const Ctor = window.AudioContext || window.webkitAudioContext
    if (!Ctor) return null
    if (!ctxRef.current) {
      try {
        ctxRef.current = new Ctor()
      } catch {
        return null
      }
    }
    return ctxRef.current
  }, [])

  /** Play the chime, if sound is on. Safe to call on every poll. */
  const chime = useCallback(() => {
    if (!enabledRef.current) return
    const ctx = ensureContext()
    if (!ctx) return
    // A context created before any gesture starts suspended.
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    try {
      playChime(ctx)
    } catch {
      /* audio is a nicety — never let it break the board */
    }
  }, [ensureContext])

  const toggle = useCallback(() => {
    const next = !enabledRef.current
    enabledRef.current = next
    setEnabled(next)
    writePref(next)

    if (next) {
      // This click is the user gesture that unlocks audio. Play the chime once
      // so staff can hear that it works before they rely on it.
      const ctx = ensureContext()
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {})
        try {
          playChime(ctx)
        } catch {
          /* ignore */
        }
      }
    }
  }, [ensureContext])

  return { enabled, toggle, chime }
}
