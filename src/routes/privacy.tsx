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
          PRIVACY NOTICE · UPDATED 25 DEC 2026
        </p>
        <h1 className="mt-2 font-serif text-4xl font-normal text-zinc-950">
          Privacy &amp; AI Data Processing Policy
        </h1>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-700">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">1. Account, Payment &amp; Device Data</h2>
            <p>
              ATELIER collects your name, work email address, brand/studio name, authentication
              metadata (via Supabase Auth), billing order identifiers (card details remain solely
              with Razorpay), and security telemetry (rate-limit and audit records).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">2. Garment Uploads &amp; AI Generation</h2>
            <p>
              Uploaded garment photos, reference photos, casting selections, and prompts are sent
              server-side to Google Gemini APIs solely to generate your requested catalog imagery.
              You must own the rights to uploaded garments and hold explicit consent from any real
              person shown in uploaded photos. Prompts are redacted in operational logs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">3. Sub-Processors &amp; Cross-Border Processing</h2>
            <p>
              Data may be processed in India, the United States, and European edge regions by:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Supabase (Authentication, Postgres database with RLS, and private Storage buckets)</li>
              <li>Google Gemini API (Server-side fashion image synthesis &amp; prompt compilation)</li>
              <li>Cloudflare (Edge runtime, TLS, CDN, and bot/WAF protection)</li>
              <li>Razorpay (Payment processing and webhook verification)</li>
              <li>Meta (Optional Instagram/Facebook publishing only if you connect an account)</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">4. Browser Storage</h2>
            <p>
              We use browser <code>localStorage</code>, <code>sessionStorage</code>, and{' '}
              <code>IndexedDB</code> solely for session continuity, workspace preferences, and
              cached studio history. All local workspace caches are cleared when you sign out.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">5. Retention, Deletion &amp; Your Rights</h2>
            <p>
              Uploaded garments and generated renders are stored while your workspace is active and
              removed upon account deletion. Financial ledger entries and tamper-evident audit logs
              are retained as required by applicable tax and security laws (referenced by user ID).
              You may delete your account directly from Settings or request access/deletion by
              emailing{' '}
              <a href="mailto:directors@atelier.fashion" className="underline">
                directors@atelier.fashion
              </a>{' '}
              (we respond within 30 days).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">6. Breach Notification &amp; Grievance Contact</h2>
            <p>
              In the event of a confirmed security breach affecting personal data, ATELIER will
              contain the incident, rotate affected credentials, and notify impacted users and
              regulators in accordance with applicable law (including India&apos;s DPDP Act, 2023
              and GDPR where applicable). Grievance contact:{' '}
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
