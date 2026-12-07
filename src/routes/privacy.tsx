import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { PublicNav } from '../components/public-nav';

export const Route = createFileRoute('/privacy')({
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
  return (
    <div className="site-shell min-h-screen bg-[#faf9f5] text-zinc-900">
      <PublicNav />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to ATELIER
        </Link>

        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
          PRIVACY NOTICE · EFFECTIVE 04 DEC 2026
        </p>
        <h1 className="mt-2 font-serif text-4xl font-normal text-zinc-950">
          Privacy &amp; AI Data Processing Policy
        </h1>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-700">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">1. Account &amp; Workspace Data</h2>
            <p>
              ATELIER collects your name, work email address, brand/studio label, and authentication
              metadata via Supabase Auth to provision and secure your workspace.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">2. Garment Uploads &amp; AI Generation</h2>
            <p>
              Uploaded garment flat-lays, casting selections, and creative prompts are transmitted
              server-side to Google Gemini image generation APIs solely to synthesize your requested
              catalog imagery. Prompts are redacted in operational telemetry logs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">3. Sub-Processors</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Supabase (Authentication, Postgres database, and private Storage buckets)</li>
              <li>Google Gemini API (Server-side fashion image synthesis)</li>
              <li>Cloudflare Workers (Edge application runtime and TLS termination)</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">4. Retention &amp; Deletion</h2>
            <p>
              Account records, credit ledger entries, and generated assets are retained while your
              workspace is active or as required for financial/audit compliance. To request account
              or asset deletion, contact{' '}
              <a href="mailto:directors@atelier.fashion" className="underline">
                directors@atelier.fashion
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
