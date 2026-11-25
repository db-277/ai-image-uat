import React, { useState } from 'react';
import { Calculator, ArrowRight, Check, TrendingDown, DollarSign } from 'lucide-react';
import { Link } from '@tanstack/react-router';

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

  const creditsPerImg = getCreditsPerImage(resolution);
  const totalCredits = images * creditsPerImg;
  const atelierCost = calculateAtelierCost(images, resolution);
  const traditionalCost = calculateTraditionalCost(images);
  const { savingsAmount, savingsPercent } = calculateSavings(images, resolution);

  return (
    <section className="py-20 border-t border-white/10 bg-[#09090b] text-white" id="pricing">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="max-w-3xl mb-12">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-400 uppercase tracking-widest mb-2">
            <Calculator size={14} />
            04 // Production Economics & ROI
          </div>
          <h2 className="text-3xl sm:text-5xl font-display font-light text-white tracking-tight">
            Produce campaigns for <em className="text-emerald-400 not-italic">90% less.</em>
          </h2>
          <p className="mt-3 text-slate-400 text-sm">
            Zero model booking negotiations. Zero studio daylight rentals. Zero travel overhead. Calculate your exact monthly savings.
          </p>
        </div>

        {/* Interactive Calculator Shell */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Controls Panel (7 Cols) */}
          <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl border border-white/15 bg-[#121215] flex flex-col justify-between">
            <div>
              {/* Slider Input */}
              <div className="mb-8">
                <div className="flex items-center justify-between mb-3">
                  <label className="text-xs font-mono font-semibold text-slate-300 uppercase">
                    Monthly Photoshoot Output
                  </label>
                  <span className="text-2xl font-mono font-bold text-white tabular-nums">
                    {images} <small className="text-xs text-slate-400 font-normal">looks/month</small>
                  </span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="300"
                  step="5"
                  value={images}
                  onChange={(e) => setImages(Number(e.target.value))}
                  className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400 focus:outline-none"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-2">
                  <span>10 looks (Starter Boutique)</span>
                  <span>150 looks (Established Label)</span>
                  <span>300 looks (Enterprise Retail)</span>
                </div>
              </div>

              {/* Resolution Toggle */}
              <div className="mb-6">
                <label className="text-xs font-mono font-semibold text-slate-300 uppercase block mb-3">
                  Master Output Resolution
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {(['1K', '2K', '4K'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setResolution(r)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        resolution === r
                          ? 'border-emerald-400 bg-emerald-400/10 text-white shadow-lg'
                          : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="font-mono font-bold text-sm text-white">{r} Ultra</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {getCreditsPerImage(r)} Credit{getCreditsPerImage(r) > 1 ? 's' : ''}/look
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Features List */}
              <div className="pt-6 border-t border-white/10 space-y-2 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <Check size={14} className="text-emerald-400 shrink-0" />
                  <span>Full commercial rights on all generated imagery</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check size={14} className="text-emerald-400 shrink-0" />
                  <span>Instant high-resolution downloads (JPG, PNG, WebP)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check size={14} className="text-emerald-400 shrink-0" />
                  <span>Unused credits rollover across billing periods</span>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-white/10 flex items-center justify-between text-xs font-mono text-slate-400">
              <span>ESTIMATED CREDITS:</span>
              <strong className="text-emerald-400 text-sm font-bold tabular-nums">
                {totalCredits} Credits
              </strong>
            </div>
          </div>

          {/* Comparison Result Panel (5 Cols) */}
          <div className="lg:col-span-5 p-6 sm:p-8 rounded-2xl border border-emerald-400/40 bg-gradient-to-b from-emerald-950/20 to-[#121215] flex flex-col justify-between shadow-[0_0_40px_rgba(52,211,153,0.08)]">
            <div>
              <div className="flex items-center justify-between text-xs font-mono text-emerald-400 uppercase tracking-widest mb-6">
                <span>ESTIMATED PRODUCTION ROI</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-400 font-bold">
                  {savingsPercent}% SAVED
                </span>
              </div>

              {/* Cost comparison stack */}
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <span className="text-[11px] font-mono text-slate-400 block uppercase">
                    Traditional Studio Photoshoot
                  </span>
                  <p className="text-2xl font-mono text-slate-400 line-through mt-1 tabular-nums">
                    ₹{traditionalCost.toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-slate-500">
                    Includes studio booking, model, hair & makeup, lighting gear & retouching
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-emerald-400/40 bg-emerald-400/[0.06]">
                  <span className="text-[11px] font-mono text-emerald-400 block uppercase font-bold">
                    ATELIER AI Studio Cost
                  </span>
                  <p className="text-4xl font-mono font-bold text-white mt-1 tabular-nums">
                    ₹{atelierCost.toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-emerald-400/80">
                    Finished 4K deliverables ready in under 60 seconds
                  </span>
                </div>
              </div>

              {/* Total Savings Callout */}
              <div className="mt-6 p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase block">
                    Net Production Savings
                  </span>
                  <strong className="text-xl font-mono font-bold text-emerald-400 tabular-nums">
                    ₹{savingsAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono text-slate-400 uppercase block">
                    Turnaround Time
                  </span>
                  <strong className="text-sm font-mono text-white">Same Day</strong>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <Link
                to="/signup"
                className="w-full h-12 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-400/20 transition-all hover:scale-[1.02]"
              >
                Start Free Photoshoot <ArrowRight size={15} />
              </Link>
              <p className="text-center text-[10px] font-mono text-slate-500 mt-2">
                No credit card required · Free credits included on signup
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
