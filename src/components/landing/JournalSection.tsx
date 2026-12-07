import React, { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, ArrowUpRight, X, Quote } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { JOURNAL_ARTICLES, JournalArticle } from '../../lib/journal-data'

export const JournalSection: React.FC = () => {
  const [activeArticle, setActiveArticle] = useState<JournalArticle | null>(null)

  const latestPosts = JOURNAL_ARTICLES.slice(0, 3)

  return (
    <section className="py-24 border-t border-zinc-200/70 bg-white text-zinc-950 relative" id="journal">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Clean Blog Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
              Daily Blog
            </span>
            <h2 className="text-3xl sm:text-5xl font-serif font-light tracking-tight text-zinc-950">
              Latest from the <em className="italic text-zinc-600">studio journal.</em>
            </h2>
            <p className="mt-2.5 text-zinc-600 max-w-xl text-sm">
              Insights on AI-powered fashion photography, virtual try-on, and creative automation.
            </p>
          </div>

          <Link
            to="/journal"
            className="px-5 py-2.5 rounded-full bg-zinc-100 hover:bg-zinc-200 text-xs font-medium text-zinc-950 transition-all inline-flex items-center gap-2 self-start sm:self-auto shrink-0"
          >
            <span>View all articles</span>
            <ArrowUpRight size={14} />
          </Link>
        </div>

        {/* Uniform 3-Column Daily Blog Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {latestPosts.map((article) => (
            <article
              key={article.id}
              onClick={() => setActiveArticle(article)}
              className="group cursor-pointer rounded-2xl bg-white border border-zinc-200/90 hover:border-zinc-400 transition-all overflow-hidden flex flex-col"
            >
              <div className="aspect-video w-full overflow-hidden bg-zinc-100">
                <img
                  src={article.coverImage}
                  alt={article.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <time className="text-xs text-zinc-500 block mb-2">
                    {article.date}
                  </time>
                  <h3 className="text-lg font-medium text-zinc-950 group-hover:text-zinc-700 transition-colors leading-snug line-clamp-2 mb-2.5">
                    {article.title}
                  </h3>
                  <p className="text-sm text-zinc-600 line-clamp-3 leading-relaxed mb-5">
                    {article.summary}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-950 group-hover:gap-2.5 transition-all">
                  <span>Read more</span>
                  <ArrowRight size={13} />
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Full Article Reader Modal */}
      <AnimatePresence>
        {activeArticle && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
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
                <button
                  onClick={() => setActiveArticle(null)}
                  className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors"
                  aria-label="Close article modal"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Article Body */}
              <div className="overflow-y-auto p-6 sm:p-10 space-y-8">
                {/* Hero Title */}
                <div>
                  <h2 className="text-2xl sm:text-4xl font-serif font-light text-white leading-tight mb-3">
                    {activeArticle.title}
                  </h2>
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
    </section>
  )
}
