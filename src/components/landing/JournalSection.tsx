import React, { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, BookOpen, Clock, Calendar, Sparkles, ChevronRight, X, Quote } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { JOURNAL_ARTICLES, JournalArticle } from '../../lib/journal-data'

export const JournalSection: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [activeArticle, setActiveArticle] = useState<JournalArticle | null>(null)

  const categories = ['All', 'Case Study', 'AI Engineering', 'Industry Report', 'Color Science']

  const filteredArticles = selectedCategory === 'All'
    ? JOURNAL_ARTICLES
    : JOURNAL_ARTICLES.filter((a) => a.category === selectedCategory)

  const featured = filteredArticles[0] || JOURNAL_ARTICLES[0]
  const rest = filteredArticles.slice(1)

  return (
    <section className="py-24 border-t border-white/[0.08] bg-[#070709] text-[#f4f4f7] relative" id="journal">
      {/* Subtle ambient lighting */}
      <div className="absolute top-1/4 left-10 w-96 h-96 bg-[#d4af37]/5 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-96 h-96 bg-blue-500/5 blur-3xl rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 pb-8 border-b border-white/[0.06] gap-6">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#d4af37]" />
              <span className="font-mono text-xs uppercase tracking-widest text-[#d4af37]">
                [ 06 — EDITORIAL JOURNAL & CASE STUDIES ]
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-light tracking-tight text-white font-serif">
              Fashion-Tech Intelligence<br />
              <span className="italic text-[#d4af37]">& Empirical Case Studies.</span>
            </h2>
            <p className="mt-3 text-zinc-400 max-w-xl text-sm sm:text-base">
              Peer-reviewed technical whitepapers, brand transformation audits, and production economics
              benchmarked against 45 global couture and e-commerce enterprises.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/journal"
              className="px-5 py-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] hover:border-[#d4af37]/40 text-xs font-mono text-zinc-200 hover:text-white transition-all flex items-center gap-2"
            >
              <span>Explore All Publications</span>
              <ArrowUpRight size={14} className="text-[#d4af37]" />
            </Link>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2 mb-10">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-mono transition-all ${
                  isActive
                    ? 'bg-[#d4af37] text-black font-semibold shadow-[0_0_15px_rgba(212,175,55,0.35)]'
                    : 'bg-white/[0.03] text-zinc-400 hover:text-white border border-white/[0.06] hover:border-white/20'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>

        {/* Featured Card */}
        {featured && (
          <div className="mb-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl bg-white/[0.02] border border-white/[0.08] hover:border-[#d4af37]/30 transition-all overflow-hidden group">
              {/* Image side */}
              <div className="lg:col-span-7 relative h-72 sm:h-96 lg:h-auto overflow-hidden">
                <img
                  src={featured.coverImage}
                  alt={featured.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent lg:hidden" />
                <div className="absolute top-4 left-4 z-10">
                  <span className="px-3 py-1 rounded-full bg-black/70 backdrop-blur-md border border-[#d4af37]/40 text-[#d4af37] font-mono text-[10px] uppercase font-bold tracking-wider">
                    {featured.badge}
                  </span>
                </div>
              </div>

              {/* Text side */}
              <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
                <div>
                  <div className="hidden lg:flex items-center gap-2 mb-4">
                    <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.1] text-[#d4af37] font-mono text-[10px] uppercase font-bold tracking-wider">
                      {featured.badge}
                    </span>
                    <span className="text-zinc-500 font-mono text-xs">·</span>
                    <span className="text-zinc-400 font-mono text-xs flex items-center gap-1">
                      <Clock size={12} /> {featured.readTime}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-light text-white font-serif leading-snug mb-3 group-hover:text-[#e5c992] transition-colors">
                    {featured.title}
                  </h3>

                  <p className="text-sm text-zinc-300 leading-relaxed mb-6 font-light">
                    {featured.summary}
                  </p>

                  {/* Key Stats Grid */}
                  <div className="grid grid-cols-2 gap-3 mb-6 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                    {featured.keyStats.slice(0, 2).map((stat, i) => (
                      <div key={i} className="flex flex-col">
                        <span className="text-lg font-mono font-bold text-[#d4af37]">{stat.value}</span>
                        <span className="text-[11px] font-mono text-zinc-400">{stat.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img
                      src={featured.author.avatar}
                      alt={featured.author.name}
                      className="w-9 h-9 rounded-full object-cover border border-[#d4af37]/30"
                    />
                    <div>
                      <div className="text-xs font-semibold text-white">{featured.author.name}</div>
                      <div className="text-[10px] text-zinc-400 font-mono">{featured.author.role}</div>
                    </div>
                  </div>

                  <button
                    onClick={() => setActiveArticle(featured)}
                    className="px-4 py-2 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(212,175,55,0.3)] whitespace-nowrap shrink-0"
                  >
                    <span>Read Article</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Secondary Articles Grid */}
        {rest.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {rest.map((article) => (
              <div
                key={article.id}
                className="rounded-xl bg-white/[0.02] border border-white/[0.08] hover:border-[#d4af37]/30 transition-all flex flex-col justify-between overflow-hidden group hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
              >
                <div>
                  <div className="relative h-48 overflow-hidden">
                    <img
                      src={article.coverImage}
                      alt={article.title}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md border border-white/10 text-[#d4af37] font-mono text-[9px] uppercase font-bold tracking-wider">
                        {article.badge}
                      </span>
                    </div>
                    <div className="absolute bottom-3 right-3 text-zinc-400 font-mono text-[10px] flex items-center gap-1 bg-black/60 px-2 py-0.5 rounded-md">
                      <Clock size={11} /> {article.readTime}
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="text-zinc-400 font-mono text-[10px] mb-2 uppercase tracking-wider">
                      {article.category} · {article.date}
                    </div>
                    <h4 className="text-lg font-serif text-white group-hover:text-[#e5c992] transition-colors leading-snug mb-2.5">
                      {article.title}
                    </h4>
                    <p className="text-xs text-zinc-400 line-clamp-3 leading-relaxed mb-4">
                      {article.summary}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0 border-t border-white/[0.04] mt-auto">
                  <div className="pt-3 flex items-center justify-between">
                    <div className="text-[11px] text-zinc-400 font-mono truncate max-w-[150px]">
                      {article.author.name}
                    </div>
                    <button
                      onClick={() => setActiveArticle(article)}
                      className="text-xs font-mono text-[#d4af37] hover:text-[#f4e2ab] flex items-center gap-1 transition-colors"
                    >
                      <span>Read</span>
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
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
