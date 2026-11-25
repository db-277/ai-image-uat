import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState, useMemo } from 'react'
import { toast } from 'sonner'
import {
  BookImage,
  CloudUpload,
  Plus,
  Search,
  SlidersHorizontal,
  X,
  Sparkles,
  Layers,
  ShieldCheck,
  Check,
  ArrowRight,
  ArrowUpRight,
  Eye,
  Camera,
  Palette,
  FileCheck2,
  Copy,
  Download,
  Filter,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Status } from '../../components/ui'
import { useStudioStore } from '../../stores/useStudioStore'

export const Route = createFileRoute('/app/catalog')({ component: CollectionDnaStudio })

export interface CollectionSkuItem {
  id: string
  name: string
  sku: string
  category: 'Ethnic Bridal' | 'Sartorial Suiting' | 'Evening Gowns' | 'Avant-Garde'
  fabric: string
  gsm: number
  status: 'Ready' | 'In review' | 'Processing'
  image: string
  renderImage: string
  modelAssigned: string
  shotsCompleted: number
  totalShots: number
  zariLock: boolean
  deltaE: number
}

const INITIAL_SKUS: CollectionSkuItem[] = [
  {
    id: 'sku-01',
    name: 'Royal Crimson Banarasi Zari Saree',
    sku: 'SS26-014',
    category: 'Ethnic Bridal',
    fabric: '100% Pure Mulberry Silk with Gold Electroplated Zari',
    gsm: 580,
    status: 'Ready',
    image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=600&q=85',
    renderImage: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=600&q=85',
    modelAssigned: 'Mira K. (Mumbai Heritage)',
    shotsCompleted: 4,
    totalShots: 4,
    zariLock: true,
    deltaE: 1.1,
  },
  {
    id: 'sku-02',
    name: 'Virgin Wool Houndstooth Overcoat',
    sku: 'SS26-021',
    category: 'Sartorial Suiting',
    fabric: 'Italian Virgin Wool Twill with Horn Buttons',
    gsm: 460,
    status: 'Ready',
    image: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=85',
    renderImage: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=85',
    modelAssigned: 'Julian V. (Milanese Loft)',
    shotsCompleted: 4,
    totalShots: 4,
    zariLock: false,
    deltaE: 0.9,
  },
  {
    id: 'sku-03',
    name: 'Emerald Peacock Silk Kanchipuram',
    sku: 'SS26-028',
    category: 'Ethnic Bridal',
    fabric: 'Handloom Kanchipuram Heavy Brocade Silk',
    gsm: 620,
    status: 'In review',
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=85',
    renderImage: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=85',
    modelAssigned: 'Priya S. (Jaipur Palace)',
    shotsCompleted: 3,
    totalShots: 4,
    zariLock: true,
    deltaE: 1.2,
  },
  {
    id: 'sku-04',
    name: 'Liquid Duchesse Satin Runway Gown',
    sku: 'SS26-035',
    category: 'Evening Gowns',
    fabric: 'Heavy Silk Duchesse Satin with Architectural Train',
    gsm: 380,
    status: 'Ready',
    image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=600&q=85',
    renderImage: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=600&q=85',
    modelAssigned: 'Elena R. (Paris Daylight)',
    shotsCompleted: 4,
    totalShots: 4,
    zariLock: false,
    deltaE: 1.0,
  },
  {
    id: 'sku-05',
    name: '14oz Raw Tokyo Selvedge Denim Jacket',
    sku: 'SS26-042',
    category: 'Avant-Garde',
    fabric: 'Kuroki Mill Ring-Spun Indigo Denim with Red Selvedge ID',
    gsm: 480,
    status: 'Processing',
    image: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=600&q=85',
    renderImage: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=85',
    modelAssigned: 'Kenji T. (Tokyo Brutalist)',
    shotsCompleted: 2,
    totalShots: 4,
    zariLock: false,
    deltaE: 0.8,
  },
  {
    id: 'sku-06',
    name: 'Double-Breasted Cashmere Blazer',
    sku: 'SS26-049',
    category: 'Sartorial Suiting',
    fabric: 'Loro Piana Mongolian 100% Cashmere',
    gsm: 410,
    status: 'Ready',
    image: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=85',
    renderImage: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=85',
    modelAssigned: 'Aarav P. (Milan Architectural)',
    shotsCompleted: 4,
    totalShots: 4,
    zariLock: false,
    deltaE: 0.9,
  },
]

export function CollectionDnaStudio() {
  const navigate = useNavigate()
  const setSelectedModelId = useStudioStore((s) => s.setSelectedModelId)

  const [collectionName, setCollectionName] = useState('Autumn / Winter 26 — Sovereign Draperies')
  const [collectionSeason] = useState('Fall/Winter 2026 Haute Couture')
  const [skus, setSkus] = useState<CollectionSkuItem[]>(INITIAL_SKUS)
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSkuForPlan, setActiveSkuForPlan] = useState<CollectionSkuItem | null>(null)

  // New SKU Modal State
  const [isNewSkuOpen, setIsNewSkuOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newSkuCode, setNewSkuCode] = useState('')
  const [newCategory, setNewCategory] = useState<CollectionSkuItem['category']>('Ethnic Bridal')
  const [newFabric, setNewFabric] = useState('')
  const [newGsm, setNewGsm] = useState(500)

  const categories = ['All', 'Ethnic Bridal', 'Sartorial Suiting', 'Evening Gowns', 'Avant-Garde']

  const filteredSkus = useMemo(() => {
    return skus.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory
      const query = searchQuery.toLowerCase().trim()
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.sku.toLowerCase().includes(query) ||
        item.fabric.toLowerCase().includes(query) ||
        item.modelAssigned.toLowerCase().includes(query)
      return matchesCat && matchesSearch
    })
  }, [skus, selectedCategory, searchQuery])

  const totalAssetsReady = skus.reduce((acc, curr) => acc + curr.shotsCompleted, 0)
  const totalAssetsPlanned = skus.reduce((acc, curr) => acc + curr.totalShots, 0)

  const handleCreateSkuSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !newSkuCode.trim()) {
      toast.error('Please enter product title and SKU code.')
      return
    }

    const created: CollectionSkuItem = {
      id: `sku-${Date.now()}`,
      name: newTitle,
      sku: newSkuCode.toUpperCase(),
      category: newCategory,
      fabric: newFabric || 'Custom Heritage Textile Blend',
      gsm: Number(newGsm) || 450,
      status: 'In review',
      image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=600&q=85',
      renderImage: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=600&q=85',
      modelAssigned: 'Mira K. (Mumbai Heritage)',
      shotsCompleted: 1,
      totalShots: 4,
      zariLock: newCategory === 'Ethnic Bridal',
      deltaE: 1.1,
    }

    setSkus([created, ...skus])
    toast.success(`SKU ${created.sku} added to Collection DNA.`)
    setIsNewSkuOpen(false)
    setNewTitle('')
    setNewSkuCode('')
    setNewFabric('')
  }

  const handleLaunchStudio = (sku: CollectionSkuItem) => {
    toast.success(`Directing ${sku.name} (${sku.sku}) in Visual Universe Studio.`)
    navigate({ to: '/app/photoshoot' })
  }

  return (
    <div className="page-stack space-y-8 text-[#f4f4f7]">
      {/* 1. Header & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-white/[0.08] gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-2 h-2 rounded-full bg-[#d4af37]" />
            <span className="font-mono text-xs text-[#d4af37] uppercase tracking-wider">
              [ COLLECTION DNA STUDIO · PRODUCT CONSISTENCY ]
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-light text-white leading-tight">
            Collections, <em className="text-[#d4af37]">in Absolute Rhythm.</em>
          </h1>
          <p className="mt-1 text-sm text-zinc-400 font-light max-w-2xl">
            Define collection-level creative rules, colorway constancy, and garment categorization.
            Ensure weave and lighting integrity across all 4K catalogue deliverables.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsNewSkuOpen(true)}
            className="px-4 py-2.5 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(212,175,55,0.3)]"
          >
            <Plus size={14} />
            <span>Add Garment SKU</span>
          </button>
        </div>
      </div>

      {/* 2. Collection DNA Spec Card & Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 sm:p-7 rounded-2xl bg-white/[0.02] border border-white/[0.08]">
        {/* Identity side */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[#d4af37] font-mono text-[10px] uppercase font-bold tracking-wider">
              ACTIVE COLLECTION DNA
            </span>
            <span className="text-zinc-500 font-mono text-xs">·</span>
            <span className="text-zinc-400 font-mono text-xs">{collectionSeason}</span>
          </div>

          <h2 className="text-2xl font-serif text-white">{collectionName}</h2>

          <p className="text-xs text-zinc-300 font-light leading-relaxed">
            A transatlantic juxtaposition of royal handloom zari textiles and Italian virgin wool
            tailoring. Garment silhouette boundaries are locked with strict Cook-Torrance specular
            highlights and Delta-E &lt; 1.4 chromatic bounding.
          </p>

          {/* Colorway Palette Swatches */}
          <div className="pt-2">
            <div className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-2">
              <Palette size={13} className="text-[#d4af37]" />
              <span>COLLECTION PALETTE & COLORWAY CODES</span>
            </div>
            <div className="flex items-center gap-2.5">
              {[
                { hex: '#8b1e2f', name: 'Carmine' },
                { hex: '#d4af37', name: 'Zari Gold' },
                { hex: '#22222b', name: 'Charcoal' },
                { hex: '#f5f2eb', name: 'Silk Ivory' },
                { hex: '#0f4c3a', name: 'Peacock' },
              ].map((swatch, i) => (
                <div key={i} className="flex items-center gap-1.5 group cursor-pointer" title={swatch.name}>
                  <span
                    className="w-6 h-6 rounded-full border border-white/20 shadow-md transition-transform group-hover:scale-110"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <span className="text-[10px] font-mono text-zinc-400 hidden sm:inline">{swatch.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* DNA Consistency Rules Box */}
        <div className="lg:col-span-5 p-5 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col justify-between">
          <div>
            <div className="text-xs font-mono font-semibold text-white mb-3 flex items-center gap-2">
              <ShieldCheck size={15} className="text-[#d4af37]" />
              <span>COLLECTION-LEVEL CONSISTENCY RULES</span>
            </div>
            <ul className="space-y-2 text-xs font-mono text-zinc-300">
              <li className="flex items-center gap-2">
                <Check size={13} className="text-emerald-400" />
                <span>Zari & Metallic Reflectance Lock: <strong>ENFORCED</strong></span>
              </li>
              <li className="flex items-center gap-2">
                <Check size={13} className="text-emerald-400" />
                <span>Delta-E Tolerance: <strong>ΔE &lt; 1.4 (P3 Profile)</strong></span>
              </li>
              <li className="flex items-center gap-2">
                <Check size={13} className="text-emerald-400" />
                <span>Camera Direction: <strong>85mm F/1.4 Diffuse Daylight</strong></span>
              </li>
              <li className="flex items-center gap-2">
                <Check size={13} className="text-emerald-400" />
                <span>Commercial Release Clearance: <strong>100% Cleared</strong></span>
              </li>
            </ul>
          </div>

          <div className="pt-4 border-t border-white/[0.06] mt-4 flex items-center justify-between text-xs font-mono">
            <span className="text-zinc-400">BATCH READINESS:</span>
            <span className="text-[#d4af37] font-bold">
              {totalAssetsReady} / {totalAssetsPlanned} ASSETS GENERATED
            </span>
          </div>
        </div>
      </div>

      {/* 3. Summary Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
          <div className="text-[10px] font-mono text-zinc-400 uppercase">ACTIVE SKUS</div>
          <div className="text-2xl font-mono font-bold text-white mt-1">{skus.length} Items</div>
          <div className="text-[10px] font-mono text-zinc-500 mt-0.5">Across 4 styling categories</div>
        </div>
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
          <div className="text-[10px] font-mono text-zinc-400 uppercase">SHOT PLAN DENSITY</div>
          <div className="text-2xl font-mono font-bold text-[#d4af37] mt-1">4 Shots / SKU</div>
          <div className="text-[10px] font-mono text-zinc-500 mt-0.5">Frontal, 45°, Macro & Back</div>
        </div>
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
          <div className="text-[10px] font-mono text-zinc-400 uppercase">4K EXPORT STATUS</div>
          <div className="text-2xl font-mono font-bold text-emerald-400 mt-1">
            {Math.round((totalAssetsReady / totalAssetsPlanned) * 100)}%
          </div>
          <div className="text-[10px] font-mono text-zinc-500 mt-0.5">{totalAssetsReady} of {totalAssetsPlanned} rendered</div>
        </div>
        <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
          <div className="text-[10px] font-mono text-zinc-400 uppercase">FIDELITY INDEX</div>
          <div className="text-2xl font-mono font-bold text-white mt-1">99.8%</div>
          <div className="text-[10px] font-mono text-zinc-500 mt-0.5">Mean ΔE = 0.98</div>
        </div>
      </div>

      {/* 4. Filter and Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono transition-all ${
                  isActive
                    ? 'bg-[#d4af37] text-black font-semibold shadow-[0_0_12px_rgba(212,175,55,0.3)]'
                    : 'bg-white/[0.03] text-zinc-400 hover:text-white border border-white/[0.06] hover:border-white/20'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by SKU, fabric, or model..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] focus:border-[#d4af37]/60 text-white text-xs font-mono placeholder:text-zinc-500 outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 5. Interactive SKU Table */}
      <div className="rounded-2xl bg-white/[0.02] border border-white/[0.08] overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-400">
          <span className="font-semibold text-white">GARMENT SKUS IN THIS COLLECTION ({filteredSkus.length})</span>
          <span>DISPLAY P3 CALIBRATED · 4K DIRECT</span>
        </div>

        <div className="divide-y divide-white/[0.04]">
          {filteredSkus.map((sku) => (
            <div
              key={sku.id}
              className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors group"
            >
              {/* Product Info with Thumbnails */}
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-20 rounded-lg overflow-hidden border border-white/[0.1] shrink-0 bg-black">
                  <img
                    src={sku.renderImage}
                    alt={sku.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {sku.zariLock && (
                    <span
                      className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 border border-[#d4af37]/50 text-[#d4af37] text-[8px] font-mono font-bold"
                      title="Zari Thread Reflectance Locked"
                    >
                      ZARI
                    </span>
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold text-[#d4af37]">{sku.sku}</span>
                    <span className="text-zinc-600 font-mono text-xs">·</span>
                    <span className="text-[10px] font-mono uppercase text-zinc-400 px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">
                      {sku.category}
                    </span>
                  </div>
                  <h3 className="text-base font-serif text-white group-hover:text-[#e5c992] transition-colors">
                    {sku.name}
                  </h3>
                  <div className="text-xs text-zinc-400 font-mono mt-0.5">
                    {sku.fabric} · <span className="text-zinc-500">{sku.gsm} GSM</span>
                  </div>
                </div>
              </div>

              {/* Direction Telemetry */}
              <div className="flex flex-wrap items-center gap-6 text-xs font-mono">
                <div>
                  <div className="text-[10px] text-zinc-500 uppercase">MODEL CASTING</div>
                  <div className="text-zinc-200 mt-0.5">{sku.modelAssigned}</div>
                </div>

                <div>
                  <div className="text-[10px] text-zinc-500 uppercase">SHOT PLAN</div>
                  <div className="text-zinc-200 mt-0.5 flex items-center gap-1.5">
                    <span className="text-[#d4af37] font-bold">{sku.shotsCompleted} / {sku.totalShots}</span>
                    <span className="text-zinc-500">Shots</span>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] text-zinc-500 uppercase">COLOR DRIFT</div>
                  <div className="text-emerald-400 mt-0.5 font-bold">ΔE = {sku.deltaE}</div>
                </div>

                <div>
                  <Status>{sku.status}</Status>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveSkuForPlan(sku)}
                    className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-colors"
                    title="View 4-Shot Plan"
                  >
                    <Eye size={15} />
                  </button>
                  <button
                    onClick={() => handleLaunchStudio(sku)}
                    className="px-3.5 py-1.5 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold transition-all flex items-center gap-1 shadow-[0_0_10px_rgba(212,175,55,0.25)]"
                  >
                    <span>Direct</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Batch Shot Plan Inspection Modal */}
      <AnimatePresence>
        {activeSkuForPlan && (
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
                    <span className="text-xs font-mono text-[#d4af37] font-bold">{activeSkuForPlan.sku}</span>
                    <span className="text-zinc-600 font-mono">·</span>
                    <span className="text-xs font-mono text-zinc-400">4-SHOT EDITORIAL PLAN</span>
                  </div>
                  <h3 className="text-xl font-serif text-white mt-1">{activeSkuForPlan.name}</h3>
                </div>
                <button
                  onClick={() => setActiveSkuForPlan(null)}
                  className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              {/* 4 Shots Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { tag: 'SHOT A', label: 'Frontal Editorial', framing: 'Full Body · Eye-Level' },
                  { tag: 'SHOT B', label: '45° Sartorial Turn', framing: 'Full Body · Walking Motion' },
                  { tag: 'SHOT C', label: 'Textile Macro Zoom', framing: 'Close-Up · Weave Detail' },
                  { tag: 'SHOT D', label: 'Back Silhouette & Drape', framing: '3/4 Body · Train Fall' },
                ].map((shot, i) => (
                  <div key={i} className="rounded-xl overflow-hidden border border-white/[0.08] bg-black/40 flex flex-col justify-between">
                    <div className="relative h-44">
                      <img
                        src={activeSkuForPlan.renderImage}
                        alt={shot.label}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 border border-white/10 text-[9px] font-mono text-[#d4af37] font-bold">
                        {shot.tag}
                      </span>
                      <span className="absolute bottom-2 right-2 p-1 rounded-full bg-emerald-500/90 text-black">
                        <Check size={11} strokeWidth={3} />
                      </span>
                    </div>
                    <div className="p-3 bg-white/[0.02]">
                      <div className="text-xs font-mono font-semibold text-white">{shot.label}</div>
                      <div className="text-[10px] font-mono text-zinc-400 mt-0.5">{shot.framing}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Telemetry Footer */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-400">
                <div>
                  <span className="text-zinc-500">ASSIGNED MODEL:</span>{' '}
                  <span className="text-white font-semibold">{activeSkuForPlan.modelAssigned}</span>
                </div>
                <div>
                  <span className="text-zinc-500">CHROMATIC ACCURACY:</span>{' '}
                  <span className="text-emerald-400 font-bold">ΔE = {activeSkuForPlan.deltaE}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setActiveSkuForPlan(null)}
                  className="px-4 py-2 rounded-full border border-white/[0.1] text-xs font-mono text-zinc-300 hover:text-white"
                >
                  Close Plan
                </button>
                <button
                  onClick={() => {
                    handleLaunchStudio(activeSkuForPlan)
                    setActiveSkuForPlan(null)
                  }}
                  className="px-5 py-2 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold flex items-center gap-1.5"
                >
                  <span>Launch in Studio</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 7. New SKU Form Modal */}
      <AnimatePresence>
        {isNewSkuOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg bg-[#0e0e13] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8"
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] mb-5">
                <div>
                  <h3 className="text-xl font-serif text-white">Add Collection Garment SKU</h3>
                  <p className="text-xs text-zinc-400 font-mono mt-0.5">Define garment metadata & weave spec</p>
                </div>
                <button
                  onClick={() => setIsNewSkuOpen(false)}
                  className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateSkuSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">PRODUCT TITLE</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ivory Chanderi Silk Angrakha"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-mono text-zinc-400 mb-1">SKU CODE</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. SS26-055"
                      value={newSkuCode}
                      onChange={(e) => setNewSkuCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-zinc-400 mb-1">CATEGORY</label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#14141c] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                    >
                      <option value="Ethnic Bridal">Ethnic Bridal</option>
                      <option value="Sartorial Suiting">Sartorial Suiting</option>
                      <option value="Evening Gowns">Evening Gowns</option>
                      <option value="Avant-Garde">Avant-Garde</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">FABRIC SPECIFICATION</label>
                  <input
                    type="text"
                    placeholder="e.g. 100% Raw Chanderi Silk with Silver Zari Border"
                    value={newFabric}
                    onChange={(e) => setNewFabric(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-zinc-400 mb-1">GSM (WEIGHT IN GRAMS/M²)</label>
                  <input
                    type="number"
                    value={newGsm}
                    onChange={(e) => setNewGsm(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-white text-xs font-mono focus:border-[#d4af37] outline-none"
                  />
                </div>

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setIsNewSkuOpen(false)}
                    className="px-4 py-2 rounded-full border border-white/[0.1] text-xs font-mono text-zinc-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[#d4af37] hover:bg-[#e5c992] text-black text-xs font-mono font-semibold"
                  >
                    Save to Collection DNA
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
