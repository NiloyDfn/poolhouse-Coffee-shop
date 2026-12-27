import { DEMO, SITE } from '../data/site.js'

/** Says plainly that this is a concept, until the cafe takes the site on. */
export default function DemoBar() {
  if (!DEMO) return null
  return (
    <p className="demo-bar">
      Concept by Niloy. <span>Not the official {SITE.name} site.</span>
    </p>
  )
}
