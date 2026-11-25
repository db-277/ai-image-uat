import { createFileRoute, useNavigate } from '@tanstack/react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { campaignSchema, type CampaignInput } from '../../lib/schemas'
import {
  ArrowUpRight,
  CalendarDays,
  Plus,
  Sparkles,
  Layers3,
  Users,
  Camera,
  Film,
  CheckCircle2,
  Clock,
  Download,
  Share2,
  Eye,
  X,
  FileCheck2,
  Sliders,
  Check,
} from 'lucide-react'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { Status } from '../../components/ui'
import { CASTING_ROSTER } from '../../components/studio/ModelCastingDrawer'

export const Route = createFileRoute('/app/campaigns')({ component: CampaignComposer })

export interface CampaignStory {
  id: string
  title: string
  collection: string
  status: 'Ready' | 'In review' | 'Processing'
  deliverablesCount: number
  dueDate: string
  coverImage: string
  concept: string
  lightingMood: string
  assignedModels: string[]
  assignedSkus: string[]
  channels: {
    name: string
    ratio: string
    count: number
  }[]
}

const INITIAL_CAMPAIGNS: CampaignStory[] = [
  {
    id: 'camp-01',
    title: 'Sovereign Draperies: Autumn in Motion',
    collection: 'Autumn / Winter 26 Haute Couture',
    status: 'In review',
    deliverablesCount: 16,
    dueDate: '2026-11-28',
    coverImage: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=90',
    concept: 'A photographic investigation of weight, fluid drape, and metallic zari reflectance under dramatic daylight.',
    lightingMood: 'Milanese Chiaroscuro Daylight · 85mm F/1.4',
    assignedModels: ['Mira K. (Mumbai)', 'Julian V. (Milan)'],
    assignedSkus: ['SS26-014', 'SS26-021', 'SS26-035'],
    channels: [
      { name: 'Billboard / Print', ratio: '16:9 / 4K', count: 4 },
      { name: 'Editorial Lookbook', ratio: '4:5 / 4K', count: 8 },
      { name: 'Storefront Catalog', ratio: '3:4 / 2K', count: 12 },
      { name: 'Runway Stories', ratio: '9:16 / HD', count: 6 },
    ],
  },
  {
    id: 'camp-02',
    title: 'The Architecture of Form',
    collection: 'Milanese Sartorial Bespoke',
    status: 'Ready',
    deliverablesCount: 12,
    dueDate: '2026-12-05',
    coverImage: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=90',
    concept: 'Sharp peak lapels, virgin wool houndstooth, and brutalist geometric angles against cast shadows.',
    lightingMood: 'High-Key North Skylight Studio',
    assignedModels: ['Julian V. (Milan)', 'Kenji T. (Tokyo)'],
    assignedSkus: ['SS26-021', 'SS26-049'],
    channels: [
      { name: 'Billboard / Print', ratio: '16:9 / 4K', count: 2 },
      { name: 'Editorial Lookbook', ratio: '4:5 / 4K', count: 6 },
      { name: 'Storefront Catalog', ratio: '3:4 / 2K', count: 8 },
    ],
  },
  {
    id: 'camp-03',
    title: 'Nocturnal Selvedge & Silver Gleam',
    collection: 'Contemporary Avant-Garde',
    status: 'Processing',
    deliverablesCount: 8,
    dueDate: '2026-12-14',
    coverImage: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1200&q=90',
    concept: 'Heavy ring-spun 14oz Japanese denim juxtaposed with fluid silk blouses under Tokyo neon reflections.',
    lightingMood: 'Atmospheric Wet Asphalt & Cold Rimlight',
    assignedModels: ['Kenji T. (Tokyo)'],
    assignedSkus: ['SS26-042'],
    channels: [
      { name: 'Social Stories', ratio: '9:16 / HD', count: 6 },
      { name: 'Lookbook', ratio: '4:5 / 4K', count: 4 },
    ],
  },
]

export function CampaignComposer() {
  const navigate = useNavigate()
  const [campaigns, setCampaigns] = useState<CampaignStory[]>(INITIAL_CAMPAIGNS)
  const [activeStory, setActiveStory] = useState<CampaignStory | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  // Creation form state
  const [title, setTitle] = useState('')
  const [collection, setCollection] = useState('Autumn / Winter 26 Haute Couture')
  const [concept, setConcept] = useState('')
  const [lighting, setLighting] = useState('Milanese Chiaroscuro Daylight · 85mm F/1.4')
  const [primaryModel, setPrimaryModel] = useState('Mira K. (Mumbai Heritage)')
  const [targetDate, setTargetDate] = useState('2026-12-20')

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('Please enter a campaign title.')
      return
    }

    const created: CampaignStory = {
      id: `camp-${Date.now()}`,
      title,
      collection,
      status: 'In review',
      deliverablesCount: 12,
      dueDate: targetDate,
      coverImage: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=1200&q=90',
      concept: concept || 'High-fashion campaign brief directing lighting and demographic drapes.',
      lightingMood: lighting,
      assignedModels: [primaryModel],
      assignedSkus: ['SS26-014', 'SS26-021'],
      channels: [
        { name: 'Billboard / Print', ratio: '16:9 / 4K', count: 2 },
        { name: 'Editorial Lookbook', ratio: '4:5 / 4K', count: 6 },
        { name: 'Storefront Catalog', ratio: '3:4 / 2K', count: 8 },
      ],
    }

    setCampaigns([created, ...campaigns])
    toast.success(`Campaign brief “${created.title}” created and assigned to ${primaryModel}.`)
    setIsCreateOpen(false)
    setTitle('')
    setConcept('')
  }

  const handleExportBrief = (camp: CampaignStory) => {
    toast.success(`Exporting multi-channel brief for ${camp.title} [4K / P3 Profile Ready].`)
  }

  const featured = campaigns[0]

  return (
    <div className="page-stack space-y-8 text-[#f4f4f7]">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-white/[0.08] gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-2 h-2 rounded-full bg-[#d4af37]" />
            <span className="font-mono text-xs text-[#d4af37] uppercase tracking-wider">
              [ CAMPAIGN COMPOSER · STORYBOARD & ART DIRECTION ]
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-light text-white leading-tight">
            Direct the <em className="text-[#d4af37]">Story.</em>
          </h1>
          <p className="mt-1 text-sm text-zinc-400 font-light max-w-2xl">
            Orchestrate multi-lookbook campaign briefs, creative composition, model casting pairings,
            and multi-channel deliverables from billboard 4K to e-commerce storefronts.
          </p>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2.5 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(212,175,55,0.3)] shrink-0"
        >
          <Plus size={14} />
          <span>New Campaign Brief</span>
        </button>
      </div>

      {/* 2. Featured Hero Campaign Storyboard */}
      {featured && (
        <div className="rounded-2xl bg-white/[0.02] border border-white/[0.08] hover:border-[#d4af37]/30 transition-all overflow-hidden grid grid-cols-1 lg:grid-cols-12 group">
          {/* Cover image side */}
          <div className="lg:col-span-7 relative h-72 sm:h-96 lg:h-auto overflow-hidden">
            <img
              src={featured.coverImage}
              alt={featured.title}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent lg:hidden" />
            <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-[#d4af37]/40 text-[#d4af37] font-mono text-[10px] uppercase font-bold tracking-wider">
                FEATURED CAMPAIGN BRIEF
              </span>
            </div>
            <div className="absolute bottom-4 left-4 z-10 hidden sm:block">
              <div className="px-3 py-1.5 rounded-lg bg-black/80 backdrop-blur-md border border-white/10 text-xs font-mono text-zinc-300">
                <span className="text-[#d4af37]">LIGHTING:</span> {featured.lightingMood}
              </div>
            </div>
          </div>

          {/* Details side */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="font-mono text-xs text-zinc-400 uppercase tracking-wider">
                  {featured.collection}
                </span>
                <span className="text-zinc-600 font-mono text-xs">·</span>
                <Status>{featured.status}</Status>
              </div>

              <h2 className="text-2xl sm:text-3xl font-serif text-white group-hover:text-[#e5c992] transition-colors mb-3">
                {featured.title}
              </h2>

              <p className="text-xs sm:text-sm text-zinc-300 font-light leading-relaxed mb-6">
                {featured.concept}
              </p>

              {/* Multi-Channel Deliverables Distribution */}
              <div className="space-y-2 mb-6">
                <div className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider">
                  MULTI-CHANNEL DELIVERABLES ({featured.deliverablesCount} PLANNED ASSETS)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {featured.channels.map((ch, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.05] flex items-center justify-between text-xs font-mono">
                      <div>
                        <div className="text-zinc-200 font-semibold">{ch.name}</div>
                        <div className="text-[10px] text-zinc-500">{ch.ratio}</div>
                      </div>
                      <span className="text-[#d4af37] font-bold">{ch.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Models & SKUs */}
              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-400 mb-6">
                <div>
                  <span className="text-zinc-500">CASTING:</span>{' '}
                  <span className="text-zinc-200">{featured.assignedModels.join(', ')}</span>
                </div>
                <div>
                  <span className="text-zinc-500">TARGET:</span>{' '}
                  <span className="text-white">{featured.dueDate}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3">
              <button
                onClick={() => setActiveStory(featured)}
                className="flex-1 py-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-mono text-white transition-all flex items-center justify-center gap-2"
              >
                <span>Inspect Storyboard</span>
                <Eye size={14} className="text-[#d4af37]" />
              </button>
              <button
                onClick={() => navigate({ to: '/app/photoshoot' })}
                className="px-5 py-2.5 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(212,175,55,0.3)]"
              >
                <span>Direct Look</span>
                <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Campaign Roster Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[#d4af37] uppercase tracking-wider font-semibold">
              ACTIVE CAMPAIGN ROSTER ({campaigns.length})
            </span>
          </div>
          <span className="text-xs font-mono text-zinc-500">SORTED BY LAUNCH DATE</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns.map((camp, index) => (
            <div
              key={camp.id}
              className="rounded-2xl bg-white/[0.02] border border-white/[0.08] hover:border-[#d4af37]/30 transition-all overflow-hidden flex flex-col justify-between group hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
            >
              <div>
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={camp.coverImage}
                    alt={camp.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute top-3 left-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-black/75 border border-white/10 text-[#d4af37] font-mono text-[9px] uppercase font-bold tracking-wider">
                      0{index + 1} // CAMPAIGN
                    </span>
                  </div>
                  <div className="absolute top-3 right-3">
                    <Status>{camp.status}</Status>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-zinc-300">
                    <span>{camp.deliverablesCount} Assets</span>
                    <span>Due {camp.dueDate}</span>
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider mb-1">
                    {camp.collection}
                  </div>
                  <h3 className="text-lg font-serif text-white group-hover:text-[#e5c992] transition-colors leading-snug mb-2">
                    {camp.title}
                  </h3>
                  <p className="text-xs text-zinc-400 font-light line-clamp-2 leading-relaxed mb-4">
                    {camp.concept}
                  </p>

                  <div className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.04] text-[11px] font-mono text-zinc-400 space-y-1">
                    <div className="truncate">
                      <span className="text-zinc-500">CASTING:</span> {camp.assignedModels.join(', ')}
                    </div>
                    <div className="truncate">
                      <span className="text-zinc-500">SKUS:</span> {camp.assignedSkus.join(', ')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-5 pt-0 border-t border-white/[0.04] mt-auto">
                <div className="pt-3 flex items-center justify-between">
                  <button
                    onClick={() => handleExportBrief(camp)}
                    className="text-xs font-mono text-zinc-400 hover:text-white flex items-center gap-1 transition-colors"
                    title="Export Brief"
                  >
                    <Download size={13} />
                    <span>Brief</span>
                  </button>

                  <button
                    onClick={() => setActiveStory(camp)}
                    className="text-xs font-mono text-[#d4af37] hover:text-[#f4e2ab] flex items-center gap-1 transition-colors"
                  >
                    <span>Inspect Storyboard</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Storyboard Detail Drawer Modal */}
      <AnimatePresence>
        {activeStory && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-3xl bg-[#0e0e13] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-[#d4af37] font-bold">CAMPAIGN STORYBOARD</span>
                    <span className="text-zinc-600 font-mono">·</span>
                    <span className="text-xs font-mono text-zinc-400">{activeStory.collection}</span>
                  </div>
                  <h3 className="text-2xl font-serif text-white mt-1">{activeStory.title}</h3>
                </div>
                <button
                  onClick={() => setActiveStory(null)}
                  className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Story Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <div className="text-[10px] font-mono text-zinc-500 uppercase">LIGHTING DIRECTIVE</div>
                  <div className="text-xs font-mono text-white font-medium mt-1">{activeStory.lightingMood}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <div className="text-[10px] font-mono text-zinc-500 uppercase">ASSIGNED TALENT</div>
                  <div className="text-xs font-mono text-[#d4af37] font-medium mt-1">{activeStory.assignedModels.join(', ')}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <div className="text-[10px] font-mono text-zinc-500 uppercase">DELIVERY DEADLINE</div>
                  <div className="text-xs font-mono text-emerald-400 font-medium mt-1">{activeStory.dueDate}</div>
                </div>
              </div>

              {/* Multi-channel breakdown */}
              <div>
                <div className="text-xs font-mono font-semibold text-white mb-2.5">
                  DELIVERABLE SPECIFICATIONS & ASPECT RATIOS
                </div>
                <div className="space-y-2">
                  {activeStory.channels.map((ch, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-center justify-between text-xs font-mono"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#d4af37]" />
                        <span className="text-white font-medium">{ch.name}</span>
                        <span className="text-zinc-500">[{ch.ratio}]</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400 font-semibold">{ch.count} Assets</span>
                        <span className="text-zinc-600">·</span>
                        <span className="text-zinc-400">4K Master</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                <button
                  onClick={() => setActiveStory(null)}
                  className="px-4 py-2 rounded-full border border-white/[0.1] text-xs font-mono text-zinc-300 hover:text-white"
                >
                  Close Storyboard
                </button>
                <button
                  onClick={() => {
                    handleExportBrief(activeStory)
                    setActiveStory(null)
                  }}
                  className="px-5 py-2 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold flex items-center gap-1.5 shadow-[0_0_12px_rgba(212,175,55,0.3)]"
                >
                  <Download size={14} />
                  <span>Download Brief Pack</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. Campaign Creation Wizard Modal */}
      <AnimatePresence>
        {isCreateOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg bg-[#0e0e13] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8"
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] mb-5">
                <div>
                  <h3 className="text-xl font-serif text-white">Create Campaign Brief</h3>
                  <p className="text-xs text-zinc-400 font-mono mt-0.5">Define storyboard concept & casting directives</p>
                </div>
                <button
                  onClick={() => setIsCreateOpen(false)}
                  className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">CAMPAIGN TITLE</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Royal Twilight: The Silk Monograph"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-mono text-zinc-400 mb-1">COLLECTION EDIT</label>
                    <input
                      type="text"
                      value={collection}
                      onChange={(e) => setCollection(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-zinc-400 mb-1">TARGET LAUNCH</label>
                    <input
                      type="date"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">PRIMARY MODEL CASTING</label>
                  <select
                    value={primaryModel}
                    onChange={(e) => setPrimaryModel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#14141c] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                  >
                    {CASTING_ROSTER.map((m) => (
                      <option key={m.id} value={`${m.name} (${m.ethnicity})`}>
                        {m.name} · {m.gender} · {m.ethnicity}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">LIGHTING DIRECTIVE</label>
                  <select
                    value={lighting}
                    onChange={(e) => setLighting(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#14141c] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                  >
                    <option value="Milanese Chiaroscuro Daylight · 85mm F/1.4">
                      Milanese Chiaroscuro Daylight · 85mm F/1.4
                    </option>
                    <option value="High-Key Parisian Studio Skylight · 50mm F/1.8">
                      High-Key Parisian Studio Skylight · 50mm F/1.8
                    </option>
                    <option value="Architectural Concrete Gallery · Dramatic Raking Light">
                      Architectural Concrete Gallery · Dramatic Raking Light
                    </option>
                    <option value="SoHo Sunset Loft · Warm Tungsten Rim">
                      SoHo Sunset Loft · Warm Tungsten Rim
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">CONCEPT & ART DIRECTION</label>
                  <textarea
                    rows={2}
                    placeholder="Describe the mood, movement, and silhouette focal points..."
                    value={concept}
                    onChange={(e) => setConcept(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none resize-none"
                  />
                </div>

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-4 py-2 rounded-full border border-white/[0.1] text-xs font-mono text-zinc-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold"
                  >
                    Generate Campaign Brief
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
