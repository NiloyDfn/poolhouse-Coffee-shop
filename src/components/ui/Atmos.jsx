/**
 * The blurred colour blobs behind a section's glass panels.
 *
 * Three soft discs, positioned per-section in backgrounds.css. They are purely
 * decorative, so the whole layer is hidden from assistive tech and never
 * receives pointer events. On phones the third disc is dropped by CSS to keep
 * the composited layer count down.
 */
export default function Atmos() {
  return (
    <div className="atmos" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  )
}
