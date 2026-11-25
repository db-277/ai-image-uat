import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { Toaster } from 'sonner'
import { makeQueryClient } from '../lib/query-client'
import { FAQ_DATA } from '../components/landing/FaqSection'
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
          'Direct haute-couture campaigns and commercial e-commerce catalogs from raw garment cuts. Neural fabric physics for Indian ethnic wear, Western tailoring, and universal apparel. Zero physical photoshoot overhead with 100% weave fidelity.',
      },
      {
        name: 'keywords',
        content:
          'AI fashion photoshoot, garment drape generator, virtual model casting, saree photoshoot AI, menswear catalog production, ecommerce fashion imagery, neural fabric simulation, Banarasi silk AI, fashion tech software, generative visual studio',
      },
      { name: 'theme-color', content: '#08080a' },
      { name: 'robots', content: 'index, follow' },
      // OpenGraph
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'ATELIER Fashion Studio' },
      { property: 'og:title', content: 'ATELIER — Enterprise AI Fashion Visual Production Studio' },
      {
        property: 'og:description',
        content:
          'From single flat-lays to 4K high-fashion campaigns. Direct hyper-realistic drapes with absolute fabric weave preservation and commercial likeness protection.',
      },
      {
        property: 'og:image',
        content: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=1600&q=95',
      },
      // Twitter Card
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: 'ATELIER — Enterprise AI Fashion Visual Production Studio' },
      {
        name: 'twitter:description',
        content:
          'Neural fabric simulation for luxury fashion houses, retail catalogs, and D2C apparel brands. 4K renders in seconds.',
      },
      {
        name: 'twitter:image',
        content: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=1600&q=95',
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
