import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect } from 'react';
import { ArrowUpRight, Boxes, GalleryVerticalEnd, Plus, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  filterCreationsForUser,
  syncUserCreationsFromServer,
  useCatalogHistoryStore,
} from '../../stores/useCatalogHistoryStore';

export const Route = createFileRoute('/app/')({ component: Dashboard });

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getSavedBrandName(fallback?: string): string {
  if (typeof localStorage !== 'undefined') {
    try {
      const saved = JSON.parse(localStorage.getItem('atelier-brand-kit-v1') || 'null') as {
        name?: string;
      } | null;
      if (saved?.name?.trim()) return saved.name.trim();
    } catch {
      // ignore invalid JSON
    }
  }
  return fallback || 'ATELIER Studio';
}

function Dashboard() {
  const user = useAuthStore((s) => s.user);
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const rawCatalogItems = useCatalogHistoryStore((s) => s.items);
  const catalogItems = filterCreationsForUser(rawCatalogItems, user?.id);

  useEffect(() => {
    void syncUserCreationsFromServer();
  }, [user?.id]);

  const firstName = user?.fullName ? user.fullName.split(' ')[0] : 'Creator';
  const brandName = getSavedBrandName(user?.brandName);
  const recentLooks = catalogItems.slice(0, 4);

  const timedRenders = catalogItems.filter(
    (item) => typeof item.renderDurationMs === 'number' && item.renderDurationMs > 0
  );
  const avgRenderLabel =
    timedRenders.length > 0
      ? `${Math.max(1, Math.round(timedRenders.reduce((sum, i) => sum + (i.renderDurationMs || 0), 0) / timedRenders.length / 1000))}s`
      : '—';

  return (
    <div className="mx-auto max-w-5xl space-y-10 pb-12">
      {/* Greeting + Primary Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            {brandName}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-zinc-900">
            {getGreeting()}, {firstName}.
          </h1>
          <p className="mt-1.5 text-[14px] text-zinc-500">
            Turn apparel flat-lays into catalog-ready photoshoots and manage your catalog history.
          </p>
        </div>

        <Link
          to="/app/create"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-zinc-900 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4" />
          New Catalog Shoot
        </Link>
      </div>

      {/* Quick-Start Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          to="/app/create"
          className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition-all hover:border-zinc-400"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-semibold text-zinc-900">Creation Engine</span>
              <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-colors group-hover:text-zinc-900" />
            </div>
            <p className="mt-1 text-[13px] text-zinc-500">
              Upload apparel and generate 4K catalog-ready shoots in 3 steps.
            </p>
          </div>
        </Link>

        <Link
          to="/app/brand-kit"
          className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition-all hover:border-zinc-400"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900">
            <Boxes className="h-4 w-4" />
          </div>
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-semibold text-zinc-900">Brand Kit</span>
              <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-colors group-hover:text-zinc-900" />
            </div>
            <p className="mt-1 text-[13px] text-zinc-500">
              Set your workspace name, visual tone, and palette swatches.
            </p>
          </div>
        </Link>

        <Link
          to="/app/creations"
          className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition-all hover:border-zinc-400"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900">
            <GalleryVerticalEnd className="h-4 w-4" />
          </div>
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-semibold text-zinc-900">Catalog Creation History</span>
              <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-colors group-hover:text-zinc-900" />
            </div>
            <p className="mt-1 text-[13px] text-zinc-500">
              Search, preview, and download your generated 4K catalog looks.
            </p>
          </div>
        </Link>
      </div>

      {/* Compact Stat Strip */}
      <div className="grid grid-cols-3 divide-x divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
        <div className="px-6 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            CREDITS
          </div>
          <div className="mt-1 text-2xl font-medium tracking-tight text-zinc-900">
            {creditBalance}
          </div>
        </div>
        <div className="px-6 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            CATALOG LOOKS
          </div>
          <div className="mt-1 text-2xl font-medium tracking-tight text-zinc-900">
            {catalogItems.length}
          </div>
        </div>
        <div className="px-6 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
            AVG RENDER
          </div>
          <div className="mt-1 text-2xl font-medium tracking-tight text-zinc-900">
            {avgRenderLabel}
          </div>
        </div>
      </div>

      {/* Recent Looks */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-zinc-900">Recent Catalog History</h2>
          <Link
            to="/app/creations"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-zinc-600 transition-colors hover:text-zinc-900"
          >
            View all <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentLooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
            <Sparkles className="h-5 w-5 text-zinc-400" />
            <p className="mt-3 text-[14px] font-medium text-zinc-900">
              No catalog shoots generated yet
            </p>
            <p className="mt-1 max-w-sm text-[13px] text-zinc-500">
              Upload a garment flat-lay in Creation Engine to generate your first live catalog look.
            </p>
            <Link
              to="/app/create"
              className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-900 px-4 text-[12px] font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Create First Shoot
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {recentLooks.map((look) => (
              <Link
                key={look.id}
                to="/app/creations"
                className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-all hover:border-zinc-400"
              >
                <div className="aspect-[3/4] overflow-hidden bg-zinc-100">
                  <img
                    src={look.renderImage}
                    alt={look.title}
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-3.5">
                  <div className="truncate text-[13px] font-medium text-zinc-900">
                    {look.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500">
                    {look.resolution} · {look.category}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
