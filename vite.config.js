import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { DEMO } from './src/data/site.js'

// While the site is a concept, keep it out of search results and say what it is
// in link previews, so nobody mistakes it for the cafe's own.
const labelDemo = {
  name: 'label-demo',
  transformIndexHtml: (html) =>
    DEMO
      ? {
          html: html.replaceAll('Poolhouse Coffee, Melbourne', 'A website concept for Poolhouse Coffee'),
          tags: [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' }],
        }
      : html,
}

// base: './' keeps every asset reference relative, so the built bundle can be
// served from any subdirectory (e.g. /sites/<id>/webpages/poolhouse-coffee-react/).
export default defineConfig({
  plugins: [react(), labelDemo],
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
  server: {
    port: 5173,
    // In development the React app calls /api/* on its own origin and Vite
    // forwards it to the Node API, so there is no CORS dance locally.
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
})
