import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import AdminPage from './admin/AdminPage.jsx'
import { useRoute } from './lib/router.js'
import './styles/global.css'
import './styles/backgrounds.css'
import './styles/admin.css'
import './styles/liquid-glass.css'

/**
 * Two entry points in one bundle:
 *   #/admin  -> the staff order board (no GSAP, no marketing chrome)
 *   anything -> the public cafe site
 *
 * Keeping them in one build means one deploy and one API origin, while the
 * admin route never mounts the public page's animations or order flow.
 */
function Root() {
  const route = useRoute()
  return route === '/admin' ? <AdminPage /> : <App />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
