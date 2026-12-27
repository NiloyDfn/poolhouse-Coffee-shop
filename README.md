# Poolhouse Coffee — React app + order API

A single-page cafe site for **Poolhouse Coffee**, 6 Franklin St, Melbourne — a Vite + React
front end with GSAP animations, and a real Node API behind the pickup order flow so orders
actually reach the cafe.

```
poolhouse-coffee-react-v2/
├── index.html                  # Vite entry, fonts + meta
├── vite.config.js              # base: './' + /api dev proxy
├── .env.example                # every server setting, documented
├── scripts/dev-all.js          # runs API + Vite together
├── server/
│   ├── start.js                # CLI entry (loads .env, starts Express)
│   ├── index.js                # Express adapter (createServer / startServer)
│   ├── serverless.js           # Web-standard + Netlify handlers
│   └── core/
│       ├── app.js              # framework-agnostic API core (all routes)
│       ├── config.js           # env → config, notification channel detection
│       ├── validate.js         # strict payload validation
│       ├── menu.js             # server-side menu = price source of truth
│       ├── store.js            # file / memory persistence
│       ├── pickup.js           # relative pickup label → absolute instant (Melbourne)
│       ├── reference.js        # PH-XXXXXX generation, collision-checked
│       ├── rateLimit.js        # fixed-window limiter
│       ├── notifier.js         # Resend / SMTP / webhook delivery
│       ├── emailTemplate.js    # HTML + text order summary (escaped)
│       └── errors.js           # ApiError + helpers
├── src/
│   ├── App.jsx                 # page composition + shared state
│   ├── main.jsx                # route switch: #/admin, #/gallery, else home
│   ├── admin/                  # staff order board
│   │   ├── AdminPage.jsx       # polling, filters, search, optimistic status
│   │   ├── AdminLogin.jsx      # token gate (sessionStorage)
│   │   └── OrderCard.jsx       # one order: due/overdue, lines, status actions
│   ├── styles/global.css       # design system + order UI + API states
│   ├── styles/admin.css        # dense staff-tool styling
│   ├── data/{site,menu}.js     # business details, 22 sample menu items
│   ├── data/gallery.js         # the Instagram posts shown on the site
│   ├── styles/poolside.css     # type, hero, photo strip, gallery
│   ├── lib/
│   │   ├── api.js              # typed client for /api/*, timeouts, retryable errors
│   │   ├── adminApi.js         # admin client, Bearer token, 401 handling
│   │   ├── router.js           # hash router (#/admin)
│   │   ├── pickup.js           # due-in / overdue, Melbourne formatting
│   │   ├── time.js             # Melbourne time, open status, pickup slots
│   │   ├── useCart.js          # cart + localStorage
│   │   ├── useMotion.js        # reduced motion, scroll state
│   │   └── utils.js            # money(), scrollToId()
│   └── components/             # Header, Hero, PhotoStrip, GalleryPage, InstagramPost,
│                               # About, Services, OpeningHours, Location, Contact,
│                               # Footer, DemoBar, OrderFab, MobileMenu,
│                               # ui/{Icons,PoolWater,FloatingCup}, order/{OrderModal,MenuStep,CartPanel,
│                               # DetailsStep,ConfirmationStep}
└── tests/
    ├── api.test.js             # 33 API tests, node:test, no network
    └── admin.test.js           # 15 pickup-resolution + admin board tests
```

## Before the cafe takes it on

`DEMO` in `src/data/site.js` is `true`. While it is, the site says it is a
concept, asks search engines not to list it, and marks orders as tests. Set it
to `false` once Poolhouse Coffee has agreed to use the site, and check the
menu, prices and text with them first.

## Photos and video

The posts come from the cafe's Instagram through Instagram's own embed, so
nothing is copied into this repo. To add or swap one, edit `src/data/gallery.js`:
open the post in Instagram, Share > Copy link, and use the part after `/p/` or
`/reel/` as `code`. `home: true` puts it in the home page strip.

## Quick start

```bash
npm install
cp .env.example .env      # then fill in CAFE_EMAIL + a mail provider (see below)
npm run dev:all           # API on :8787 + Vite on :5173
```

Open <http://localhost:5173>. Vite proxies `/api/*` to the API, so there is no CORS
setup needed in development.

Other scripts:

| Command | What it does |
|---|---|
| `npm run dev` | Vite only (the order flow will fail without the API) |
| `npm run server` / `npm start` | API only, on `PORT` (default 8787) |
| `npm run dev:all` | API + Vite together |
| `npm run build` | production bundle in `dist/` |
| `npm run preview` | serve the built bundle (proxies `/api` too) |
| `npm test` | 85 tests via `node --test` |

Node 18+ required.

## API

All responses are JSON. Errors share one shape:

```json
{ "ok": false, "error": { "code": "invalid_request", "message": "…", "fields": { "phone": "…" } } }
```

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | — | Liveness + whether notifications are configured |
| `GET` | `/api/menu` | — | Authoritative menu with prices |
| `POST` | `/api/orders` | — | Create an order (rate limited) |
| `GET` | `/api/orders/:reference` | — | Look up an order's status |
| `GET` | `/api/admin/orders?limit=&offset=` | `ADMIN_TOKEN` | List orders, newest first |
| `GET` | `/api/admin/summary?range=today\|yesterday\|7d` | `ADMIN_TOKEN` | Daily sales summary, computed server-side |
| `PATCH` | `/api/admin/orders/:reference` | `ADMIN_TOKEN` | Set status: `received` / `preparing` / `ready` / `collected` / `cancelled` |
| `GET` | `/api/site` | — | Public business details |

### `POST /api/orders`

```json
{
  "items": [{ "id": "flatwhite", "qty": 2 }, { "id": "croissant", "qty": 1 }],
  "customer": { "name": "Ada Lovelace", "phone": "0412 345 678" },
  "pickup": "Today 9:15am",
  "notes": "Oat milk please"
}
```

**Prices are never taken from the request.** The server looks every item up in
`src/data/menu.js` (the same module the UI imports, so they cannot drift), recomputes each
line total and the grand total, and rejects unknown ids, non-integer or out-of-range
quantities, over-long notes, and malformed pickup slots. Duplicate ids are merged rather
than rejected.

Response `201`:

```json
{
  "ok": true,
  "order": {
    "reference": "PH-MHGJ9H",
    "status": "received",
    "createdAt": "2026-11-05T10:34:13.146Z",
    "pickup": "Today 9:15am",
    "customer": { "name": "Ada Lovelace", "phone": "0412 345 678" },
    "notes": "Oat milk please",
    "items": [{ "id": "flatwhite", "name": "Flat White", "price": 5, "qty": 2, "lineTotal": 10 }],
    "total": 15.5,
    "itemCount": 3,
    "currency": "AUD",
    "notification": { "state": "not_configured", "channels": [] }
  },
  "notice": "Order saved, but no notification channel is configured — the cafe has not been emailed."
}
```

`notification.state` is one of:

- `sent` — at least one channel accepted it
- `not_configured` — no channel is set up; the order is saved and logged, and `notice` says so
- `failed` — a channel was configured but the send failed; the order is still saved, and
  `notice` tells the customer to call the cafe

The order is **persisted before** notification is attempted, so a mail outage can never
lose an order.

## What the cafe must configure to receive orders

Nothing works out of the box — by design, so a deploy can never silently swallow orders.
Set these in `.env` (or your host's environment):

| Variable | Required | Notes |
|---|---|---|
| `CAFE_EMAIL` | **yes** | Where orders are sent |
| `RESEND_API_KEY` | one of these | Simplest. Verify your domain at resend.com, create a key |
| `SMTP_HOST` + `SMTP_USER` + `SMTP_PASS` | one of these | Gmail app password, Fastmail, SendGrid, Mailgun, Postmark… |
| `FROM_EMAIL` | recommended | Must be a verified sender at your provider |
| `SITE_ORIGIN` | **yes in prod** | The site's real origin, e.g. `https://poolhousecoffee.com.au` |
| `ADMIN_TOKEN` | for admin | 32+ random bytes; leave empty to disable admin endpoints |
| `ORDER_WEBHOOK_URL` | optional | POSTs each order to an order platform |
| `ORDER_WEBHOOK_SECRET` | optional | Adds `X-Poolhouse-Signature: sha256=<hmac>` |

Generate an admin token:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`GET /api/health` reports `notifications.configured` so you can confirm a deploy is live
before telling the cafe to rely on it.

## Persistence

`STORE_DRIVER=file` (default) writes one JSON document per order to
`DATA_DIR/orders/PH-XXXXXX.json`, plus a small `index.json` for fast listing. Writes are
atomic (temp file + `rename`), so a crash mid-write cannot corrupt an existing order.
Orders survive restarts.

`STORE_DRIVER=memory` is for tests and ephemeral serverless runs — orders are lost when
the process ends.

> **Serverless note:** a file store does not persist on Vercel/Netlify/Workers. For those
> hosts, point `DATA_DIR` at a mounted volume, or swap `server/core/store.js` for a
> Postgres/KV driver — the interface is `save`, `get`, `list`, `updateStatus`,
> `referenceExists`.

## Deploying

### Static front end

```bash
npm run build
# upload dist/ to any static host
```

`base: './'` means the bundle works from any subdirectory. Set `VITE_API_BASE_URL` at
build time if the API lives on a different origin:

```bash
VITE_API_BASE_URL=https://api.poolhousecoffee.com.au npm run build
```

Leave it empty when the API is served from the same origin (a reverse proxy in front of
both, which is the simplest production setup).

> **The static bundle needs its API.** If you upload `dist/` to a static host and nothing
> serves `/api/*`, the site still loads and looks right, but ordering cannot work: the host
> answers `POST /api/orders` with an HTML `404`/`405`. The app detects this and the order form
> reports the service as unavailable with a retry, rather than blaming the order. To make
> ordering work, either set `VITE_API_BASE_URL` to the deployed API at build time, or put a
> reverse proxy in front of both so `/api/*` reaches the Node API. The staff board shows the
> same clear message if it cannot reach the API.

### API — Vercel

`server/serverless.js` exports a Web-standard `handler(Request) → Response`.

```js
// api/[...path].js
export { default } from '../../server/serverless.js'
```

Set the environment variables in the Vercel dashboard. `SITE_ORIGIN` must be the deployed
site origin.

### API — Netlify

```js
// netlify/functions/api.js
import { netlifyHandler } from '../../server/serverless.js'
export const handler = netlifyHandler
```

Add a redirect so `/api/*` reaches the function:

```toml
# netlify.toml
[[redirects]]
  from = "/api/*"
  to = "/.netlify/functions/api/:splat"
  status = 200
```

### API — Cloudflare Workers

```js
import handler from './server/serverless.js'
export default { fetch: handler }
```

### API — any Node host (Railway, Fly, Render, a VPS)

```bash
npm ci --omit=dev
npm start          # listens on $PORT
```

Put it behind HTTPS and set `SITE_ORIGIN` to the site's origin.

## Security

- **No secrets in the client.** The bundle contains no keys, tokens or SMTP credentials —
  verified by grepping the built JS for every secret name (0 hits).
- **Server-side pricing.** Client prices are ignored entirely.
- **CORS** is an allow-list (`SITE_ORIGIN`); unknown origins get `403`. Requests with no
  `Origin` header are allowed by default (`CORS_ALLOW_NO_ORIGIN=false` to lock down).
- **Rate limiting** — 10 orders and 120 general requests per 10 minutes per IP, with
  `Retry-After` on 429.
- **Body cap** — 32 KB, rejected before validation.
- **Admin** — bearer token or `X-Admin-Token`, compared in constant time; disabled
  entirely when `ADMIN_TOKEN` is empty.
- **No stack traces** ever reach the client; unexpected errors log server-side and return
  a generic 500.
- **HTML escaping** in the order email — customer input can never become markup.
- **Path traversal** is impossible: references are validated against `^PH-[A-Z0-9]{6}$`
  before touching the filesystem.

## Staff order board (`/admin`)

A separate screen for cafe staff, in the same bundle but a different route — it never mounts
the public page's GSAP animations or order flow.

**Reaching it:** open the site and add `#/admin` to the URL, e.g.

```
https://your-site.example/            → public cafe site
https://your-site.example/#/admin     → staff order board
```

A real `/admin` pathname also works if the host rewrites unknown paths to `index.html`
(Vercel/Netlify do by default). Hash routing is the default because the app is served from a
subdirectory on static hosting, where path rewrites are not available.

**Signing in.** Staff paste the `ADMIN_TOKEN` value from the server environment into the login
screen. The token is:

- **never hardcoded** and never present in the built bundle — it is typed in at runtime;
- kept in **`sessionStorage` only**, so it is gone when the tab closes;
- sent as `Authorization: Bearer <token>` on every admin request;
- cleared automatically on any `401`, which returns staff to the login screen with a clear
  message.

If `ADMIN_TOKEN` is empty on the server, the admin endpoints are disabled entirely and the
login screen cannot succeed — that is intentional, not a bug.

**What the board does:**

| Feature | Behaviour |
|---|---|
| Order list | Newest first, full item lines, notes, total, customer name and tap-to-call phone |
| Due indicator | "Due in 12 min" / "Overdue 4 min", computed from `pickupAt` in **Melbourne time** |
| Status actions | Preparing / Ready / Collected / Cancel — optimistic, rolled back if the server rejects |
| Ready highlight | Ready orders get a green left border and tinted card |
| Filters | Active (default), All, and one chip per status, each with a live count |
| Search | Reference, customer name or phone |
| Auto-refresh | Every 25 s, pausable, plus a manual Refresh button |
| New-order count | "N new since you last looked" pill, cleared when clicked |
| New-order sound | A chime when a poll brings in an order that was not there before (see below) |
| Sales summary | Today / Yesterday / Last 7 days figures at the top of the board (see below) |
| States | Loading skeletons, empty state, error banner with Try again |

**Signing out:** the **Sign out** button in the header clears the session token and returns to
the login screen. Closing the tab does the same.

**Keyboard and tablet use:** every control is a real button or input with a visible focus ring,
status buttons expose `aria-pressed`, the sync state is an `aria-live` region, and the layout
collapses to a single column under 720px so it is usable on a counter tablet.

**How `pickupAt` gets there.** The customer picks a relative label ("Today 9:15am"). The server
resolves it to an absolute UTC instant at creation time (`server/core/pickup.js`), doing all
wall-clock arithmetic in `Australia/Melbourne` and deriving the UTC offset from the tz database
so daylight saving is handled. Without that, "Today" would silently become wrong after midnight
and the board could not compute a due time at all.

### New-order sound alert

When a poll brings in an order that was not on the board before, the board plays a short chime
and briefly flashes the new card.

- **Synthesised, not a file.** The chime is built with the **Web Audio API**
  (`src/lib/useOrderChime.js`) — a rising A5–D6–G6 triad over a soft octave-down body. No audio
  file to ship, no network request, and it keeps working offline behind the counter.
- **Starts muted, on purpose.** Browsers refuse to start audio before a user gesture, so the
  staff member's click on **Sound on** is what unlocks the audio context. Defaulting to on would
  silently do nothing at all. The toggle lives in the board header and plays the chime once when
  switched on, so staff can hear that it works before relying on it.
- **Remembered.** The preference is stored in `localStorage` under `poolhouse.admin.chime`
  (`"on"` / `"off"`), so a tablet that gets reloaded at the start of a shift comes back the way
  it was left.
- **Never fires on the first load.** The first fetch after signing in only records which
  references already exist; it never chimes. A manual **Refresh** of orders already on the board
  is likewise silent — only genuinely new references alert.
- **One chime per batch.** Three orders arriving together is one alert, not three.
- The flash clears itself after 5 seconds, and is disabled under `prefers-reduced-motion`
  (the card keeps a static outline instead).

### Sales summary

A panel at the top of the board shows the period's figures. **Every number comes from
`GET /api/admin/summary`** — the board never aggregates client-side, so the figures are the same
on every device and cannot drift from what the server actually stored.

```
GET /api/admin/summary?range=today        # or yesterday | 7d
Authorization: Bearer <ADMIN_TOKEN>
```

```json
{
  "ok": true,
  "summary": {
    "range": { "id": "today", "label": "Today", "days": 1, "from": "2026-11-08", "to": "2026-11-08" },
    "orders": 3,
    "revenueOrders": 2,
    "cancelled": 1,
    "revenue": 35.5,
    "avgOrderValue": 17.75,
    "itemsSold": 7,
    "byStatus": { "received": 0, "preparing": 0, "ready": 1, "collected": 1, "cancelled": 1 },
    "topItems": [
      { "id": "latte", "name": "Latte", "qty": 4, "revenue": 20 },
      { "id": "flatwhite", "name": "Flat White", "qty": 2, "revenue": 10 }
    ],
    "byDay": [
      { "day": "2026-11-08", "label": "Sun 8 Nov", "orders": 3, "revenue": 35.5 }
    ]
  }
}
```

An unknown `range` returns `400` with `error.fields.range`. The endpoint is protected by the same
`ADMIN_TOKEN` as the rest of `/api/admin/*`.

**What the panel shows:** revenue, order count, average order value and items sold; a **top
items** list (name, quantity sold, revenue) sorted by quantity; a **by status** breakdown; and,
for the 7-day range, a small revenue-by-day bar chart.

**The rules behind the numbers:**

- **Melbourne calendar days.** Orders are bucketed by when they were *placed* (`createdAt`),
  using the `Australia/Melbourne` calendar day — not the server's timezone and not UTC. An order
  placed at 11pm Melbourne time lands on that day's takings even though it is already tomorrow in
  UTC. Day arithmetic is done on the day key itself, so a daylight-saving transition cannot shift
  a day.
- **Cancelled orders are counted, but never earn.** They appear in the status breakdown and in
  the order count, but are excluded from revenue, average order value and items sold — a
  cancelled order is not a sale. The panel says so explicitly when any are present.
- **"Last 7 days" is the 7 days ending today, inclusive** — what a cafe means by it. Days with
  no orders are present and zeroed, not missing.
- **Average order value** divides by the number of *revenue-earning* orders, not by all orders.

`server/core/summary.js` is pure — it takes the orders and a clock and returns a plain object —
which is what makes it cheap to test at any date, including across a DST boundary.

> **Scaling note.** The summary reads every stored order (`store.listAll()`), which is fine for a
> single cafe. A busy shop should move this aggregation into SQL (a `GROUP BY` over the orders
> table) rather than loading them all into memory.

## Order flow (front end)

Three steps in one accessible dialog:

1. **Menu & cart** — 22 items across Coffee / Drinks / Food, quantity controls, live total.
   Cart persists in `localStorage` under `ph-cart` and is validated against the menu on load.
2. **Details** — name, phone, pickup time, notes. Pickup slots come from the real trading
   hours **in Melbourne time**: 25 minutes out, quarter-hour rounding, skips closed days,
   rolls to the next open day, capped at 12 slots. Client validation runs first; the server
   validates again and its per-field errors are shown inline.
3. **Confirmation** — the **server-issued** reference, pickup time, customer details,
   itemised summary and total. If the cafe could not be notified, the server's notice is
   shown prominently with the cafe's phone number.

Submitting shows a real loading state (spinner, disabled form, `aria-busy`), and a failure
shows a banner with the reason and a **Try again** button. Network timeouts are 15 s.

**Accessibility:** `role="dialog"` + `aria-modal`, focus to the close button on open and
back to the trigger on close, Tab/Shift+Tab trap, Escape and backdrop click, body scroll
lock, `aria-live` cart announcements, `aria-invalid` + `aria-describedby` on every field,
error banner focused on failure, labelled tabs, full-screen sheet under 860px.

## Animations

GSAP 3.12 + ScrollTrigger, every animation in a `useGSAP` hook scoped to its component's
root ref so triggers are created and reverted with the component.

Hero stagger + badge pop/float + image parallax, section reveals, stat counters
(4.3 / 7am / 6 / 9), hours rows, cursor-following 3D card tilt (`gsap.quickTo`, fine
pointers only), image parallax, animated sticky header, footer reveal, order panel
transitions.

`useReducedMotion()` reads `prefers-reduced-motion` live; when set, every animation block
returns early, smooth scrolling becomes instant, and the CSS transition kill-switch applies.
Content is visible by default (no `.reveal` opacity:0 class in the markup), so nothing can
be left hidden.

## Glassmorphism & section backgrounds

The public site uses a frosted-glass treatment: translucent panels with `backdrop-filter:
blur() saturate()`, a 1px light border, an inset top highlight, layered shadows and rounded
corners. It is applied to the sticky header, the hero badge, the About stat chips, the six
service cards, the opening-hours list / note / aside, the location card and its overlay, the
four contact cells, the rating card, the order modal, the cart column and the floating order
button.

Two things make it read as glass rather than as flat translucency:

1. **A continuous backdrop.** Each section carries its own gradient wash plus soft radial
   colour blobs and a fine grain, so the blur has real colour and texture to sample. The
   washes flow into one another (hero shadow → paper → cream → dark band → cream → paper) so
   the page reads as one deliberate design rather than stacked blocks.
2. **Contrast is checked, not assumed.** Every text-on-glass pair was measured against its
   composited background: **26/26 pass WCAG AA** (4.5:1 body, 3:1 large). The glass never
   trades legibility for effect.

`@supports not (backdrop-filter: …)` falls back to near-opaque backgrounds, so the layout
stays readable in browsers without blur support.

### The atmosphere layer (`src/styles/backgrounds.css`)

The whole page sits on one warm wash, and every section then layers its own treatment on top.
Inside each section, bottom to top:

1. **Base gradient** — the section's own multi-stop wash. Consecutive sections share their
   boundary colour exactly (via the `--tone-*` tokens), so the seams line up and the page
   reads as one continuous surface. Where a light section meets the dark espresso band, the
   seam is softened with a shadow band rather than a hard line.
2. **`.atmos`** — three soft colour blobs per section, each a real `filter: blur()` disc
   (amber, sage and a warm ember). They give the frosted panels something to refract. The
   layer is `aria-hidden` and `pointer-events: none`; on phones the third disc is dropped and
   the blur radius reduced, to keep the composited layer count down.
3. **Grain** — an inline SVG `feTurbulence` tile (no network request, no image file, scales to
   any DPI), blended with `soft-light` on light sections and `screen` on the dark band.
4. **Content** — `.wrap` sits above all of it.

Per-section character: the hero keeps its photo and gains an amber light leak, a vignette and
a long fade into the About paper; About warms from paper to cream; the "What we do" band is
lit from the top right with amber and cooled bottom-left with sage; Opening hours eases cream
back to paper; Find us carries a sage cast; Contact closes the page back to paper; the footer
is espresso lit from above.

The palette is unchanged — espresso `#241a14`, cream `#f7f1e7`, paper `#fffdf9`, amber
`#c2733a`, sage `#6f7d63` — and the colourblind-friendly accent pairing is untouched.

### Staff access

The footer carries a discreet **Staff login** pill (and the mobile menu a matching entry) that
links to `#/admin`, so staff do not need to know the route. It sits in the footer bottom row,
out of the customer flow, and the admin board itself is unchanged.

## Verified

- `npm test` — **79/79 pass** (validation, server-side pricing, duplicate merging, unknown
  items, quantity bounds, per-field errors, pickup format, notes cap, lookup, case
  insensitivity, 404s, path traversal, admin auth on/off, status updates, CORS allow/deny,
  preflight, rate limiting per client, notifier fallback, reference alphabet, HTML escaping,
  plus the sales summary: Melbourne day keys, DST-safe day arithmetic, range windows, cancelled
  exclusion from revenue, top-item ordering, per-day breakdown, unknown range, and the
  `/api/admin/summary` endpoint's auth and defaults — plus the three regression tests below).
- Live HTTP against the running server: `GET /api/health` 200 · `POST /api/orders` 201 with
  `PH-MHGJ9H`, total **$15.50** recomputed server-side · `GET /api/orders/PH-MHGJ9H` 200 ·
  `GET /api/admin/orders` 401 without a token, 200 with one · validation 400 with three
  field errors · CORS 403 for an unknown origin · order persisted to
  `data/orders/PH-MHGJ9H.json`.
- `GET /api/admin/summary` verified over HTTP for all three ranges: `today` 3 orders / $31.00
  with 1 cancelled excluded from revenue · `yesterday` 1 order / $15.00 · `7d` 5 orders /
  $57.00 with a correct per-day breakdown · 401 without a token · 400 for an unknown range.
- Browser, end to end: signed in with the token · sales panel rendered with figures, top items,
  status breakdown and the range switcher (switching to Last 7 days updated the window) · sound
  toggle switched on and persisted to `localStorage` · a new order arriving on the poll fired the
  chime (4 oscillators created — the 3-note triad plus the body) and flashed the card · the flash
  cleared after 5 s · a reload and a quiet poll created **0** oscillators (no false alerts) · the
  order list, filters, search and status actions still work.
- `npm run build` — clean, 69 modules, 328.52 kB JS / 45.57 kB CSS.
- Secret scan of the built bundle: 0 hits for every secret value (the only `ADMIN_TOKEN`
  matches are UI copy telling staff where the token comes from).

## Bug fixes

Found by a full audit of the API, the order flow, the staff board and the public site, and
covered by regression tests in `tests/api.test.js`.

1. **Out-of-range pickup times were accepted.** `"Today 25:00pm"`, `"Today 7:99am"`,
   `"Today 0:15am"`, `"Today 13:15pm"` and `"Today 7:60am"` all matched the label pattern in
   `validate.js`, so the order was created with `ok: true` — but `resolvePickupAt()` then
   returned `null`, leaving the staff board with an order it could not schedule and no due
   time. The validator now checks the 12-hour range (hour 1–12, minute 0–59) and rejects the
   order with a `pickup` field error. `12:00am` and `12:00pm` still resolve correctly.
2. **A malformed URI leaked a stack trace.** `GET /api/orders/%` threw a `URIError` from
   `decodeURIComponent`. The serverless handler answered 500, and the Express adapter answered
   with an HTML stack trace containing absolute filesystem paths. Decoding is now wrapped
   (`safeDecode`) and returns a clean `400 invalid_request`; the Express adapter also has a
   last-resort error handler so no uncaught error can ever produce a stack trace.
3. **A non-numeric `limit` silently emptied the staff board.** `?limit=abc` became `NaN`, and
   `slice(0, NaN)` returns `[]` — so a typo in the query string showed staff an empty board
   instead of an error. `limit`/`offset` are now parsed with `clampInt`, falling back to the
   default for a missing, non-numeric or below-minimum value and clamping anything above the
   maximum.
4. **The hero parallax never ran.** `useGSAP` scopes every selector to the component's root
   ref, and in `Hero.jsx` that root *is* the `.hero` section — so `trigger: '.hero'` resolved
   to nothing and both scroll triggers were dead (GSAP logged "Element not found: .hero" four
   times). The triggers now use the element itself; the image parallax and content drift were
   confirmed moving on scroll.
5. **A React console warning on every load.** `fetchPriority` on the hero `<img>` is not a
   recognised React 18 prop and warned on each render. Changed to the lowercase
   `fetchpriority`, which React passes through as a custom attribute.

### Deployment / reachability fixes

Found when the published app "would not open". The bundle and its assets were all served
correctly (HTTP 200, correct content types, no console errors) — the failures were in how the
app handled a deployment where the API is not reachable, and in how a shared link is parsed.
Covered by regression tests in `tests/client.test.js`.

6. **A non-JSON response was blamed on the customer's order.** When the static bundle is
   served without its API, `POST /api/orders` is answered by the static host with an HTML
   `405`/`404` page. The client parsed that as "no payload", fell through to the generic
   branch, and reported *"Something went wrong placing your order"* with `retryable: false` —
   so the customer was told their order was bad and the **Try again** button was hidden,
   leaving them stuck with no way forward. The client now checks whether the response is the
   API's own JSON envelope (`{ ok: … }`); if it is not, the request never reached the API and
   it is reported as **service unavailable** with a retry and the cafe's phone number. The
   same fix is applied to the admin client, which now says the API is not responding at this
   address instead of surfacing a bare status code.
7. **The public site now warns before the order can fail.** `fetchHealth()` existed but was
   never called. The app probes `GET /api/health` once on load and, if the API is
   unreachable, the order form reports the service as unavailable with a retry and the cafe's
   phone number, so a visitor is told plainly rather than after filling in the whole form.
   (An earlier revision also showed a top-of-page banner for this; it was removed on request
   so the page opens straight into the hero. The order form's own message is the remaining
   signal, and `fetchHealth()` is still exported from `src/lib/api.js` for callers that want
   to probe availability themselves.)
8. **A token appended after the hash broke the staff route.** A shared link can arrive as
   `#/admin?tk=…` (an access token appended after the `#`). The router read the route as
   `/admin?tk=…`, which matched nothing, so it silently rendered the **public site** instead
   of the staff board — exactly the "I cannot open the admin page" symptom. The router now
   strips any query string or fragment inside the hash before matching, so `#/admin`,
   `#/admin/` and `#/admin?tk=…` all open the board.

## Content

All business details live in `src/data/site.js` — name, rating (4.3/5, 9 reviews), address,
phone, opening hours, website, Instagram, Facebook and the Bing Maps directions link.
Change them there and every section updates. Menu items and prices live in
`src/data/menu.js`, which the server also imports.
#   p o o l h o u s e - C o f f e e - s h o p 
 
 