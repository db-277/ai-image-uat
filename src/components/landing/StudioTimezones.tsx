import { useEffect, useState } from 'react';

interface CityTime {
  city: string;
  code: string;
  timeZone: string;
}

const CITIES: CityTime[] = [
  { city: 'Milan', code: 'MXP', timeZone: 'Europe/Rome' },
  { city: 'Paris', code: 'CDG', timeZone: 'Europe/Paris' },
  { city: 'Tokyo', code: 'HND', timeZone: 'Asia/Tokyo' },
  { city: 'London', code: 'LHR', timeZone: 'Europe/London' },
  { city: 'New York', code: 'JFK', timeZone: 'America/New_York' },
];

export function formatCityTime(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(date);
  } catch {
    return '12:00';
  }
}

export function StudioTimezones() {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="w-full border-b border-white/[0.08] bg-black/40 backdrop-blur-md py-2.5 px-4 text-xs font-mono">
      <div className="max-w-7xl mx-auto flex items-center justify-between overflow-x-auto gap-6 scrollbar-none">
        <div className="flex items-center gap-2 text-slate-400 shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          <span className="text-[10px] tracking-widest uppercase font-semibold text-slate-300">
            Global Studio Feeds:
          </span>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          {CITIES.map((c) => {
            const timeStr = formatCityTime(now, c.timeZone);
            return (
              <div key={c.city} className="flex items-center gap-1.5 text-slate-300">
                <span className="text-slate-500 font-semibold text-[10px]">{c.code}</span>
                <span className="text-slate-400 text-[11px]">{c.city}</span>
                <span className="text-emerald-400/90 font-medium tabular-nums text-[11px]">
                  {timeStr}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
