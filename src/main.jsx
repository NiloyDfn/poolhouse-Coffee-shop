import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import AdminPage from './admin/AdminPage.jsx'
import { useRoute } from './lib/router.js'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './styles/global.css'
import './styles/backgrounds.css'
import './styles/admin.css'
import './styles/liquid-glass.css'
import './styles/poolside.css'

/**
 * Three entry points in one bundle:
 *   #/admin   -> the staff order board (no GSAP, no marketing chrome)
 *   #/gallery -> every photo and video
 *   anything  -> the public cafe site
 *
 * Keeping them in one build means one deploy and one API origin, while the
 * admin route never mounts the public page's animations or order flow.
 */
function Root() {
  const route = useRoute()
  if (route === '/admin') return <AdminPage />
  return <App page={route === '/gallery' ? 'gallery' : 'home'} />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
