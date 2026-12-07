import { createServerFn } from '@tanstack/react-start';
import { getSupabaseServerConfig, supabaseRest } from './core/supabase-admin';

export const getHealthStatusServerFn = createServerFn({ method: 'GET' }).handler(async () => {
  const cfg = getSupabaseServerConfig();
  let dbStatus: 'ok' | 'unconfigured' | 'degraded' = cfg ? 'degraded' : 'unconfigured';

  if (cfg) {
    const ping = await supabaseRest('subscription_plans?select=id&limit=1');
    dbStatus = ping.ok ? 'ok' : 'degraded';
  }

  return {
    status: dbStatus === 'degraded' ? ('degraded' as const) : ('ok' as const),
    service: 'atelier-platform',
    database: dbStatus,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  };
});
