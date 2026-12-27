import { useEffect, useMemo, useRef, useState } from 'react'
import { postUrl } from '../data/gallery.js'
import { loadInstagram } from '../lib/instagram.js'
import { Instagram, Play } from './ui/Icons.jsx'

const GIVE_UP_MS = 15000

/**
 * One Instagram post, shown with Instagram's official embed.
 *
 * Nothing is requested from Instagram until `load` is true, so a page with
 * many posts stays light. Until the post arrives, or if it never does (an ad
 * blocker, no connection), the card shows its title and a link to the post.
 */
export default function InstagramPost({ post, load }) {
  const slotRef = useRef(null)
  const [state, setState] = useState('waiting')
  const url = postUrl(post)

  // embed.js swaps this blockquote for an iframe, so React must not manage
  // what is inside it.
  const markup = useMemo(
    () => ({
      __html: `<blockquote class="instagram-media" data-instgrm-permalink="${url}?utm_source=ig_embed&amp;utm_campaign=loading" data-instgrm-version="14"></blockquote>`,
    }),
    [url],
  )

  useEffect(() => {
    if (!load) return undefined
    const slot = slotRef.current

    const check = () => {
      if (slot.querySelector('iframe.instagram-media-rendered')) setState('ready')
    }
    const watcher = new MutationObserver(check)
    watcher.observe(slot, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    check()

    const fail = () => setState((now) => (now === 'ready' ? now : 'failed'))
    const timer = setTimeout(fail, GIVE_UP_MS)
    loadInstagram()
      .then((instgrm) => instgrm.Embeds.process())
      .catch(fail)

    return () => {
      watcher.disconnect()
      clearTimeout(timer)
    }
  }, [load])

  return (
    <figure className="ig-figure">
      <div className={`ig ig-${state}`}>
        <a className="ig-cover" href={url} target="_blank" rel="noopener">
          <span className="ig-kind" aria-hidden="true">
            <Instagram />
          </span>
          <strong>{post.title}</strong>
          <span>{state === 'failed' ? 'Open this post on Instagram' : 'Loading from Instagram'}</span>
        </a>
        {load && <div className="ig-slot" ref={slotRef} dangerouslySetInnerHTML={markup} />}
      </div>
      <figcaption>
        {post.title}
        {post.kind === 'video' && (
          <span className="ig-tag">
            <Play />
            Video
          </span>
        )}
      </figcaption>
    </figure>
  )
}
