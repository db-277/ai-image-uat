import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { PublicNav } from '../components/public-nav';

export const Route = createFileRoute('/terms')({
  component: TermsOfServicePage,
});

function TermsOfServicePage() {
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
          TERMS OF SERVICE · UPDATED 25 DEC 2026
        </p>
        <h1 className="mt-2 font-serif text-4xl font-normal text-zinc-950">
          Terms of Service &amp; Acceptable Use
        </h1>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-700">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">1. Eligibility &amp; Commercial Output</h2>
            <p>
              You must be at least 18 years old (or the age of majority in your jurisdiction) to use
              ATELIER. Subject to your active plan and credit balance, you retain commercial usage
              rights to imagery generated from garments and prompts you own or license.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">2. AI-Generated Content Disclosure</h2>
            <p>
              Outputs created in ATELIER are synthetically generated using AI models. You should
              review every image for accuracy before publishing and apply applicable synthetic
              content or AI-generated model disclosures required in your advertising jurisdictions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">3. Likeness Consent &amp; Acceptable Use</h2>
            <p>
              You warrant that you hold necessary rights and consent for any garments, trademarks,
              or real human likenesses uploaded to ATELIER. You may not upload infringing, unlawful,
              or deceptive content, nor attempt to bypass credit, rate-limit, or access controls.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">4. Credits, Refunds &amp; Support</h2>
            <p>
              Credits are consumed per generation job according to the active model schedule. For
              billing inquiries or refund requests, contact{' '}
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
