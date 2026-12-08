import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Loader2, Search, ShoppingBag, UploadCloud, X } from 'lucide-react';
import { toast } from 'sonner';
import { tokenStorage } from '../../lib/api/client';
import {
  importShopifyImageServerFn,
  listShopifyProductsServerFn,
  type ShopifyProductSummary,
} from '../../lib/server/shopify';
import { useAuthStore } from '../../stores/useAuthStore';

interface ShopifyProductModalProps {
  open: boolean;
  mode: 'import' | 'push';
  onClose: () => void;
  onSelectForImport?: (payload: {
    product: ShopifyProductSummary;
    dataUrl: string;
  }) => void;
  onSelectForPush?: (product: ShopifyProductSummary) => Promise<void> | void;
}

export function ShopifyProductModal({
  open,
  mode,
  onClose,
  onSelectForImport,
  onSelectForPush,
}: ShopifyProductModalProps) {
  const userId = useAuthStore((s) => s.user?.id);
  const [loading, setLoading] = useState(false);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<ShopifyProductSummary[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listShopifyProductsServerFn({
          data: {
            accessToken: tokenStorage.getAccessToken() || undefined,
            userId,
          },
        });
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(res.error || 'Could not load Shopify products.');
          setProducts([]);
        } else {
          setProducts(res.products);
        }
      } catch {
        if (active) setErrorMsg('Failed to reach Shopify store.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [open, userId]);

  if (!open) return null;

  const filtered = products.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return p.title.toLowerCase().includes(q) || p.productType.toLowerCase().includes(q);
  });

  const handlePick = async (product: ShopifyProductSummary) => {
    if (mode === 'import') {
      if (!product.imageUrl) {
        toast.error('This Shopify product has no image to import.');
        return;
      }
      setBusyProductId(product.id);
      try {
        if (product.imageUrl.startsWith('/')) {
          const resp = await fetch(product.imageUrl);
          if (!resp.ok) {
            toast.error('Failed to load demo product image.');
            return;
          }
          const blob = await resp.blob();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Failed to read image'));
            reader.readAsDataURL(blob);
          });
          onSelectForImport?.({ product, dataUrl });
          onClose();
          return;
        }
        const imgRes = await importShopifyImageServerFn({
          data: {
            accessToken: tokenStorage.getAccessToken() || undefined,
            userId,
            imageUrl: product.imageUrl,
          },
        });
        if (!imgRes.ok) {
          toast.error(imgRes.error || 'Failed to import product image.');
          return;
        }
        onSelectForImport?.({ product, dataUrl: imgRes.dataUrl });
        onClose();
      } catch {
        toast.error('Failed to import product from Shopify.');
      } finally {
        setBusyProductId(null);
      }
      return;
    }

    if (mode === 'push') {
      setBusyProductId(product.id);
      try {
        await onSelectForPush?.(product);
        onClose();
      } finally {
        setBusyProductId(null);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[14px] font-semibold text-zinc-900">
                {mode === 'import' ? 'Import Garment from Shopify' : 'Push Render to Shopify Product'}
              </h3>
              <p className="text-[11px] text-zinc-500">
                {mode === 'import'
                  ? 'Select a Shopify product to load its garment photo and title.'
                  : 'Choose which Shopify product receives this generated photoshoot.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-zinc-200 px-5 py-3">
          <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2">
            <Search className="h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Shopify products by title or type..."
              className="w-full bg-transparent text-[12px] text-zinc-900 outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-xs text-zinc-500">
              <Loader2 className="mb-2 h-5 w-5 animate-spin text-zinc-700" />
              Loading products from your Shopify store…
            </div>
          ) : errorMsg ? (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center">
              <p className="text-[13px] font-medium text-zinc-900">{errorMsg}</p>
              <p className="mt-1 text-[12px] text-zinc-500">
                Connect your Shopify store domain and Admin API token in Settings.
              </p>
              <Link
                to="/app/settings"
                onClick={onClose}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-2 text-[12px] font-medium text-white hover:bg-zinc-800"
              >
                Open Settings
              </Link>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">No matching Shopify products found.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {filtered.map((product) => {
                const isBusy = busyProductId === product.id;
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={busyProductId !== null}
                    onClick={() => handlePick(product)}
                    className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-2.5 text-left transition-colors hover:border-zinc-900 hover:bg-zinc-50 disabled:opacity-60"
                  >
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.title}
                        className="h-12 w-12 shrink-0 rounded-lg border border-zinc-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-zinc-400">
                        <ShoppingBag className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold text-zinc-900">
                        {product.title}
                      </div>
                      <div className="truncate text-[10px] text-zinc-500">
                        {product.productType || 'Apparel'} · {product.status}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[10px] font-medium text-zinc-700">
                      {isBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : mode === 'import' ? (
                        'Import'
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <UploadCloud className="h-3 w-3" /> Push
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
