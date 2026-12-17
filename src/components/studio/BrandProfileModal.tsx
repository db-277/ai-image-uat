import { useState } from 'react';
import { Loader2, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  upsertBrandProfile,
  type BrandProfileRecord,
  type BuyerType,
} from '../../lib/server/marketing/brand';
import { supabase } from '../../lib/supabase';

interface BrandProfileModalProps {
  open: boolean;
  onClose: () => void;
  initialProfile: BrandProfileRecord | null;
  onSaved: (profile: BrandProfileRecord) => void;
}

const BUYER_TYPES: Array<{ id: BuyerType; label: string; hint: string }> = [
  { id: 'brand', label: 'Clothing Brand', hint: 'Product drops, seasonal sales & D2C shopping ads' },
  { id: 'designer', label: 'Fashion Designer', hint: 'Collection launches, lookbooks & craft stories' },
  { id: 'wholesale', label: 'Wholesale Fabric Dealer', hint: 'Finished garment showcases, MOQ & enquiry ads' },
  { id: 'manufacturer', label: 'Manufacturer', hint: 'Production capacity & bulk export buyer posts' },
];

export function BrandProfileModal({
  open,
  onClose,
  initialProfile,
  onSaved,
}: BrandProfileModalProps) {
  const [brandName, setBrandName] = useState(initialProfile?.brandName || 'ATELIER Studio');
  const [buyerType, setBuyerType] = useState<BuyerType>(initialProfile?.buyerType || 'brand');
  const [tone, setTone] = useState(initialProfile?.tone || 'Contemporary Editorial');
  const [websiteUrl, setWebsiteUrl] = useState(initialProfile?.websiteUrl || '');
  const [instagramHandle, setInstagramHandle] = useState(initialProfile?.instagramHandle || '');
  const [lockedOffers, setLockedOffers] = useState(initialProfile?.lockedOffers || '');
  const [bannedWords, setBannedWords] = useState(initialProfile?.bannedWords || '');
  const [aiDisclosureEnabled, setAiDisclosureEnabled] = useState(
    initialProfile?.aiDisclosureEnabled ?? true
  );
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSave = async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      toast.error('Please sign in first.');
      return;
    }

    setSaving(true);
    try {
      const saved = await upsertBrandProfile({
        data: {
          accessToken: token,
          brandName,
          buyerType,
          tone,
          websiteUrl,
          instagramHandle,
          lockedOffers,
          bannedWords,
          aiDisclosureEnabled,
        },
      });
      onSaved(saved);
      toast.success('Brand Profile & Guardrails saved (0 Cr).');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save Brand Profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
              BRAND GUARDRAILS · 0 CR
            </span>
            <h2 className="mt-0.5 font-serif text-xl text-zinc-900">
              Brand Profile &amp; Safety Rules
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-xs">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-zinc-800">Brand Name</label>
              <input
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-800">Brand Voice / Tone</label>
              <input
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                placeholder="e.g., Contemporary Editorial, Warm Luxury"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-zinc-800">Business / Buyer Type</label>
            <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
              {BUYER_TYPES.map((bt) => (
                <button
                  key={bt.id}
                  type="button"
                  onClick={() => setBuyerType(bt.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    buyerType === bt.id
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400'
                  }`}
                >
                  <strong className="block text-xs">{bt.label}</strong>
                  <span
                    className={`mt-0.5 block text-[11px] ${
                      buyerType === bt.id ? 'text-zinc-300' : 'text-zinc-500'
                    }`}
                  >
                    {bt.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-zinc-800">Website URL</label>
              <input
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://yourbrand.com"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-800">Instagram Handle</label>
              <input
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="@yourbrand"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-zinc-800">
              Locked Offers &amp; Pricing (comma-separated)
            </label>
            <input
              value={lockedOffers}
              onChange={(e) => setLockedOffers(e.target.value)}
              placeholder="e.g., Free shipping above ₹2,999, 10% off first order"
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
            />
            <p className="mt-1 text-[11px] text-zinc-500">
              Drafts mentioning discounts not listed here will be flagged in the Approval Inbox.
            </p>
          </div>

          <div>
            <label className="block font-semibold text-zinc-800">
              Banned Words (comma-separated)
            </label>
            <input
              value={bannedWords}
              onChange={(e) => setBannedWords(e.target.value)}
              placeholder="e.g., cheap, copy, replica, guaranteed"
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2"
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <input
              type="checkbox"
              checked={aiDisclosureEnabled}
              onChange={(e) => setAiDisclosureEnabled(e.target.checked)}
              className="mt-0.5"
            />
            <div>
              <strong className="block text-zinc-900">
                Attach &ldquo;AI-generated model&rdquo; disclosure by default
              </strong>
              <span className="text-[11px] text-zinc-500">
                Required by India IT Rules (2026), NY Synthetic Performer Law (2026), and EU AI Act (2026).
              </span>
            </div>
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-zinc-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />}
            Save Brand Profile
          </button>
        </div>
      </div>
    </div>
  );
}
