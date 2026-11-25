import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { Toaster } from 'sonner'
import { makeQueryClient } from '../lib/query-client'
import '../styles.css'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'ATELIER — Fashion imagery, directed.' },
    ],
  }),
  component: Root,
})

function Root() {
  const [queryClient] = useState(makeQueryClient)
  return (
    <html lang="en">
      <head><HeadContent /></head>
      <body>
        <QueryClientProvider client={queryClient}>
          <Outlet />
          <Toaster position="bottom-right" richColors />
          <Scripts />
        </QueryClientProvider>
      </body>
    </html>
  )
}
