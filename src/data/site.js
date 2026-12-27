// Single source of truth for every business detail shown on the site.
// Checked on 27 Dec 2026 against the cafe's Instagram, its Google listing and
// the City of Melbourne's listing.

/**
 * While this is true the site says it is a concept, asks search engines not to
 * list it, and marks every order as a test. Turn it off only once Poolhouse
 * Coffee has agreed to use the site.
 */
export const DEMO = true

/**
 * Holiday closure, from the cafe's Instagram post in December 2026. The notice
 * switches itself off on `reopens`.
 */
export const CLOSURE = { from: '2026-12-24', reopens: '2027-01-04' }

export const SITE = {
  name: 'Poolhouse Coffee',
  shortName: 'Poolhouse',
  brandSub: 'Coffee · Melbourne',
  // Google rating. Refresh both numbers together.
  rating: 4.7,
  reviewCount: 307,
  category: 'Cafe',
  phone: '+61 3 9639 6809',
  phoneHref: 'tel:+61396396809',
  email: 'poolhousecoffee@gmail.com',
  address: {
    line1: '6 Franklin Street',
    line2: 'Melbourne, Victoria 3000',
    line3: 'Australia',
    short: '6 Franklin St, Melbourne VIC 3000',
    street: '6 Franklin St',
    city: 'Melbourne VIC 3000',
  },
  links: {
    instagram: 'https://www.instagram.com/poolhousecoffee/',
    facebook: 'https://www.facebook.com/poolhousecoffee/',
    reviews: 'https://maps.google.com/maps?cid=13169650505111786015',
    directions:
      'https://www.google.com/maps/dir/?api=1&destination=Poolhouse+Coffee%2C+6+Franklin+St%2C+Melbourne+VIC+3000',
    map: 'https://www.openstreetmap.org/export/embed.html?bbox=144.9598%2C-37.8092%2C144.9667%2C-37.8050&layer=mapnik&marker=-37.80717%2C144.96329',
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
  { href: '#/gallery', label: 'Gallery' },
  { href: '#about', label: 'About' },
  { href: '#hours', label: 'Hours' },
  { href: '#visit', label: 'Visit' },
  { href: '#contact', label: 'Contact' },
]

// Written from what the cafe shows on its Instagram.
export const SERVICES = [
  {
    title: 'Espresso and milk',
    body: 'Flat whites, lattes, cappuccinos, piccolos and long blacks, poured into the blue cups.',
  },
  {
    title: 'Matcha and chai',
    body: 'Layered matcha, and chai with a pour of syrup, for days when it is not coffee you want.',
  },
  {
    title: 'The Reuben',
    body: 'Sauerkraut, pickles and melted cheese between two slices of toasted bread. Bring a napkin.',
  },
  {
    title: 'Rolls',
    body: 'Rice paper rolls with a dipping sauce when you want something fresher for lunch.',
  },
  {
    title: 'Something sweet',
    body: 'Cookie sandwiches, doughnuts and pastries on the counter.',
  },
  {
    title: 'Beans for home',
    body: 'The Poolhouse blend by the bag. The label says chocolate, hazelnut and full body.',
  },
]

export const LOCATION_FACTS = [
  {
    icon: 'pin',
    title: 'Getting here',
    body: 'Look for the brick and cream Melbourne City Baths, where Franklin Street meets Swanston Street. The cafe is underneath.',
  },
  {
    icon: 'train',
    title: 'By train',
    body: 'State Library Station is about 80 metres from the baths. A concourse links it to Melbourne Central.',
  },
  {
    icon: 'tram',
    title: 'By tram',
    body: 'Trams along Swanston Street stop close by, at RMIT University.',
  },
  {
    icon: 'stairs',
    title: 'Access',
    body: 'Expect stairs on the way in. If you need step-free access, please call ahead.',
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
    icon: 'mail',
    label: 'Email',
    value: SITE.email,
    meta: 'For anything that can wait until the rush is over',
    arrow: 'Write to us',
    href: `mailto:${SITE.email}`,
    external: false,
  },
  {
    icon: 'instagram',
    label: 'Instagram',
    value: '@poolhousecoffee',
    meta: 'More than 3,500 people follow along',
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
