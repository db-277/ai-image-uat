import { createRoot, hydrateRoot } from 'react-dom/client'
import { StartClient } from '@tanstack/react-start/client'
import { RouterProvider } from '@tanstack/react-router'
import { router } from './router'

declare global {
  interface Window {
    $_TSR?: unknown
  }
}

if (typeof window !== 'undefined' && window.$_TSR) {
  hydrateRoot(document, <StartClient />)
} else {
  const rootEl = document.getElementById('root')
  if (rootEl) {
    createRoot(rootEl).render(<RouterProvider router={router} />)
  } else {
    hydrateRoot(document, <StartClient />)
  }
}
