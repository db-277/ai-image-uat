import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeIndexedDBStorage } from '../lib/safe-storage';
import type { StudioModelItem } from '../components/studio/CreateModelModal';
import { creativeAssetUrl } from '../lib/creatives-cdn';

export interface CreationItem {
  id: string;
  userId?: string;
  title: string;
  category: string;
  sourceImage: string;
  renderImage: string;
  engine: string;
  resolution: string;
  aspectRatio: string;
  creditsUsed: number;
  renderDurationMs?: number;
  date: string;
  prompt: string;
  modelName?: string;
  backdrop?: string;
}

export interface TransactionRecord {
  id: string;
  date: string;
  type: 'PURCHASE' | 'USAGE' | 'REFUND';
  description: string;
  amountCredits: number;
  balanceAfter: number;
  amountInr?: number;
}

export const INITIAL_ARCHIVE_ITEMS: CreationItem[] = [
  {
    id: 'AT-8831',
    title: 'Espresso Double-Breasted Blazer',
    category: 'Tailored',
    sourceImage: creativeAssetUrl('/creatives/step1-garment-blazer.jpg'),
    renderImage: creativeAssetUrl('/creatives/step3-photoshoot-blazer.jpg'),
    engine: 'ATELIER Engine v2',
    resolution: '4K',
    aspectRatio: '3:4',
    creditsUsed: 4,
    date: '2026-11-25',
    prompt: 'Editorial morning sunlight, architectural travertine backdrop, structured wool tailoring.',
    modelName: 'Elena Vance',
    backdrop: 'Warm Studio Daylight',
  },
  {
    id: 'AT-8830',
    title: 'Charcoal Cashmere Overcoat',
    category: 'Menswear',
    sourceImage: creativeAssetUrl('/creatives/turnthis-menswear-coat.jpg'),
    renderImage: creativeAssetUrl('/creatives/lookbook-menswear-coat.jpg'),
    engine: 'ATELIER Engine v2',
    resolution: '4K',
    aspectRatio: '3:4',
    creditsUsed: 4,
    date: '2026-11-25',
    prompt: 'Milanese atelier architectural lighting, crisp wool drape, monochrome studio tone.',
    modelName: 'Marcus Sterling',
    backdrop: 'Architectural Concrete',
  },
  {
    id: 'AT-8829',
    title: 'Olive Technical Bomber',
    category: 'Outerwear',
    sourceImage: creativeAssetUrl('/creatives/turnthis-olive-bomber.jpg'),
    renderImage: creativeAssetUrl('/creatives/lookbook-streetwear.jpg'),
    engine: 'ATELIER Engine v2',
    resolution: '2K',
    aspectRatio: '3:4',
    creditsUsed: 2,
    date: '2026-11-24',
    prompt: 'Minimalist concrete terrace, natural daylight, relaxed technical nylon silhouette.',
    modelName: 'Kenji Sato',
    backdrop: 'Architectural Concrete',
  },
  {
    id: 'AT-8828',
    title: 'Camel Cashmere Wrap Coat',
    category: 'Womenswear',
    sourceImage: creativeAssetUrl('/creatives/lb-camel-coat.jpg'),
    renderImage: creativeAssetUrl('/creatives/lb-camel-coat.jpg'),
    engine: 'ATELIER Engine v2',
    resolution: '4K',
    aspectRatio: '3:4',
    creditsUsed: 4,
    date: '2026-11-23',
    prompt: 'Parisian boulevard daylight, belted cashmere wrap coat, soft movement.',
    modelName: 'Chloé Dubois',
    backdrop: 'Parisian Street',
  },
];

interface CatalogHistoryState {
  items: CreationItem[];
  transactions: TransactionRecord[];
  customModels: StudioModelItem[];
  customLocations: string[];
  addCreation: (item: CreationItem) => void;
  mergeServerCreations: (serverItems: CreationItem[]) => void;
  removeCreation: (id: string) => void;
  addTransaction: (txn: TransactionRecord) => void;
  addCustomModel: (model: StudioModelItem) => void;
  addCustomLocation: (location: string) => void;
  loadSampleWorkspace: () => void;
}

export const useCatalogHistoryStore = create<CatalogHistoryState>()(
  persist(
    (set) => ({
      items: [],
      transactions: [],
      customModels: [],
      customLocations: [],
      addCreation: (item) =>
        set((state) => ({
          items: [item, ...state.items.filter((i) => i.id !== item.id)],
        })),
      mergeServerCreations: (serverItems) =>
        set((state) => {
          if (serverItems.length === 0) return state;
          const byId = new Map<string, CreationItem>();
          for (const item of state.items) {
            byId.set(item.id, item);
          }
          for (const srv of serverItems) {
            const existing = byId.get(srv.id);
            byId.set(srv.id, existing ? { ...existing, ...srv, sourceImage: '' } : srv);
          }
          const merged = Array.from(byId.values()).sort((a, b) =>
            (b.date || '').localeCompare(a.date || '')
          );
          return { items: merged };
        }),
      removeCreation: (id) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== id),
        })),
      addTransaction: (txn) =>
        set((state) => ({
          transactions: [txn, ...state.transactions],
        })),
      addCustomModel: (model) =>
        set((state) => ({
          customModels: [model, ...state.customModels],
        })),
      addCustomLocation: (location) =>
        set((state) => ({
          customLocations: state.customLocations.includes(location)
            ? state.customLocations
            : [location, ...state.customLocations],
        })),
      loadSampleWorkspace: () =>
        set((state) => ({
          items: state.items.length > 0 ? state.items : INITIAL_ARCHIVE_ITEMS,
        })),
    }),
    {
      name: 'atelier-catalog-workspace-v2',
      storage: createJSONStorage(() => safeIndexedDBStorage),
    }
  )
);

export function filterCreationsForUser(items: CreationItem[], userId?: string): CreationItem[] {
  if (!userId) return items.filter((item) => !item.userId);
  return items.filter((item) => item.userId === userId);
}

export async function syncUserCreationsFromServer(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const [{ fetchUserCreationsServerFn }, { tokenStorage }] = await Promise.all([
      import('../lib/server/admin-db'),
      import('../lib/api/client'),
    ]);
    const accessToken = tokenStorage.getAccessToken() || undefined;
    if (!accessToken) return;
    const res = await fetchUserCreationsServerFn({ data: { accessToken } });
    if (res.ok && res.items.length > 0) {
      useCatalogHistoryStore.getState().mergeServerCreations(res.items);
    }
  } catch {
    // Keep local IndexedDB creations if offline or unauthenticated
  }
}
