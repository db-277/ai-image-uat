import React, { useEffect, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { usePlanStore } from '../../stores/usePlanStore';

export type ResolutionChoice = '1K' | '2K' | '4K';

export function getCreditsPerImage(resolution: ResolutionChoice): number {
  switch (resolution) {
    case '1K':
      return 1;
    case '2K':
      return 2;
    case '4K':
      return 4;
    default:
      return 2;
  }
}

export function calculateAtelierCost(imagesPerMonth: number, resolution: ResolutionChoice): number {
  const creditsPerImage = getCreditsPerImage(resolution);
  const totalCredits = imagesPerMonth * creditsPerImage;
  // Based on ₹16 per credit average pack cost
  return Math.round(totalCredits * 16);
}

export function calculateTraditionalCost(imagesPerMonth: number): number {
  // Average physical photoshoot cost in India per edited look (Model ₹15k/day + Studio ₹10k/day + MUA + Retouching)
  // ~ ₹2,800 per finished look
  return imagesPerMonth * 2800;
}

export function calculateSavings(imagesPerMonth: number, resolution: ResolutionChoice): {
  savingsAmount: number;
  savingsPercent: number;
} {
  const atelier = calculateAtelierCost(imagesPerMonth, resolution);
  const traditional = calculateTraditionalCost(imagesPerMonth);
  const diff = Math.max(0, traditional - atelier);
  const percent = Math.round((diff / traditional) * 100);
  return { savingsAmount: diff, savingsPercent: percent };
}

export const RoiCalculator: React.FC = () => {
  const [images, setImages] = useState<number>(60);
  const [resolution, setResolution] = useState<ResolutionChoice>('2K');
  const allPlans = usePlanStore((s) => s.plans);
  const refreshPublishedPlans = usePlanStore((s) => s.refreshPublishedPlans);

  useEffect(() => {
    void refreshPublishedPlans();
  }, [refreshPublishedPlans]);

  const websitePlans = allPlans
    .filter((p) => p.status === 'published' && p.showOnWebsite)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const creditsPerImg = getCreditsPerImage(resolution);
  const totalCredits = images * creditsPerImg;
  const atelierCost = calculateAtelierCost(images, resolution);
  const traditionalCost = calculateTraditionalCost(images);
  const { savingsAmount, savingsPercent } = calculateSavings(images, resolution);

  return (
    <section className="py-24 border-t border-zinc-200/70 bg-[#FAF9F6] text-zinc-950" id="pricing">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-3xl mb-12">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
            Production Economics
          </span>
          <h2 className="text-3xl sm:text-5xl font-serif font-light text-zinc-950 tracking-tight">
            Produce campaigns for <em className="italic text-zinc-600">90% less.</em>
          </h2>
          <p className="mt-3 text-zinc-600 text-sm">
            Zero model booking negotiations. Zero studio daylight rentals. Calculate your exact monthly savings.
          </p>
        </div>

        {/* Interactive Calculator Shell */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Controls Panel (7 Cols) */}
          <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-zinc-200/90 bg-white flex flex-col justify-between shadow-sm">
            <div>
              {/* Slider Input */}
              <div className="mb-8">
                <div className="flex items-center justify-between mb-3">
                  <label className="text-xs font-mono font-semibold text-zinc-700 uppercase">
                    Monthly Photoshoot Output
                  </label>
                  <span className="text-2xl font-mono font-bold text-zinc-950 tabular-nums">
                    {images} <small className="text-xs text-zinc-500 font-normal">looks/month</small>
                  </span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="300"
                  step="5"
                  value={images}
                  onChange={(e) => setImages(Number(e.target.value))}
                  className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-zinc-950 focus:outline-none"
                />
                <div className="flex justify-between text-[10px] font-mono text-zinc-500 mt-2">
                  <span>10 looks (Boutique)</span>
                  <span>150 looks (Label)</span>
                  <span>300 looks (Enterprise)</span>
                </div>
              </div>

              {/* Resolution Toggle */}
              <div className="mb-6">
                <label className="text-xs font-mono font-semibold text-zinc-700 uppercase block mb-3">
                  Master Output Resolution
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {(['1K', '2K', '4K'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setResolution(r)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        resolution === r
                          ? 'border-zinc-950 bg-zinc-950 text-white shadow-md'
                          : 'border-zinc-200 bg-[#FAF9F6] text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      <div className="font-mono font-bold text-sm">{r} Ultra</div>
                      <div className={`text-[10px] mt-0.5 ${resolution === r ? 'text-zinc-300' : 'text-zinc-500'}`}>
                        {getCreditsPerImage(r)} Credit{getCreditsPerImage(r) > 1 ? 's' : ''}/look
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Features List */}
              <div className="pt-6 border-t border-zinc-100 space-y-2 text-xs text-zinc-600">
                <div className="flex items-center gap-2">
                  <Check size={14} className="text-zinc-950 shrink-0" />
                  <span>Full commercial rights on all generated imagery</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check size={14} className="text-zinc-950 shrink-0" />
                  <span>Instant high-resolution downloads (JPG, PNG, WebP)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check size={14} className="text-zinc-950 shrink-0" />
                  <span>Unused credits rollover across billing periods</span>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-zinc-100 flex items-center justify-between text-xs font-mono text-zinc-500">
              <span>ESTIMATED CREDITS:</span>
              <strong className="text-zinc-950 text-sm font-bold tabular-nums">
                {totalCredits} Credits
              </strong>
            </div>
          </div>

          {/* Comparison Result Panel (5 Cols — High-Contrast Ink Card) */}
          <div className="lg:col-span-5 p-6 sm:p-8 rounded-2xl bg-zinc-950 text-white flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400 uppercase tracking-widest mb-6">
                <span>ESTIMATED PRODUCTION ROI</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-zinc-950 font-bold">
                  {savingsPercent}% SAVED
                </span>
              </div>

              {/* Cost comparison stack */}
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-white/10 bg-white/[0.04]">
                  <span className="text-[11px] font-mono text-zinc-400 block uppercase">
                    Traditional Studio Photoshoot
                  </span>
                  <p className="text-2xl font-mono text-zinc-400 line-through mt-1 tabular-nums">
                    ₹{traditionalCost.toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-zinc-500">
                    Includes studio booking, model, hair & makeup, lighting & retouching
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-white/20 bg-white/[0.08]">
                  <span className="text-[11px] font-mono text-[#e5c992] block uppercase font-bold">
                    ATELIER AI Studio Cost
                  </span>
                  <p className="text-4xl font-mono font-bold text-white mt-1 tabular-nums">
                    ₹{atelierCost.toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-zinc-300">
                    Finished 4K deliverables ready in under 60 seconds
                  </span>
                </div>
              </div>

              {/* Total Savings Callout */}
              <div className="mt-6 p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-zinc-400 uppercase block">
                    Net Production Savings
                  </span>
                  <strong className="text-xl font-mono font-bold text-[#e5c992] tabular-nums">
                    ₹{savingsAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono text-zinc-400 uppercase block">
                    Turnaround Time
                  </span>
                  <strong className="text-sm font-mono text-white">Same Day</strong>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <Link
                to="/signup"
                className="w-full h-12 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
              >
                Start Free Photoshoot <ArrowRight size={15} />
              </Link>
              <p className="text-center text-[10px] font-mono text-zinc-500 mt-2">
                No credit card required · Free credits included on signup
              </p>
            </div>
          </div>
        </div>

        {/* Pricing Plans Grid */}
        <div className="mt-16 pt-16 border-t border-zinc-200/80">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 block mb-2">
                PRICING PLANS
              </span>
              <h3 className="text-2xl sm:text-4xl font-serif font-light text-zinc-950 tracking-tight">
                Simple, transparent <em className="italic text-zinc-600">credit plans.</em>
              </h3>
            </div>
            <p className="text-xs font-mono text-zinc-500">
              Start free with 100 signup credits · Upgrade anytime
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {websitePlans.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between border transition-all ${
                  plan.popular
                    ? 'bg-zinc-950 text-white border-zinc-950 shadow-lg'
                    : 'bg-white text-zinc-950 border-zinc-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{plan.name}</span>
                    {(plan.popular || plan.badge) && (
                      <span className="rounded-full bg-[#d4af37] px-2.5 py-0.5 text-[10px] font-mono font-semibold text-zinc-950 uppercase">
                        {plan.badge || 'Most Popular'}
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-3xl font-serif font-normal">
                      ₹{plan.priceInr.toLocaleString('en-IN')}
                    </span>
                    <span className={`text-xs ${plan.popular ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      {plan.billingCycle === 'monthly' ? '/ month' : '/ pack'}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-[#d4af37] font-semibold">
                    {plan.credits.toLocaleString('en-IN')} Credits
                  </div>
                  <p className={`mt-3 text-xs ${plan.popular ? 'text-zinc-300' : 'text-zinc-600'}`}>
                    {plan.tagline}
                  </p>

                  <ul className="mt-6 space-y-2.5">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs">
                        <Check
                          size={14}
                          className={`mt-0.5 shrink-0 ${
                            plan.popular ? 'text-[#d4af37]' : 'text-zinc-900'
                          }`}
                        />
                        <span className={plan.popular ? 'text-zinc-200' : 'text-zinc-700'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to="/signup"
                  className={`mt-8 h-10 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    plan.popular
                      ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                      : 'bg-zinc-950 text-white hover:bg-zinc-800'
                  }`}
                >
                  Choose {plan.name} <ArrowRight size={13} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
