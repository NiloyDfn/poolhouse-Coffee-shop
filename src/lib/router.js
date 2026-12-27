import { useEffect, useState } from 'react'
import { scrollToId } from './utils.js'

/**
 * Minimal route reader for a statically hosted SPA.
 *
 * The app is served from a subdirectory (/sites/<id>/webpages/<name>/), so a
 * real path-based router would need server rewrites that static hosting does
 * not give us. Hash routes work everywhere:
 *
 *   #/admin    -> the staff order board
 *   #/gallery  -> every photo and video
 *   anything   -> the public cafe site
 *
 * A real `/admin` pathname is also honoured, so the same build works behind a
 * host that does rewrite unknown paths to index.html.
 */
function readRoute() {
  if (typeof window === 'undefined') return '/'

  // Strip any query string or fragment that ended up inside the hash. A shared
  // link can arrive as `#/admin?tk=…` (an access token appended after the
  // hash), and without this the route would read `/admin?tk=…`, fail to match,
  // and silently render the public site instead of the staff board.
  const hash = window.location.hash.replace(/^#/, '').split('?')[0].split('&')[0]
  if (hash.startsWith('/')) return hash.replace(/\/+$/, '') || '/'

  const path = window.location.pathname.replace(/\/+$/, '')
  if (/\/admin$/.test(path)) return '/admin'

  return '/'
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    const onChange = () => setRoute(readRoute())
    window.addEventListener('hashchange', onChange)
    window.addEventListener('popstate', onChange)
    return () => {
      window.removeEventListener('hashchange', onChange)
      window.removeEventListener('popstate', onChange)
    }
  }, [])

  return route
}

/** Navigate without a full page load. */
export function navigate(to) {
  if (typeof window === 'undefined') return
  if (to === '/') {
    window.location.hash = ''
    return
  }
  window.location.hash = `#${to}`
}

/**
 * Follow a site link. `#/gallery` changes page; `#visit` scrolls to a section,
 * going back to the home page first when the section is not on this one (App
 * finishes the scroll once the home page has rendered).
 */
export function followLink(href, { reduced = false } = {}) {
  if (href.startsWith('#/')) navigate(href.slice(1))
  else if (document.querySelector(href)) scrollToId(href, { reduced })
  else window.location.hash = href
}
