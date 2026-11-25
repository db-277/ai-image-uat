import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import {
  Aperture,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Eye,
  Flame,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { useAuthStore } from '../../stores/useAuthStore';
import { useStudioStore } from '../../stores/useStudioStore';

export const Route = createFileRoute('/app/')({ component: Dashboard });

const weeklyActivityData = [
  { day: 'Mon', looks: 14, credits: 28 },
  { day: 'Tue', looks: 22, credits: 44 },
  { day: 'Wed', looks: 19, credits: 38 },
  { day: 'Thu', looks: 31, credits: 62 },
  { day: 'Fri', looks: 28, credits: 56 },
  { day: 'Sat', looks: 45, credits: 90 },
  { day: 'Sun', looks: 38, credits: 76 },
];

const mockRecentGenerations = [
  {
    id: 'gen-8831',
    title: 'Crimson Banarasi Silk Drape',
    category: 'Ethnic Saree',
    modelName: 'Priya Sharma',
    engine: 'Seedream 5.5',
    resolution: '4K',
    creditsUsed: 4,
    status: 'COMPLETED',
    createdAt: '12 mins ago',
    thumbnail: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'gen-8830',
    title: 'Structured Charcoal Double-Breasted Suit',
    category: 'Western Couture',
    modelName: 'Aarav Patel',
    engine: 'Google Gemini 2.1',
    resolution: '4K',
    creditsUsed: 4,
    status: 'COMPLETED',
    createdAt: '45 mins ago',
    thumbnail: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'gen-8829',
    title: 'Emerald Raw Silk Anarkali Gown',
    category: 'Ethnic Couture',
    modelName: 'Ananya Roy',
    engine: 'Seedream 5.5',
    resolution: '2K',
    creditsUsed: 2,
    status: 'COMPLETED',
    createdAt: '2 hours ago',
    thumbnail: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'gen-8828',
    title: 'Oversized Ivory Streetwear Hoodie',
    category: 'Streetwear Set',
    modelName: 'Kenji Sato',
    engine: 'GPT Image 2.5',
    resolution: '2K',
    creditsUsed: 2,
    status: 'COMPLETED',
    createdAt: '5 hours ago',
    thumbnail: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=400&q=80',
  },
  {
    id: 'gen-8827',
    title: 'Pastel Floral Organza Saree',
    category: 'Ethnic Saree',
    modelName: 'Priya Sharma',
    engine: 'Fal.ai Flux',
    resolution: '1K',
    creditsUsed: 1,
    status: 'COMPLETED',
    createdAt: 'Yesterday',
    thumbnail: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=400&q=80',
  },
];

export function Dashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const resetStudio = useStudioStore((s) => s.resetStudio);

  const [recentJobs] = useState(mockRecentGenerations);

  const startNewPhotoshoot = () => {
    resetStudio();
    navigate({ to: '/app/photoshoot' });
  };

  const currentDateStr = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const userName = user?.fullName || 'Amelia Reed';
  const brandName = user?.brandName || 'Studio Serein';

  return (
    <div className="page-stack">
      {/* Top Banner & Quick Action */}
      <div className="dashboard-welcome">
        <div>
          <div className="eyebrow">{currentDateStr.toUpperCase()} / {brandName.toUpperCase()}</div>
          <h1>
            Good morning, {userName.split(' ')[0]}<span>.</span>
          </h1>
          <p>Your AI fashion production suite is calibrated and ready. What collection are we directing today?</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Link to="/app/billing" className="button button-outline" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Sparkles size={14} color="#b58742" /> {creditBalance} Credits
          </Link>
          <button onClick={startNewPhotoshoot} className="button button-dark" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Plus size={16} /> New Photoshoot
          </button>
        </div>
      </div>

      {/* Hero Editorial Banner */}
      <div className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <span className="eyebrow">HIGH-FIDELITY CAMPAIGN DIRECTING</span>
          <h2>
            From ghost mannequin<br />
            to <em>4K high fashion.</em>
          </h2>
          <p>
            Drop your flat-lay garment into ATELIER. Select casting, lighting, and pose direction.
            Synthesize sub-millimeter textile drape fidelity in seconds.
          </p>
          <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
            <button onClick={startNewPhotoshoot} className="button button-light" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              Launch Studio Workspace <ArrowUpRight size={15} />
            </button>
            <Link to="/app/models" className="button button-ghost" style={{ color: '#fff', border: '1px solid rgba(255,255,255,0.25)' }}>
              Explore AI Casting
            </Link>
          </div>
        </div>
        <div className="dashboard-hero-visual">
          <img
            src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=85"
            alt="Studio Campaign Editorial"
          />
          <span>ATELIER SOTA 4K / SEEDREAM 5.5</span>
        </div>
      </div>

      {/* 4-Metric Strip */}
      <div className="metric-grid">
        <div className="metric-card">
          <span>AVAILABLE CREATION CREDITS</span>
          <strong>{creditBalance}</strong>
          <small>
            <TrendingUp size={13} color="#1b4d3e" />
            <Link to="/app/billing" style={{ color: '#1b4d3e', fontWeight: 600, textDecoration: 'underline' }}>
              + Top up balance
            </Link>
          </small>
        </div>

        <div className="metric-card">
          <span>GENERATED LOOKS</span>
          <strong>197</strong>
          <small>
            <Zap size={13} /> Across 8 active campaigns
          </small>
        </div>

        <div className="metric-card">
          <span>AVERAGE SYNTHESIS LATENCY</span>
          <strong>14.2s</strong>
          <small>
            <Clock size={13} /> Edge-accelerated pipeline
          </small>
        </div>

        <div className="metric-card">
          <span>COMMERCIAL CLEARANCE</span>
          <strong>100%</strong>
          <small>
            <ShieldCheck size={13} color="#1b4d3e" /> Enterprise IP indemnity
          </small>
        </div>
      </div>

      {/* Production Volume Chart */}
      <section className="output-trend" style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #ebe6df' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
          <div>
            <span className="eyebrow">PRODUCTION VOLUME / 7-DAY ROLLING</span>
            <strong style={{ fontSize: '18px', display: 'block', marginTop: '4px' }}>Photoshoot Activity</strong>
            <small style={{ color: '#666' }}>High-resolution looks rendered per day</small>
          </div>
          <div className="trend-total" style={{ textAlign: 'right' }}>
            <strong style={{ fontSize: '24px' }}>197</strong>
            <small style={{ display: 'block', color: '#666' }}>looks this week</small>
          </div>
        </div>

        <div className="trend-chart" style={{ width: '100%', height: '140px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={weeklyActivityData}>
              <defs>
                <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1b4d3e" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#1b4d3e" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#888' }} />
              <Tooltip
                contentStyle={{
                  border: '1px solid #e0dad0',
                  borderRadius: '6px',
                  fontSize: '12px',
                  background: '#fff',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                }}
              />
              <Area type="monotone" dataKey="looks" stroke="#1b4d3e" strokeWidth={2.5} fill="url(#trendFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Recent Generations Table */}
      <section className="recent-panel" style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #ebe6df' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <span className="eyebrow">PRODUCTION ARCHIVE</span>
            <h2 style={{ fontSize: '20px', margin: '4px 0 0' }}>Recent Photoshoots</h2>
          </div>
          <Link to="/app/creations" className="underlined-link" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px' }}>
            View full archive <ArrowRight size={14} />
          </Link>
        </div>

        <div className="recent-table-wrap" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eee', color: '#888', fontWeight: 500, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <th style={{ padding: '10px 12px' }}>Look</th>
                <th style={{ padding: '10px 12px' }}>Category</th>
                <th style={{ padding: '10px 12px' }}>Model</th>
                <th style={{ padding: '10px 12px' }}>Engine</th>
                <th style={{ padding: '10px 12px' }}>Res</th>
                <th style={{ padding: '10px 12px' }}>Cost</th>
                <th style={{ padding: '10px 12px' }}>Status</th>
                <th style={{ padding: '10px 12px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {recentJobs.map((job) => (
                <tr key={job.id} style={{ borderBottom: '1px solid #f6f4f0' }}>
                  <td style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <img
                        src={job.thumbnail}
                        alt={job.title}
                        style={{ width: '42px', height: '56px', objectFit: 'cover', borderRadius: '4px' }}
                      />
                      <div>
                        <strong style={{ display: 'block', fontSize: '13px' }}>{job.title}</strong>
                        <small style={{ color: '#888' }}>{job.id} · {job.createdAt}</small>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px', color: '#555' }}>{job.category}</td>
                  <td style={{ padding: '12px', fontWeight: 500 }}>{job.modelName}</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ fontSize: '11px', background: '#f0ece1', padding: '3px 8px', borderRadius: '4px' }}>
                      {job.engine}
                    </span>
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{job.resolution}</td>
                  <td style={{ padding: '12px', color: '#b58742', fontWeight: 600 }}>{job.creditsUsed} Cr</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#1b4d3e', background: '#e3ece8', padding: '3px 8px', borderRadius: '999px', fontWeight: 600 }}>
                      <CheckCircle2 size={11} /> {job.status}
                    </span>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '8px' }}>
                      <button
                        onClick={startNewPhotoshoot}
                        title="Open in studio"
                        style={{ background: '#f5f5f5', border: 'none', padding: '6px', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        <Aperture size={14} />
                      </button>
                      <a
                        href={job.thumbnail}
                        download={`${job.id}.jpg`}
                        title="Download look"
                        style={{ background: '#f5f5f5', border: 'none', padding: '6px', borderRadius: '4px', cursor: 'pointer', color: '#161616', display: 'flex', alignItems: 'center' }}
                      >
                        <Download size={14} />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
