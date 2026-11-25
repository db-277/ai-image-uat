import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Eye,
  FileArchive,
  Filter,
  Grid,
  Info,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Maximize2,
  Search,
  Sliders,
  Sparkles,
  SplitSquareVertical,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { zipSync, strToU8 } from 'fflate';

export const Route = createFileRoute('/app/creations')({ component: Creations });

export interface CreationItem {
  id: string;
  title: string;
  category: string;
  sourceImage: string;
  renderImage: string;
  engine: string;
  resolution: string;
  aspectRatio: string;
  creditsUsed: number;
  date: string;
  prompt: string;
}

export const ARCHIVE_ITEMS: CreationItem[] = [
  {
    id: 'AT-8831',
    title: 'Crimson Banarasi Silk Drape',
    category: 'Ethnic Saree',
    sourceImage: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=85',
    renderImage: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=85',
    engine: 'Seedream 5.5',
    resolution: '4K',
    aspectRatio: '3:4',
    creditsUsed: 4,
    date: '2026-11-25',
    prompt: 'Editorial morning sunlight, soft natural drape, high-fashion silk texture, subtle golden hour reflections.',
  },
  {
    id: 'AT-8830',
    title: 'Structured Charcoal Double-Breasted Suit',
    category: 'Western Couture',
    sourceImage: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=85',
    renderImage: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=85',
    engine: 'Google Gemini 2.1',
    resolution: '4K',
    aspectRatio: '3:4',
    creditsUsed: 4,
    date: '2026-11-25',
    prompt: 'Milanese atelier architectural lighting, high contrast lapel shadow, crisp wool crepe texture.',
  },
  {
    id: 'AT-8829',
    title: 'Emerald Raw Silk Anarkali Gown',
    category: 'Ethnic Couture',
    sourceImage: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=85',
    renderImage: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=85',
    engine: 'Seedream 5.5',
    resolution: '2K',
    aspectRatio: '3:4',
    creditsUsed: 2,
    date: '2026-11-24',
    prompt: 'Volumetric drape flare, royal heritage backdrop, soft wind movement in dupatta.',
  },
  {
    id: 'AT-8828',
    title: 'Ivory Minimalist Streetwear Set',
    category: 'Streetwear',
    sourceImage: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=85',
    renderImage: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=85',
    engine: 'GPT Image 2.5',
    resolution: '2K',
    aspectRatio: '1:1',
    creditsUsed: 2,
    date: '2026-11-23',
    prompt: 'Tokyo Shibuya daylight overcast, brutalist concrete wall, relaxed draping.',
  },
  {
    id: 'AT-8827',
    title: 'Pastel Floral Organza Saree',
    category: 'Ethnic Saree',
    sourceImage: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=85',
    renderImage: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=85',
    engine: 'Fal.ai Flux Pro',
    resolution: '1K',
    aspectRatio: '3:4',
    creditsUsed: 1,
    date: '2026-11-22',
    prompt: 'Sheer translucent organza weave, gentle summer garden breeze, pastel floral hues.',
  },
];

export function Creations() {
  const [items] = useState<CreationItem[]>(ARCHIVE_ITEMS);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Selected items for batch ZIP download
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isExportingZip, setIsExportingZip] = useState(false);

  // Lightbox Modal state
  const [activeLightboxItem, setActiveLightboxItem] = useState<CreationItem | null>(null);
  const [lightboxSplitPos, setLightboxSplitPos] = useState(50);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filterCategory !== 'All' && item.category !== filterCategory) return false;
      if (searchQuery && !item.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [items, filterCategory, searchQuery]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((i) => i.id));
    }
  };

  const toggleSelectItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Batch ZIP Export using fflate
  const handleBatchZipExport = async () => {
    const targets = items.filter((i) =>
      selectedIds.length > 0 ? selectedIds.includes(i.id) : true
    );

    setIsExportingZip(true);
    toast.info(`Packaging ${targets.length} high-resolution looks into ZIP...`);

    try {
      const zipEntries: Record<string, Uint8Array> = {};

      // Build metadata JSON file
      const manifest = {
        exportDate: new Date().toISOString(),
        totalLooks: targets.length,
        items: targets.map((t) => ({
          id: t.id,
          title: t.title,
          category: t.category,
          engine: t.engine,
          resolution: t.resolution,
          aspectRatio: t.aspectRatio,
          prompt: t.prompt,
        })),
      };
      zipEntries['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));

      // Fetch images as blobs and package into ZIP
      for (const t of targets) {
        try {
          const resp = await fetch(t.renderImage);
          const buffer = await resp.arrayBuffer();
          zipEntries[`${t.id}_${t.title.replace(/\s+/g, '_')}_4K.jpg`] = new Uint8Array(buffer);
        } catch {
          // If remote image is blocked by CORS, pack summary descriptor
          zipEntries[`${t.id}_summary.txt`] = strToU8(
            `ATELIER 4K SYNTHESIS\nTitle: ${t.title}\nEngine: ${t.engine}\nPrompt: ${t.prompt}\nRender URL: ${t.renderImage}\n`
          );
        }
      }

      // Generate ZIP with fflate
      const zipped = zipSync(zipEntries, { level: 6 });
      const blob = new Blob([zipped], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);

      // Trigger download
      const a = document.createElement('a');
      a.href = url;
      a.download = `atelier-batch-export-${Date.now()}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(`Successfully exported ${targets.length} looks in ZIP archive!`);
    } catch {
      toast.error('Failed to generate ZIP archive.');
    } finally {
      setIsExportingZip(false);
    }
  };

  return (
    <div className="page-stack">
      {/* Studio Heading */}
      <div className="studio-heading">
        <div>
          <div className="eyebrow">YOUR LIBRARY / CREATIVE ARCHIVE</div>
          <h1>
            Everything <em>you've made.</em>
          </h1>
          <p>Production-ready fashion assets, high-resolution 4K master files, and prompt direction history.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            className="button button-dark"
            onClick={handleBatchZipExport}
            disabled={isExportingZip}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            {isExportingZip ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Packaging ZIP...
              </>
            ) : (
              <>
                <FileArchive size={15} /> Export Batch ZIP ({selectedIds.length || items.length})
              </>
            )}
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          background: '#fff',
          padding: '14px 18px',
          borderRadius: '10px',
          border: '1px solid #ebe6df',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '220px' }}>
          <Search size={15} color="#888" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search looks, fabrics, tags..."
            style={{ border: 'none', outline: 'none', fontSize: '13px', width: '100%' }}
          />
        </div>

        {/* Category Filters */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {['All', 'Ethnic Saree', 'Western Couture', 'Ethnic Couture', 'Streetwear'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              style={{
                fontSize: '11px',
                padding: '4px 10px',
                borderRadius: '6px',
                border: filterCategory === cat ? '1px solid #111' : '1px solid #e5dfd5',
                background: filterCategory === cat ? '#111' : '#fff',
                color: filterCategory === cat ? '#fff' : '#444',
                fontWeight: filterCategory === cat ? 600 : 400,
                cursor: 'pointer',
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Select All & View Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={toggleSelectAll}
            style={{
              fontSize: '11px',
              padding: '4px 10px',
              background: '#f6f4f0',
              border: '1px solid #e0dad0',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            {selectedIds.length === filtered.length ? 'Deselect All' : 'Select All'}
          </button>

          <div style={{ display: 'flex', background: '#f5f2eb', borderRadius: '6px', padding: '2px' }}>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              style={{
                padding: '4px 8px',
                border: 'none',
                borderRadius: '4px',
                background: viewMode === 'grid' ? '#fff' : 'transparent',
                cursor: 'pointer',
              }}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              style={{
                padding: '4px 8px',
                border: 'none',
                borderRadius: '4px',
                background: viewMode === 'list' ? '#fff' : 'transparent',
                cursor: 'pointer',
              }}
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Grid View */}
      {viewMode === 'grid' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '20px',
          }}
        >
          {filtered.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <article
                key={item.id}
                onClick={() => setActiveLightboxItem(item)}
                style={{
                  background: '#fff',
                  borderRadius: '10px',
                  border: isSelected ? '2px solid #b58742' : '1px solid #ebe6df',
                  overflow: 'hidden',
                  cursor: 'pointer',
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                }}
              >
                <div style={{ position: 'relative', paddingTop: '125%' }}>
                  <img
                    src={item.renderImage}
                    alt={item.title}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                  />

                  {/* Select Checkbox */}
                  <div
                    onClick={(e) => toggleSelectItem(item.id, e)}
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      width: '22px',
                      height: '22px',
                      borderRadius: '4px',
                      background: isSelected ? '#b58742' : 'rgba(0,0,0,0.4)',
                      border: '1px solid #fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      zIndex: 2,
                    }}
                  >
                    {isSelected && <Check size={14} />}
                  </div>

                  {/* Engine Badge */}
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '10px',
                      right: '10px',
                      background: 'rgba(0,0,0,0.7)',
                      color: '#fff',
                      fontSize: '10px',
                      padding: '2px 6px',
                      borderRadius: '4px',
                    }}
                  >
                    {item.engine} · {item.resolution}
                  </span>
                </div>

                <div style={{ padding: '12px 14px' }}>
                  <strong style={{ fontSize: '13px', display: 'block', margin: '0 0 2px' }}>{item.title}</strong>
                  <span style={{ fontSize: '11px', color: '#888' }}>
                    {item.category} · {item.id} · {item.date}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div style={{ background: '#fff', borderRadius: '10px', border: '1px solid #ebe6df', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eee', color: '#888', fontSize: '11px', textTransform: 'uppercase' }}>
                <th style={{ padding: '12px', width: '40px' }}></th>
                <th style={{ padding: '12px' }}>Look</th>
                <th style={{ padding: '12px' }}>Category</th>
                <th style={{ padding: '12px' }}>AI Engine</th>
                <th style={{ padding: '12px' }}>Resolution</th>
                <th style={{ padding: '12px' }}>Date</th>
                <th style={{ padding: '12px', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #f6f4f0', cursor: 'pointer' }} onClick={() => setActiveLightboxItem(item)}>
                  <td style={{ padding: '12px' }} onClick={(e) => toggleSelectItem(item.id, e)}>
                    <input type="checkbox" checked={selectedIds.includes(item.id)} readOnly />
                  </td>
                  <td style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <img src={item.renderImage} alt={item.title} style={{ width: '38px', height: '50px', objectFit: 'cover', borderRadius: '4px' }} />
                      <strong>{item.title}</strong>
                    </div>
                  </td>
                  <td style={{ padding: '12px', color: '#666' }}>{item.category}</td>
                  <td style={{ padding: '12px' }}>{item.engine}</td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{item.resolution}</td>
                  <td style={{ padding: '12px', color: '#888' }}>{item.date}</td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    <button
                      type="button"
                      style={{ background: '#f5f5f5', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Interactive Lightbox Modal */}
      {activeLightboxItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(8px)',
            zIndex: 300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
          onClick={() => setActiveLightboxItem(null)}
        >
          <div
            style={{
              background: '#161616',
              borderRadius: '12px',
              maxWidth: '960px',
              width: '100%',
              display: 'flex',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
              color: '#fff',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Split Comparison Image Side */}
            <div
              style={{
                flex: 1.2,
                position: 'relative',
                height: '600px',
                background: '#0a0a0a',
                overflow: 'hidden',
              }}
            >
              {/* Full Render Image */}
              <img
                src={activeLightboxItem.renderImage}
                alt={activeLightboxItem.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />

              {/* Source Garment Split Overlay */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: `${lightboxSplitPos}%`,
                  overflow: 'hidden',
                  borderRight: '2px solid #fff',
                }}
              >
                <img
                  src={activeLightboxItem.sourceImage}
                  alt="Source Flat-lay"
                  style={{ width: '520px', height: '600px', maxWidth: 'none', objectFit: 'cover' }}
                />
                <span style={{ position: 'absolute', top: '12px', left: '12px', background: 'rgba(0,0,0,0.7)', color: '#fff', fontSize: '10px', padding: '3px 8px', borderRadius: '4px' }}>
                  SOURCE GARMENT
                </span>
              </div>

              <span style={{ position: 'absolute', top: '12px', right: '12px', background: 'rgba(27,77,62,0.85)', color: '#fff', fontSize: '10px', padding: '3px 8px', borderRadius: '4px' }}>
                4K ATELIER MASTER
              </span>

              {/* Split Slider Controller */}
              <input
                type="range"
                min="5"
                max="95"
                value={lightboxSplitPos}
                onChange={(e) => setLightboxSplitPos(Number(e.target.value))}
                style={{
                  position: 'absolute',
                  bottom: '16px',
                  left: '16px',
                  right: '16px',
                  cursor: 'ew-resize',
                  accentColor: '#b58742',
                }}
              />
            </div>

            {/* Metadata & Actions Side */}
            <div style={{ flex: 1, padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                  <div>
                    <span className="eyebrow" style={{ color: '#b58742' }}>{activeLightboxItem.category.toUpperCase()}</span>
                    <h2 style={{ fontSize: '20px', margin: '4px 0 0' }}>{activeLightboxItem.title}</h2>
                    <small style={{ color: '#888' }}>{activeLightboxItem.id} · Created {activeLightboxItem.date}</small>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveLightboxItem(null)}
                    style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', borderRadius: '50%', width: '30px', height: '30px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <X size={15} />
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', margin: '18px 0' }}>
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '6px' }}>
                    <span style={{ fontSize: '10px', color: '#888', display: 'block' }}>SYNTHESIS ENGINE</span>
                    <strong style={{ fontSize: '12px' }}>{activeLightboxItem.engine}</strong>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '6px' }}>
                    <span style={{ fontSize: '10px', color: '#888', display: 'block' }}>RESOLUTION</span>
                    <strong style={{ fontSize: '12px' }}>{activeLightboxItem.resolution} ({activeLightboxItem.aspectRatio})</strong>
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '6px', marginBottom: '18px' }}>
                  <span style={{ fontSize: '10px', color: '#888', display: 'block', marginBottom: '4px' }}>ART DIRECTION PROMPT</span>
                  <p style={{ margin: 0, fontSize: '12px', color: '#ccc', lineHeight: 1.4 }}>
                    "{activeLightboxItem.prompt}"
                  </p>
                </div>
              </div>

              <div>
                <a
                  href={activeLightboxItem.renderImage}
                  download={`${activeLightboxItem.id}.jpg`}
                  className="button button-light button-full"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', textDecoration: 'none' }}
                >
                  <Download size={15} /> Download 4K Master JPG
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
