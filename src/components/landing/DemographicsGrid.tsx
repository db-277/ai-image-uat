import React from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Check } from 'lucide-react';
import { creativeAssetUrl } from '../../lib/creatives-cdn';

export const DEMOGRAPHICS = [
  {
    id: 'women',
    name: 'Elena Vance',
    category: 'Women',
    ethnicity: 'Custom Build & Tone',
    age: '24–28 yrs',
    specialty: 'Plain Studio Kit · Body Profile',
    image: creativeAssetUrl('/creatives/cast-women-kit.jpg'),
  },
  {
    id: 'men',
    name: 'Marcus Sterling',
    category: 'Men',
    ethnicity: 'Custom Build & Tone',
    age: '28–34 yrs',
    specialty: 'Plain Studio Kit · Body Profile',
    image: creativeAssetUrl('/creatives/cast-men-kit.jpg'),
  },
  {
    id: 'boys',
    name: 'Leo Mercer',
    category: 'Kids — Boys',
    ethnicity: 'Custom Build & Tone',
    age: '7–10 yrs',
    specialty: 'Plain Studio Kit · Body Profile',
    image: creativeAssetUrl('/creatives/cast-boys-kit.jpg'),
  },
  {
    id: 'girls',
    name: 'Maya Lin',
    category: 'Kids — Girls',
    ethnicity: 'Custom Build & Tone',
    age: '6–9 yrs',
    specialty: 'Plain Studio Kit · Body Profile',
    image: creativeAssetUrl('/creatives/cast-girls-kit.jpg'),
  },
];

const USP_PILLARS = [
  'All genders & ages: Women, Men, Kids (Boys & Girls)',
  'Precision body build & silhouette: Slim, Athletic, Curvy, Average',
  'Inclusive skin tones, custom height, hair & facial styling',
  'Every generation draws a unique face for your brand',
];

export const DemographicsGrid: React.FC = () => {
  return (
    <section className="py-24 border-t border-zinc-200/70 bg-white text-zinc-950" id="demographics">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left: Clean Editorial USP Copy */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <h2 className="text-3xl sm:text-5xl font-serif font-light text-zinc-950 tracking-tight">
                Customise models <em className="italic text-zinc-600">as per your need.</em>
              </h2>
              <p className="mt-4 text-sm sm:text-base text-zinc-600">
                Never settle for generic stock faces. Build your brand’s exact model cast by gender, body build, skin tone, age, and styling details—each generation draws a unique face.
              </p>
            </div>

            <ul className="space-y-3">
              {USP_PILLARS.map((pillar) => (
                <li key={pillar} className="flex items-center gap-2.5 text-sm text-zinc-700">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-white">
                    <Check className="w-3 h-3" />
                  </span>
                  {pillar}
                </li>
              ))}
            </ul>

            <div className="pt-2">
              <Link
                to="/signup"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-zinc-950 px-6 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-zinc-800"
              >
                Create Custom Model <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right: Clean 2x2 Showcase Grid */}
          <div className="lg:col-span-7 grid grid-cols-2 gap-4">
            {DEMOGRAPHICS.map((item) => (
              <div
                key={item.id}
                className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100"
              >
                <img
                  src={item.image}
                  alt={item.category}
                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-3 bottom-3 rounded-xl bg-white/92 px-3.5 py-2.5 backdrop-blur-xs border border-zinc-200/80">
                  <div className="text-xs font-semibold text-zinc-950">{item.category}</div>
                  <div className="text-[11px] text-zinc-500">{item.specialty}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
