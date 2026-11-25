import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowUpRight, BookOpen, Clock, Calendar, Search, ArrowLeft, X, Quote, ChevronRight, Share2, Check } from 'lucide-react'
import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { PublicNav } from '../components/public-nav'
import { JOURNAL_ARTICLES, JournalArticle } from '../lib/journal-data'

export const Route = createFileRoute('/journal')({ component: JournalPage })

function JournalPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [activeArticle, setActiveArticle] = useState<JournalArticle | null>(null)
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null)

  const categories = ['All', 'Case Study', 'AI Engineering', 'Industry Report', 'Color Science']

  const filteredArticles = useMemo(() => {
    return JOURNAL_ARTICLES.filter((article) => {
      const matchesCategory = selectedCategory === 'All' || article.category === selectedCategory
      const query = searchQuery.toLowerCase().trim()
      const matchesSearch =
        !query ||
        article.title.toLowerCase().includes(query) ||
        article.subtitle.toLowerCase().includes(query) ||
        article.summary.toLowerCase().includes(query) ||
        article.author.name.toLowerCase().includes(query) ||
        article.tags.some((t) => t.toLowerCase().includes(query))
      return matchesCategory && matchesSearch
    })
  }, [selectedCategory, searchQuery])

  const handleCopyLink = (slug: string) => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(`${window.location.origin}/journal#${slug}`)
      setCopiedSlug(slug)
      setTimeout(() => setCopiedSlug(null), 2000)
    }
  }

  // Schema.org Article / Blog List JSON-LD
  const blogJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'ATELIER Fashion-Tech Journal & Case Studies',
    description:
      'Peer-reviewed case studies, photometric whitepapers, and operational benchmarks on neural fashion photography and AI garment styling.',
    url: 'https://atelier.studio/journal',
    publisher: {
      '@type': 'Organization',
      name: 'ATELIER Studio',
      logo: {
        '@type': 'ImageObject',
        url: 'https://atelier.studio/logo.png',
      },
    },
    blogPost: JOURNAL_ARTICLES.map((article) => ({
      '@type': 'BlogPosting',
      headline: article.title,
      description: article.subtitle,
      datePublished: article.publishedAt,
      image: article.coverImage,
      author: {
        '@type': 'Person',
        name: article.author.name,
        jobTitle: article.author.role,
      },
      publisher: {
        '@type': 'Organization',
        name: 'ATELIER Studio',
      },
      keywords: article.tags.join(', '),
    })),
  }

  return (
    <div className="site-shell min-h-screen bg-[#08080a] text-[#f4f4f7]">
      {/* Schema.org Blog List JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogJsonLd) }}
      />

      {/* Navigation */}
      <PublicNav />

      {/* Header / Subhero */}
      <section className="pt-32 pb-16 px-4 sm:px-6 max-w-7xl mx-auto relative">
        <div className="absolute top-12 left-1/3 w-96 h-96 bg-[#d4af37]/5 blur-3xl rounded-full pointer-events-none" />

        <div className="relative z-10 max-w-3xl">
          <div className="flex items-center gap-2 mb-4">
            <Link
              to="/"
              className="text-xs font-mono text-zinc-400 hover:text-white flex items-center gap-1 transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Back to Atelier</span>
            </Link>
            <span className="text-zinc-600 font-mono">/</span>
            <span className="text-[#d4af37] font-mono text-xs uppercase tracking-wider">
              Research & Case Studies
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-light font-serif tracking-tight text-white leading-tight">
            The Architecture of<br />
            <em className="text-[#d4af37]">Neural Fashion.</em>
          </h1>

          <p className="mt-4 text-base sm:text-lg text-zinc-300 font-light leading-relaxed">
            In-depth case studies, photometric whitepapers, and operational benchmarks on scaling
            garment-first visual production across global ateliers.
          </p>

          {/* Search bar and Filters */}
          <div className="mt-8 flex flex-col gap-4">
            <div className="relative w-full max-w-xl">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                placeholder="Search publications by topic, keyword, or author..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] focus:border-[#d4af37]/60 focus:bg-white/[0.07] text-white text-xs sm:text-sm font-mono placeholder:text-zinc-500 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {categories.map((cat) => {
                const isActive = selectedCategory === cat
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-all ${
                      isActive
                        ? 'bg-[#d4af37] text-black font-semibold shadow-[0_0_12px_rgba(212,175,55,0.3)]'
                        : 'bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Main Articles Listing */}
      <section className="pb-28 px-4 sm:px-6 max-w-7xl mx-auto relative z-10">
        {filteredArticles.length === 0 ? (
          <div className="text-center py-20 rounded-2xl bg-white/[0.02] border border-white/[0.06]">
            <BookOpen size={36} className="mx-auto text-zinc-500 mb-3" />
            <h3 className="text-lg font-serif text-white">No publications matched your search</h3>
            <p className="text-xs text-zinc-400 font-mono mt-1">
              Try adjusting your search terms or selecting 'All' categories.
            </p>
            <button
              onClick={() => {
                setSelectedCategory('All')
                setSearchQuery('')
              }}
              className="mt-4 px-4 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-mono text-[#d4af37]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredArticles.map((article, index) => (
              <article
                key={article.id}
                id={article.slug}
                className="group rounded-2xl bg-white/[0.02] border border-white/[0.08] hover:border-[#d4af37]/40 transition-all overflow-hidden flex flex-col justify-between hover:shadow-[0_12px_40px_rgba(0,0,0,0.6)]"
              >
                <div>
                  {/* Cover Image */}
                  <div className="relative h-64 sm:h-72 overflow-hidden cursor-pointer" onClick={() => setActiveArticle(article)}>
                    <img
                      src={article.coverImage}
                      alt={article.title}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                    <div className="absolute top-4 left-4 flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-[#d4af37]/40 text-[#d4af37] font-mono text-[10px] uppercase font-bold tracking-wider">
                        {article.badge}
                      </span>
                    </div>

                    <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs font-mono text-zinc-300">
                      <div className="flex items-center gap-2">
                        <Clock size={12} className="text-[#d4af37]" />
                        <span>{article.readTime}</span>
                      </div>
                      <div className="text-zinc-400">{article.date}</div>
                    </div>
                  </div>

                  {/* Content area */}
                  <div className="p-6 sm:p-7">
                    <h2
                      onClick={() => setActiveArticle(article)}
                      className="text-2xl font-serif text-white group-hover:text-[#e5c992] transition-colors leading-snug cursor-pointer mb-3"
                    >
                      {article.title}
                    </h2>

                    <p className="text-sm text-zinc-300 font-light leading-relaxed mb-6">
                      {article.summary}
                    </p>

                    {/* Key Stats Bar */}
                    <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-white/[0.02] border border-white/[0.05] mb-6">
                      {article.keyStats.slice(0, 2).map((stat, i) => (
                        <div key={i}>
                          <div className="text-lg font-mono font-bold text-[#d4af37]">{stat.value}</div>
                          <div className="text-[11px] font-mono text-zinc-400">{stat.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer bar */}
                <div className="px-6 py-4 bg-white/[0.01] border-t border-white/[0.06] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={article.author.avatar}
                      alt={article.author.name}
                      className="w-7 h-7 rounded-full object-cover border border-[#d4af37]/30"
                    />
                    <div className="text-xs font-mono text-zinc-300 truncate max-w-[140px] sm:max-w-[180px]">
                      {article.author.name}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopyLink(article.slug)}
                      className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-white transition-colors"
                      title="Copy link to article"
                      aria-label="Share article"
                    >
                      {copiedSlug === article.slug ? <Check size={14} className="text-emerald-400" /> : <Share2 size={14} />}
                    </button>
                    <button
                      onClick={() => setActiveArticle(article)}
                      className="px-3.5 py-1.5 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold transition-all flex items-center gap-1 shadow-[0_0_12px_rgba(212,175,55,0.25)]"
                    >
                      <span>Read Publication</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Full Article Reader Modal */}
      <AnimatePresence>
        {activeArticle && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.25 }}
              className="relative w-full max-w-4xl bg-[#0d0d12] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col my-auto"
            >
              {/* Sticky Modal Header */}
              <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-[#0d0d12]/95 backdrop-blur-md border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[#d4af37] font-mono text-[10px] uppercase font-bold">
                    {activeArticle.badge}
                  </span>
                  <span className="text-zinc-500 font-mono text-xs">·</span>
                  <span className="text-zinc-400 font-mono text-xs">{activeArticle.readTime}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopyLink(activeArticle.slug)}
                    className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors"
                    title="Copy article link"
                  >
                    {copiedSlug === activeArticle.slug ? <Check size={16} className="text-emerald-400" /> : <Share2 size={16} />}
                  </button>
                  <button
                    onClick={() => setActiveArticle(null)}
                    className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors"
                    aria-label="Close article modal"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Scrollable Article Body */}
              <div className="overflow-y-auto p-6 sm:p-10 space-y-8">
                {/* Hero Title */}
                <div>
                  <h1 className="text-2xl sm:text-4xl font-serif font-light text-white leading-tight mb-3">
                    {activeArticle.title}
                  </h1>
                  <p className="text-base sm:text-lg text-zinc-300 font-light leading-relaxed">
                    {activeArticle.subtitle}
                  </p>
                </div>

                {/* Author & Meta bar */}
                <div className="flex items-center gap-4 py-4 border-y border-white/[0.08]">
                  <img
                    src={activeArticle.author.avatar}
                    alt={activeArticle.author.name}
                    className="w-12 h-12 rounded-full object-cover border border-[#d4af37]/40"
                  />
                  <div>
                    <div className="text-sm font-semibold text-white">{activeArticle.author.name}</div>
                    <div className="text-xs text-zinc-400 font-mono">{activeArticle.author.role}</div>
                    <div className="text-[11px] text-zinc-500 font-mono mt-0.5">Published {activeArticle.date}</div>
                  </div>
                </div>

                {/* Cover Image */}
                <div className="rounded-xl overflow-hidden border border-white/[0.08] max-h-96">
                  <img
                    src={activeArticle.coverImage}
                    alt={activeArticle.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-5 rounded-xl bg-white/[0.02] border border-white/[0.08]">
                  {activeArticle.keyStats.map((stat, i) => (
                    <div key={i} className="flex flex-col">
                      <span className="text-2xl font-mono font-bold text-[#d4af37]">{stat.value}</span>
                      <span className="text-xs font-semibold text-white mt-1">{stat.label}</span>
                      <span className="text-[10px] text-zinc-400 font-mono mt-0.5">{stat.detail}</span>
                    </div>
                  ))}
                </div>

                {/* Sections */}
                <div className="space-y-8 text-zinc-300 font-light leading-relaxed text-sm sm:text-base">
                  {activeArticle.sections.map((sec, i) => (
                    <div key={i} className="space-y-3">
                      <h3 className="text-xl font-serif text-white font-medium">{sec.heading}</h3>
                      {sec.paragraphs.map((para, pIdx) => (
                        <p key={pIdx} className="leading-relaxed">
                          {para}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>

                {/* Pull Quote */}
                {activeArticle.quote && (
                  <div className="p-6 rounded-xl bg-[#d4af37]/5 border-l-2 border-[#d4af37] space-y-3">
                    <Quote size={24} className="text-[#d4af37]/60" />
                    <p className="text-base sm:text-lg italic font-serif text-zinc-200">
                      "{activeArticle.quote.text}"
                    </p>
                    <div className="text-xs font-mono text-[#d4af37]">
                      — {activeArticle.quote.author}, <span className="text-zinc-400">{activeArticle.quote.role}</span>
                    </div>
                  </div>
                )}

                {/* Tags */}
                <div className="pt-6 border-t border-white/[0.08] flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono text-zinc-500 mr-2">TOPICS:</span>
                  {activeArticle.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs font-mono text-zinc-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="sticky bottom-0 z-20 flex items-center justify-between px-6 py-4 bg-[#0d0d12]/95 backdrop-blur-md border-t border-white/[0.08]">
                <span className="text-xs font-mono text-zinc-400">
                  ATELIER Research & Intelligence Platform
                </span>
                <Link
                  to="/signup"
                  onClick={() => setActiveArticle(null)}
                  className="px-4 py-2 rounded-full bg-[#d4af37] text-black text-xs font-mono font-semibold transition-all hover:bg-[#e5c992]"
                >
                  Enter Studio [ 4K ]
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="public-footer">
        <span>© 2026 ATELIER STUDIO</span>
        <span>RESEARCH & EDITORIAL PUBLICATIONS</span>
        <div>
          <Link to="/">Home</Link>
          <Link to="/photoshoot">Photoshoot Studio</Link>
          <Link to="/login">Log in</Link>
          <Link to="/signup">Get started</Link>
        </div>
      </footer>
    </div>
  )
}
