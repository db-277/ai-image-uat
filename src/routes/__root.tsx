import { createRootRoute, HeadContent, Link, Outlet, Scripts } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import { useState } from 'react'
import { Toaster } from 'sonner'
import { makeQueryClient } from '../lib/query-client'
import { FAQ_DATA } from '../components/landing/FaqSection'
import { creativeAssetUrl } from '../lib/creatives-cdn'
import '../styles.css'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'ATELIER — Enterprise AI Fashion Visual Production Studio' },
      {
        name: 'description',
        content:
          'Direct editorial campaigns and commercial e-commerce catalogs from raw garment flat-lays. AI model casting, custom body profiles, and 4K studio renders in seconds.',
      },
      {
        name: 'keywords',
        content:
          'AI fashion photoshoot, flat-lay to model, virtual model casting, ecommerce fashion imagery, catalog production, generative fashion studio, lookbook generator',
      },
      { name: 'theme-color', content: '#ffffff' },
      { name: 'robots', content: 'index, follow' },
      // OpenGraph
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'ATELIER Fashion Studio' },
      { property: 'og:title', content: 'ATELIER — Enterprise AI Fashion Visual Production Studio' },
      {
        property: 'og:description',
        content:
          'From single flat-lays to 4K high-fashion campaigns. Direct hyper-realistic drapes with fabric weave preservation and custom model casting.',
      },
      {
        property: 'og:image',
        content: creativeAssetUrl('/creatives/hero-model-trench.jpg'),
      },
      // Twitter Card
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: 'ATELIER — Enterprise AI Fashion Visual Production Studio' },
      {
        name: 'twitter:description',
        content:
          'AI fashion production studio for luxury labels, retail catalogs, and D2C apparel brands. 4K renders in seconds.',
      },
      {
        name: 'twitter:image',
        content: creativeAssetUrl('/creatives/hero-model-trench.jpg'),
      },
    ],
    scripts: [
      {
        type: 'application/ld+json',
        children: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'SoftwareApplication',
              name: 'ATELIER AI Fashion Studio',
              applicationCategory: 'MultimediaApplication',
              operatingSystem: 'Cloud / Web',
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'USD',
                description: 'Free tier with starter studio credits',
              },
              description:
                'Enterprise AI fashion production studio for generating photorealistic on-model campaigns from garment flat-lays.',
            },
            {
              '@type': 'Organization',
              name: 'ATELIER Studios',
              url: 'https://atelier.fashion',
              logo: 'https://atelier.fashion/logo.png',
              sameAs: [
                'https://twitter.com/atelier_fashion',
                'https://instagram.com/atelier_studio',
                'https://linkedin.com/company/atelier-ai',
              ],
            },
            {
              '@type': 'FAQPage',
              mainEntity: FAQ_DATA.map((item) => ({
                '@type': 'Question',
                name: item.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: item.answer,
                },
              })),
            },
          ],
        }),
      },
    ],
  }),
  component: Root,
  notFoundComponent: RootNotFound,
  errorComponent: RootError,
})

function RootNotFound() {
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-zinc-950 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xs">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">404 · NOT FOUND</p>
        <h1 className="mt-2 font-serif text-3xl font-normal text-zinc-950">Page not found</h1>
        <p className="mt-2 text-sm text-zinc-500">
          The page you are looking for does not exist or has been moved.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex h-10 items-center rounded-full bg-zinc-950 px-5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            Back to Home
          </Link>
          <Link
            to="/app"
            className="inline-flex h-10 items-center rounded-full border border-zinc-200 bg-white px-5 text-xs font-medium text-zinc-800 hover:border-zinc-400"
          >
            Open Studio
          </Link>
        </div>
      </div>
    </div>
  )
}

function RootError({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : 'An unexpected error occurred.'
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-zinc-950 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xs">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-rose-600">STUDIO ERROR</p>
        <h1 className="mt-2 font-serif text-3xl font-normal text-zinc-950">Something went wrong</h1>
        <p className="mt-2 text-xs text-zinc-500 break-words">{message}</p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-10 items-center rounded-full bg-zinc-950 px-5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            Reload Page
          </button>
          <Link
            to="/"
            className="inline-flex h-10 items-center rounded-full border border-zinc-200 bg-white px-5 text-xs font-medium text-zinc-800 hover:border-zinc-400"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  )
}

function Root() {
  const [queryClient] = useState(makeQueryClient)
  const isSpaMode = typeof document !== 'undefined' && Boolean(document.getElementById('root'))

  const content = (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <Outlet />
        <Toaster position="bottom-right" richColors theme="dark" />
      </QueryClientProvider>
    </MotionConfig>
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
