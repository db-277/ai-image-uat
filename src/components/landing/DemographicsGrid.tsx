import React, { useState } from 'react';
import { Users, Sparkles, Check, ArrowRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';

interface DemographicProfile {
  id: string;
  name: string;
  category: 'Women' | 'Men' | 'Kids';
  ethnicity: string;
  age: string;
  specialty: string;
  image: string;
}

export const DEMOGRAPHICS: DemographicProfile[] = [
  {
    id: 'mira',
    name: 'Mira Kapoor',
    category: 'Women',
    ethnicity: 'South Asian (Indian)',
    age: '24-28 yrs',
    specialty: 'Royal Kanjivaram Zari & Bridal Saree Drapery',
    image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=90',
  },
  {
    id: 'ananya',
    name: 'Ananya Sharma',
    category: 'Women',
    ethnicity: 'South Asian (North Indian)',
    age: '21-25 yrs',
    specialty: 'Zardozi Lehengas & Festive Partywear',
    image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=90',
  },
  {
    id: 'elena',
    name: 'Elena Rostova',
    category: 'Women',
    ethnicity: 'European / Parisian',
    age: '23-27 yrs',
    specialty: 'High-Fashion Editorial Runway & Silk Gowns',
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=90',
  },
  {
    id: 'rohan',
    name: 'Julian Vance',
    category: 'Men',
    ethnicity: 'European / Sartorial',
    age: '28-32 yrs',
    specialty: 'Bespoke Suiting, Double-Breasted Coats & Tuxedos',
    image: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=90',
  },
  {
    id: 'kenji',
    name: 'Kenji Takahashi',
    category: 'Men',
    ethnicity: 'East Asian',
    age: '25-29 yrs',
    specialty: 'Avant-Garde Streetwear, Denim & Structural Trench',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=90',
  },
  {
    id: 'aarav',
    name: 'Kabir & Tara',
    category: 'Kids',
    ethnicity: 'South Asian',
    age: '6-10 yrs',
    specialty: 'Kids Brocade Kurta-Pyjama & Lehenga Sets',
    image: 'https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?auto=format&fit=crop&w=800&q=90',
  },
];

export const DemographicsGrid: React.FC = () => {
  const [filter, setFilter] = useState<'All' | 'Women' | 'Men' | 'Kids'>('All');

  const filtered = filter === 'All'
    ? DEMOGRAPHICS
    : DEMOGRAPHICS.filter((d) => d.category === filter);

  return (
    <section className="py-20 border-t border-white/10 bg-[#0e0e11] text-white" id="demographics">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-emerald-400 uppercase tracking-widest mb-2">
              <Users size={14} />
              03 // Casting & Demographics Matrix
            </div>
            <h2 className="text-3xl sm:text-5xl font-display font-light text-white tracking-tight">
              A diverse cast for <em className="text-emerald-400 not-italic">every market.</em>
            </h2>
            <p className="mt-3 text-slate-400 text-sm max-w-xl">
              Consistent facial features across multi-angle campaigns. Cast our curated studio roster or generate proprietary brand personas.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/5 p-1 rounded-full border border-white/10 self-start md:self-auto">
            {(['All', 'Women', 'Men', 'Kids'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                  filter === tab
                    ? 'bg-emerald-400 text-black font-semibold shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Profiles Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {filtered.map((profile) => (
            <div
              key={profile.id}
              className="rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-emerald-400/40 transition-all overflow-hidden flex flex-col group"
            >
              <div className="aspect-[3/4] relative overflow-hidden bg-black/60">
                <img
                  src={profile.image}
                  alt={profile.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-[9px] font-mono text-emerald-400 border border-white/10">
                  {profile.age}
                </div>
              </div>

              <div className="p-3 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-white group-hover:text-emerald-400 transition-colors">
                    {profile.name}
                  </h4>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {profile.ethnicity}
                  </span>
                </div>
                <div className="mt-2 pt-2 border-t border-white/10 text-[9px] text-slate-400 line-clamp-2">
                  {profile.specialty}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 p-4 rounded-xl border border-white/10 bg-white/[0.02] flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Sparkles size={15} className="text-emerald-400" />
            <span>Need a proprietary face for your brand? Use our <strong>AI Virtual Persona Generator</strong> in the Casting Library.</span>
          </div>
          <Link to="/app/models" className="text-emerald-400 hover:underline flex items-center gap-1 font-medium">
            Explore Models <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </section>
  );
};
