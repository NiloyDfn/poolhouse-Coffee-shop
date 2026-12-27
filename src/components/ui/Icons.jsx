// Inline SVG icon set. All icons inherit currentColor and are decorative
// unless the caller supplies a title.

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
  'aria-hidden': 'true',
  focusable: 'false',
}

export function Star({ filled = true, ...rest }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" {...rest}>
      <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" />
    </svg>
  )
}

export function Stars({ count = 5, label }) {
  return (
    <span className="stars" aria-label={label} role={label ? 'img' : undefined}>
      {Array.from({ length: count }).map((_, i) => (
        <Star key={i} />
      ))}
    </span>
  )
}

export function ArrowUpRight(props) {
  return (
    <svg {...base} strokeWidth={2} {...props}>
      <path d="M7 17L17 7M17 7H8M17 7v9" />
    </svg>
  )
}

export function Phone(props) {
  return (
    <svg {...base} {...props}>
      <path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 2 .7 2.9a2 2 0 01-.5 2.1L8.1 9.9a16 16 0 006 6l1.2-1.2a2 2 0 012.1-.5c.9.3 1.9.6 2.9.7a2 2 0 011.7 2z" />
    </svg>
  )
}

export function Pin(props) {
  return (
    <svg {...base} {...props}>
      <path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 1118 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  )
}

export function Train(props) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18M3 9h18" />
    </svg>
  )
}

export function Clock(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

export function CheckCircle(props) {
  return (
    <svg {...base} {...props}>
      <path d="M12 21s-7-4.5-7-10a7 7 0 1114 0c0 5.5-7 10-7 10z" />
      <path d="M9 11l2 2 4-4" />
    </svg>
  )
}

export function Mail(props) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M4 7.5l8 6 8-6" />
    </svg>
  )
}

export function Tram(props) {
  return (
    <svg {...base} {...props}>
      <rect x="5" y="6" width="14" height="12" rx="3" />
      <path d="M5 12h14M9 3h6M12 3v3M8 21l1.5-3M16 21l-1.5-3" />
    </svg>
  )
}

export function Stairs(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3 20h5v-5h5v-5h5V5h3" />
    </svg>
  )
}

export function Chevron({ back = false, ...rest }) {
  return (
    <svg {...base} strokeWidth={2.2} {...rest}>
      <path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

export function Play(props) {
  return (
    <svg {...base} strokeWidth={2} {...props}>
      <path d="M8 5.5v13l10-6.5z" />
    </svg>
  )
}

export function Pause(props) {
  return (
    <svg {...base} strokeWidth={2.4} {...props}>
      <path d="M8.5 6v12M15.5 6v12" />
    </svg>
  )
}

export function Instagram(props) {
  return (
    <svg {...base} {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" />
    </svg>
  )
}

export function Facebook(props) {
  return (
    <svg {...base} {...props}>
      <path d="M15 3h-2.5A4.5 4.5 0 008 7.5V10H5.5v4H8v7h4v-7h3l1-4h-4V7.5A1.5 1.5 0 0113.5 6H15z" />
    </svg>
  )
}

export function Bag(props) {
  return (
    <svg {...base} strokeWidth={1.9} {...props}>
      <path d="M6 2l1.5 3h9L18 2" />
      <path d="M3 6h18l-1.6 12.2a2 2 0 01-2 1.8H6.6a2 2 0 01-2-1.8z" />
      <path d="M9 11v4M15 11v4" />
    </svg>
  )
}

export function Send(props) {
  return (
    <svg {...base} strokeWidth={2} {...props}>
      <polygon points="3 11 22 2 13 21 11 13 3 11" />
    </svg>
  )
}

export function Check(props) {
  return (
    <svg {...base} strokeWidth={2.2} {...props}>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  )
}

export function Lock(props) {
  return (
    <svg {...base} {...props}>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 018 0v3" />
    </svg>
  )
}

const MAP = {
  pin: Pin,
  train: Train,
  clock: Clock,
  check: CheckCircle,
  phone: Phone,
  mail: Mail,
  tram: Tram,
  stairs: Stairs,
  instagram: Instagram,
  facebook: Facebook,
  lock: Lock,
}

export function Icon({ name, ...rest }) {
  const Cmp = MAP[name] || Pin
  return <Cmp {...rest} />
}
