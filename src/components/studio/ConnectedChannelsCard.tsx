import { useEffect, useState } from 'react';
import { CheckCircle2, Globe2, Loader2, Unplug } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import {
  completeMetaOAuthCallback,
  disconnectMetaIntegration,
  getMetaConnectUrl,
  getMySocialConnection,
  type SocialIntegrationSummary,
} from '../../lib/server/meta-oauth';

export function ConnectedChannelsCard() {
  const [status, setStatus] = useState<SocialIntegrationSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActing, setIsActing] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setIsLoading(true);
      try {
        if (!supabase) return;
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;

        // Handle OAuth redirect callback if ?code=&state= are present
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const code = params.get('code');
          const state = params.get('state');
          if (code && state) {
            const connected = await completeMetaOAuthCallback({
              data: {
                accessToken: token,
                code,
                state,
                redirectUri: `${window.location.origin}/app/settings`,
              },
            });
            if (active) setStatus(connected);
            window.history.replaceState({}, '', '/app/settings');
            toast.success('Instagram, Facebook & Meta Ads connected!');
            return;
          }
        }

        const conn = await getMySocialConnection({ data: { accessToken: token } });
        if (active) setStatus(conn);
      } catch {
        // Safe unauthenticated fallback
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleConnectMeta = async () => {
    if (!supabase) {
      toast.error('Please sign in first.');
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    setIsActing(true);
    try {
      const redirectUri = `${window.location.origin}/app/settings`;
      const res = await getMetaConnectUrl({ data: { accessToken: token, redirectUri } });
      if (res.mode === 'simulated') {
        const connected = await completeMetaOAuthCallback({
          data: {
            accessToken: token,
            code: 'meta_sim_code',
            state: res.state,
            redirectUri,
          },
        });
        setStatus(connected);
        toast.success('Meta Business (IG + FB + Ads) connected!');
      } else {
        window.location.href = res.url;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to connect Meta.');
    } finally {
      setIsActing(false);
    }
  };

  const handleDisconnect = async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    setIsActing(true);
    try {
      await disconnectMetaIntegration({ data: { accessToken: token } });
      setStatus({
        connected: false,
        platform: 'meta',
        pageId: null,
        pageName: null,
        igBusinessId: null,
        igUsername: null,
        adAccountId: null,
        tokenExpiresAt: null,
        status: 'disconnected',
      });
      toast.success('Meta integration disconnected.');
    } catch {
      toast.error('Failed to disconnect Meta.');
    } finally {
      setIsActing(false);
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
            SOCIAL &amp; ADS CHANNELS
          </p>
          <h2 className="mt-1 text-base font-semibold text-zinc-900">
            Instagram, Facebook &amp; Meta Ads
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            AES-256-GCM encrypted OAuth tokens. Meta Ad drafts are always created PAUSED for spend safety.
          </p>
        </div>

        {isLoading ? (
          <Loader2 size={16} className="animate-spin text-zinc-400" />
        ) : status?.connected ? (
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 size={13} /> {status.igUsername || '@atelier.studio'} · {status.pageName || 'Facebook Page'}
              </span>
            </div>
            <button
              type="button"
              disabled={isActing}
              onClick={() => void handleDisconnect()}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Unplug size={13} /> Disconnect
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isActing}
            onClick={() => void handleConnectMeta()}
            className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {isActing ? <Loader2 size={14} className="animate-spin" /> : <Globe2 size={14} />}
            Connect Meta (IG + FB + Ads)
          </button>
        )}
      </div>
    </section>
  );
}
