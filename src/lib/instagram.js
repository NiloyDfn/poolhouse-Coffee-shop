const SCRIPT = 'https://www.instagram.com/embed.js'

let loading

/** Load Instagram's embed script once. A failed load can be tried again. */
export function loadInstagram() {
  if (window.instgrm?.Embeds) return Promise.resolve(window.instgrm)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.async = true
      script.src = SCRIPT
      script.onload = () => resolve(window.instgrm)
      script.onerror = () => {
        loading = undefined
        script.remove()
        reject(new Error('Instagram embed script did not load'))
      }
      document.body.appendChild(script)
    })
  }
  return loading
}
