import { useEffect, useRef, useState } from 'react'
import { HOME_POSTS, PROFILE_URL } from '../data/gallery.js'
import { useAutoSwipe } from '../lib/useAutoSwipe.js'
import { useNear, useReducedMotion } from '../lib/useMotion.js'
import InstagramPost from './InstagramPost.jsx'
import { ArrowUpRight, Chevron, Pause, Play } from './ui/Icons.jsx'

/** Home page strip of the cafe's own photos and video. Swipes itself. */
export default function PhotoStrip() {
  const trackRef = useRef(null)
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const near = useNear(trackRef, '900px')
  const playing = !paused && !reduced
  const { index, perView, goTo } = useAutoSwipe(trackRef, { playing, reduced })

  // Load what is on screen plus the next two, and keep whatever has loaded.
  const [loadTo, setLoadTo] = useState(0)
  useEffect(() => {
    if (near) setLoadTo((now) => Math.max(now, index + perView + 2))
  }, [near, index, perView])

  return (
    <section className="sec strip" id="photos" aria-labelledby="stripTitle">
      <div className="wrap strip-head">
        <h2 id="stripTitle">Fresh from the counter</h2>
        <p>
          Photos and video from{' '}
          <a href={PROFILE_URL} target="_blank" rel="noopener">
            @poolhousecoffee
          </a>
          .
        </p>
      </div>

      <div
        className="strip-track"
        ref={trackRef}
        role="group"
        aria-roledescription="carousel"
        aria-label="Photos and video from the cafe's Instagram"
        tabIndex={0}
      >
        {HOME_POSTS.map((post, i) => (
          <div className="strip-card glass" key={post.code}>
            <InstagramPost post={post} load={i < loadTo} />
          </div>
        ))}
      </div>

      <div className="wrap strip-foot">
        <div className="strip-controls">
          <button type="button" aria-label="Previous photo" onClick={() => goTo(index - 1)}>
            <Chevron back />
          </button>
          {!reduced && (
            <button
              type="button"
              aria-label={paused ? 'Play the photo strip' : 'Pause the photo strip'}
              onClick={() => setPaused((now) => !now)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
          )}
          <button type="button" aria-label="Next photo" onClick={() => goTo(index + 1)}>
            <Chevron />
          </button>
        </div>
        <a className="btn btn-primary" href="#/gallery">
          See every photo
          <ArrowUpRight />
        </a>
      </div>
    </section>
  )
}
