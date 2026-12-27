import { forwardRef } from 'react'

/** Petals of the latte art, from the wide base up to the small heart. */
const PETALS = [
  { y: 23, w: 31, h: 17 },
  { y: 9, w: 26, h: 15 },
  { y: -4, w: 20, h: 13 },
  { y: -15, w: 14, h: 10 },
]

const petal = ({ y, w, h }) =>
  `M0 ${y + h * 0.5}C${-w * 0.5} ${y + h * 0.62} ${-w} ${y + h * 0.1} ${-w} ${y - h * 0.42}` +
  `C${-w * 0.86} ${y - h * 0.86} ${-w * 0.4} ${y - h * 0.2} 0 ${y - h * 0.02}` +
  `C${w * 0.4} ${y - h * 0.2} ${w * 0.86} ${y - h * 0.86} ${w} ${y - h * 0.42}` +
  `C${w} ${y + h * 0.1} ${w * 0.5} ${y + h * 0.62} 0 ${y + h * 0.5}Z`

/** A blue cup and saucer seen from above, drifting in the pool. Decorative. */
const FloatingCup = forwardRef(function FloatingCup(props, ref) {
  return (
    <div className="cup" ref={ref} aria-hidden="true" {...props}>
      <svg viewBox="-110 -110 220 220">
        <defs>
          <radialGradient id="cupSaucer" cx="38%" cy="32%" r="78%">
            <stop offset="0" stopColor="#7cc4ec" />
            <stop offset="0.55" stopColor="#3b8fc6" />
            <stop offset="1" stopColor="#1f6797" />
          </radialGradient>
          <radialGradient id="cupWell" cx="50%" cy="50%" r="50%">
            <stop offset="0.7" stopColor="#1c5d8a" />
            <stop offset="1" stopColor="#3b8fc6" />
          </radialGradient>
          <linearGradient id="cupBody" x1="0.15" y1="0.1" x2="0.85" y2="0.95">
            <stop offset="0" stopColor="#8fd0f3" />
            <stop offset="0.5" stopColor="#4a9dd3" />
            <stop offset="1" stopColor="#226d9e" />
          </linearGradient>
          <radialGradient id="cupInside" cx="50%" cy="50%" r="50%">
            <stop offset="0.8" stopColor="#d9dfe2" />
            <stop offset="1" stopColor="#ffffff" />
          </radialGradient>
          <radialGradient id="cupCoffee" cx="44%" cy="38%" r="68%">
            <stop offset="0" stopColor="#c98a4e" />
            <stop offset="0.62" stopColor="#a8652f" />
            <stop offset="0.9" stopColor="#7b431d" />
            <stop offset="1" stopColor="#5d3014" />
          </radialGradient>
        </defs>

        <circle r="104" fill="url(#cupSaucer)" />
        <circle r="104" fill="none" stroke="#f6fcff" strokeWidth="3.5" />
        <circle r="80" fill="url(#cupWell)" opacity="0.55" />
        <path d="M-88 -38A96 96 0 0 1 -30 -91" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.6" />

        <ellipse cx="7" cy="10" rx="70" ry="69" fill="#0d3a57" opacity="0.38" />
        <g transform="rotate(32)">
          <path d="M56 -13C82 -17 94 -10 94 0S82 17 56 13" fill="none" stroke="url(#cupBody)" strokeWidth="13" strokeLinecap="round" />
          <path d="M60 -15C80 -18 91 -11 92 -3" fill="none" stroke="#c4e8fb" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        </g>
        <circle r="66" fill="url(#cupBody)" />
        <circle r="61" fill="url(#cupInside)" />
        <circle r="54" fill="url(#cupCoffee)" />

        <g fill="#fbf1e2" transform="rotate(-18)">
          {PETALS.map((p) => (
            <path key={p.y} d={petal(p)} />
          ))}
          <path d="M0 -20C-9 -25 -11 -37 -4 -39C-1.5 -39.6 0 -37 0 -35C0 -37 1.5 -39.6 4 -39C11 -37 9 -25 0 -20Z" />
          <path d="M-1.1 -20L-0.8 38C-0.6 41 0.6 41 0.8 38L1.1 -20Z" />
        </g>
        <path d="M-44 -22A50 50 0 0 1 -14 -47" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.35" />
      </svg>
    </div>
  )
})

export default FloatingCup
