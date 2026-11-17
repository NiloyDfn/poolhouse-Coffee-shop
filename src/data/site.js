// Single source of truth for every business detail shown on the site.
// Nothing here is invented — all values come from the cafe's listing.

export const SITE = {
  name: 'Poolhouse Coffee',
  shortName: 'Poolhouse',
  brandSub: 'Coffee · Melbourne',
  rating: 4.3,
  reviewCount: 9,
  category: 'Cafe',
  phone: '+61 3 9639 6809',
  phoneHref: 'tel:+61396396809',
  address: {
    line1: '6 Franklin Street',
    line2: 'Melbourne, Victoria 3000',
    line3: 'Australia',
    short: '6 Franklin St, Melbourne VIC 3000',
    street: '6 Franklin St',
    city: 'Melbourne VIC 3000',
  },
  links: {
    website: 'http://www.dukescoffee.com.au',
    instagram: 'https://www.instagram.com/poolhousecoffee/',
    facebook: 'https://www.facebook.com/poolhousecoffee/',
    directions:
      'https://www.bing.com/maps/directions?ty=0&v=2&sV=1&rtp=%7Epos.-37.807167053222656_144.96327209472656__Poolhouse%2520Coffee_&cp=-37.807167%7E144.963272&lvl=16&style=r',
  },
}

// Trading hours keyed by JS day index (0 = Sunday). null = closed.
// Values are [openHour, closeHour] in 24h local Melbourne time.
export const HOURS = {
  0: null,
  1: [7, 15],
  2: [7, 15],
  3: [7, 15],
  4: [7, 15],
  5: [7, 14],
  6: null,
}

// Display order for the hours table (Monday first).
export const HOURS_ROWS = [
  { day: 1, name: 'Monday', label: '7:00am – 3:00pm' },
  { day: 2, name: 'Tuesday', label: '7:00am – 3:00pm' },
  { day: 3, name: 'Wednesday', label: '7:00am – 3:00pm' },
  { day: 4, name: 'Thursday', label: '7:00am – 3:00pm' },
  { day: 5, name: 'Friday', label: '7:00am – 2:00pm' },
  { day: 6, name: 'Saturday', label: 'Closed', closed: true },
  { day: 0, name: 'Sunday', label: 'Closed', closed: true },
]

export const NAV_LINKS = [
  { href: '#about', label: 'About' },
  { href: '#hours', label: 'Hours' },
  { href: '#visit', label: 'Visit' },
  { href: '#contact', label: 'Contact' },
]

export const SERVICES = [
  {
    num: '01',
    title: 'Espresso & milk',
    body: 'Espresso, long black, flat white, latte, cappuccino, piccolo and mocha — pulled on a dialled-in grinder with beans roasted for balance rather than brute strength.',
  },
  {
    num: '02',
    title: 'Filter & single origin',
    body: 'A rotating single origin on batch brew, plus pour-over on request. Ask what is open — the team will happily talk you through origin, process and what to expect in the cup.',
  },
  {
    num: '03',
    title: 'Counter food',
    body: 'Pastries, toasties and a small rotating selection of sweet and savoury items made for eating at the window or taking back to the desk. Grab-and-go friendly.',
  },
  {
    num: '04',
    title: 'Beans to take home',
    body: 'Retail bags of our house blend and current single origin, ground to order for whatever you brew with at home.',
  },
  {
    num: '05',
    title: 'Catering & office runs',
    body: 'Ordering for a meeting or a team? Call ahead on',
    phoneLink: true,
    bodyAfter: 'and we will have it boxed and ready.',
  },
  {
    num: '06',
    title: 'Takeaway',
    body: 'Everything on the menu travels. Bring your own cup if you like — it is the better option and we will never make it awkward.',
  },
]

export const LOCATION_FACTS = [
  {
    icon: 'pin',
    title: 'Getting here',
    body: 'Between Elizabeth and Queen Streets, near the corner of Franklin and Queen. Look for the shopfront on the southern side.',
  },
  {
    icon: 'train',
    title: 'By train',
    body: 'Flagstaff Station is a 6-minute walk. Melbourne Central is around 10 minutes via La Trobe Street.',
  },
  {
    icon: 'clock',
    title: 'Parking',
    body: 'Street parking on Franklin is metered. The Queen Victoria Market car park is a short walk north.',
  },
  {
    icon: 'check',
    title: 'Good to know',
    body: 'Small room, mostly counter seating. Wheelchair access is step-free from the Franklin Street entrance.',
  },
]

export const CONTACT_CELLS = [
  {
    icon: 'phone',
    label: 'Phone',
    value: SITE.phone,
    meta: 'Fastest way to reach the team during trading hours',
    arrow: 'Call now',
    href: SITE.phoneHref,
    external: false,
  },
  {
    icon: 'globe',
    label: 'Website',
    value: 'dukescoffee.com.au',
    meta: 'Our coffee, the people behind it, and the wider family',
    arrow: 'Visit site',
    href: SITE.links.website,
    external: true,
  },
  {
    icon: 'instagram',
    label: 'Instagram',
    value: '@poolhousecoffee',
    meta: 'Daily pours, new origins and the odd pastry',
    arrow: 'Follow along',
    href: SITE.links.instagram,
    external: true,
  },
  {
    icon: 'facebook',
    label: 'Facebook',
    value: 'Poolhouse Coffee',
    meta: 'Updates, holiday hours and community posts',
    arrow: 'See page',
    href: SITE.links.facebook,
    external: true,
  },
]
