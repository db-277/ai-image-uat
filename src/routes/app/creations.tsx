import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileArchive,
  LayoutGrid,
  List,
  Loader2,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { zipSync, strToU8 } from 'fflate';
import { ShopifyProductModal } from '../../components/studio/ShopifyProductModal';
import { tokenStorage } from '../../lib/api/client';
import { pushImageToShopifyProductServerFn } from '../../lib/server/shopify';
import {
  filterCreationsForUser,
  INITIAL_ARCHIVE_ITEMS,
  syncUserCreationsFromServer,
  useCatalogHistoryStore,
  type CreationItem,
} from '../../stores/useCatalogHistoryStore';
import { useAuthStore } from '../../stores/useAuthStore';

export const Route = createFileRoute('/app/creations')({ component: Creations });

export const ARCHIVE_ITEMS = INITIAL_ARCHIVE_ITEMS;

export function Creations() {
  const userId = useAuthStore((s) => s.user?.id);
  const rawItems = useCatalogHistoryStore((s) => s.items);
  const items = useMemo(() => filterCreationsForUser(rawItems, userId), [rawItems, userId]);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Selected items for batch ZIP download
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isExportingZip, setIsExportingZip] = useState(false);

  // Lightbox Modal state
  const [activeLightboxItem, setActiveLightboxItem] = useState<CreationItem | null>(null);
  const [shopifyPushItem, setShopifyPushItem] = useState<CreationItem | null>(null);

  useEffect(() => {
    void syncUserCreationsFromServer();
  }, [userId]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (searchQuery && !item.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [items, searchQuery]);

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
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Studio Heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            CATALOG CREATION HISTORY
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            Catalog Creation History
          </h1>
          <p className="mt-1.5 text-[14px] text-zinc-500">
            Production-ready fashion assets, high-resolution 4K master files, and prompt direction history.
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={handleBatchZipExport}
            disabled={isExportingZip}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-zinc-900 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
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
          background: 'var(--bg-surface)',
          padding: '14px 18px',
          borderRadius: '10px',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '240px', flex: 1 }}>
          <Search size={15} color="#71717a" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search catalog creations..."
            style={{ border: 'none', outline: 'none', fontSize: '13px', width: '100%', background: 'transparent', color: 'var(--text-primary)' }}
          />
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
              border: '1px solid var(--border-subtle)',
              borderRadius: '6px',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            {selectedIds.length === filtered.length ? 'Deselect All' : 'Select All'}
          </button>

          <div style={{ display: 'flex', background: 'var(--bg-elevated)', borderRadius: '6px', padding: '2px' }}>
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
      {filtered.length === 0 ? (
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px dashed var(--border-subtle)',
            borderRadius: '12px',
            padding: '48px 24px',
            textAlign: 'center',
          }}
        >
          <p style={{ fontSize: '15px', fontWeight: 600, margin: 0 }}>
            {items.length === 0 ? 'No catalog creations yet' : 'No creations match your search'}
          </p>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
            {items.length === 0
              ? 'Generate your first catalog shoot in Creation Engine and it will appear here.'
              : 'Try clearing your search filter.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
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
                  background: 'var(--bg-surface)',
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
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {item.category} · {item.id} · {item.date}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div style={{ background: 'var(--bg-surface)', borderRadius: '10px', border: '1px solid var(--border-subtle)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', fontSize: '11px', textTransform: 'uppercase' }}>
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
                <tr key={item.id} style={{ borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }} onClick={() => setActiveLightboxItem(item)}>
                  <td style={{ padding: '12px' }} onClick={(e) => toggleSelectItem(item.id, e)}>
                    <input type="checkbox" checked={selectedIds.includes(item.id)} readOnly />
                  </td>
                  <td style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <img src={item.renderImage} alt={item.title} style={{ width: '38px', height: '50px', objectFit: 'cover', borderRadius: '4px' }} />
                      <strong>{item.title}</strong>
                    </div>
                  </td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{item.category}</td>
                  <td style={{ padding: '12px' }}>{item.engine}</td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{item.resolution}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{item.date}</td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    <button
                      type="button"
                      style={{ background: 'var(--bg-elevated)', border: 'none', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' }}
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
            {/* Generated Image Side */}
            <div
              style={{
                flex: 1.2,
                position: 'relative',
                height: '600px',
                background: '#0a0a0a',
                overflow: 'hidden',
              }}
            >
              <img
                src={activeLightboxItem.renderImage}
                alt={activeLightboxItem.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />

              <span style={{ position: 'absolute', top: '12px', right: '12px', background: 'rgba(27,77,62,0.85)', color: '#fff', fontSize: '10px', padding: '3px 8px', borderRadius: '4px' }}>
                GENERATED MASTER
              </span>
            </div>

            {/* Metadata & Actions Side */}
            <div style={{ flex: 1, padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                  <div>
                    <span className="eyebrow" style={{ color: '#b58742' }}>{activeLightboxItem.category.toUpperCase()}</span>
                    <h2 style={{ fontSize: '20px', margin: '4px 0 0' }}>{activeLightboxItem.title}</h2>
                    <small style={{ color: 'var(--text-muted)' }}>{activeLightboxItem.id} · Created {activeLightboxItem.date}</small>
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
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block' }}>SYNTHESIS ENGINE</span>
                    <strong style={{ fontSize: '12px' }}>{activeLightboxItem.engine}</strong>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '6px' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block' }}>RESOLUTION</span>
                    <strong style={{ fontSize: '12px' }}>{activeLightboxItem.resolution} ({activeLightboxItem.aspectRatio})</strong>
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '6px', marginBottom: '18px' }}>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>ART DIRECTION PROMPT</span>
                  <p style={{ margin: 0, fontSize: '12px', color: '#ccc', lineHeight: 1.4 }}>
                    "{activeLightboxItem.prompt}"
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <a
                  href={activeLightboxItem.renderImage}
                  download={`${activeLightboxItem.id}.jpg`}
                  className="button button-light button-full"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', textDecoration: 'none' }}
                >
                  <Download size={15} /> Download 4K Master JPG
                </a>
                <button
                  type="button"
                  onClick={() => setShopifyPushItem(activeLightboxItem)}
                  className="button button-full"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    background: 'rgba(255,255,255,0.1)',
                    color: '#fff',
                    border: '1px solid rgba(255,255,255,0.2)',
                  }}
                >
                  <ShoppingBag size={15} /> Push to Shopify Product
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ShopifyProductModal
        open={shopifyPushItem !== null}
        mode="push"
        onClose={() => setShopifyPushItem(null)}
        onSelectForPush={async (product) => {
          if (!shopifyPushItem?.renderImage) return;
          const res = await pushImageToShopifyProductServerFn({
            data: {
              accessToken: tokenStorage.getAccessToken() || undefined,
              userId,
              productId: product.id,
              imageDataOrUrl: shopifyPushItem.renderImage,
              altText: shopifyPushItem.title,
            },
          });
          if (!res.ok) {
            toast.error(res.error || 'Failed to push image to Shopify.');
            return;
          }
          toast.success(`Pushed "${shopifyPushItem.title}" to Shopify product "${product.title}"!`);
        }}
      />
    </div>
  );
}
