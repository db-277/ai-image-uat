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
      { title: 'ATELIER — Fashion Visual Production Studio' },
    ],
  }),
  component: Root,
})

function Root() {
  const [queryClient] = useState(makeQueryClient)
  const isSpaMode = typeof document !== 'undefined' && Boolean(document.getElementById('root'))

  const content = (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <Toaster position="bottom-right" richColors theme="dark" />
    </QueryClientProvider>
  )

  if (isSpaMode) {
    return content
  }

  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="bg-[#08080a] text-[#f4f4f7] antialiased selection:bg-[#d4af37] selection:text-black min-h-screen">
        {content}
        <Scripts />
      </body>
    </html>
  )
}
