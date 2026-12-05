import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// Offline support: register the service worker where the host allows it.
// (Some embedded viewers block service workers; the app still works there.)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    try { navigator.serviceWorker.register('./sw.js').catch(() => {}) } catch { /* blocked by host */ }
  })
}
