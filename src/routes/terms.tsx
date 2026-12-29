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
          TERMS OF SERVICE · UPDATED 29 DEC 2026
        </p>
        <h1 className="mt-2 font-serif text-4xl font-normal text-zinc-950">
          Terms of Service &amp; Acceptable Use
        </h1>
        <p className="mt-3 text-xs text-zinc-500">
          Operator: ATELIER (pre-incorporation platform; formal legal entity registration in
          progress). Contact:{' '}
          <a href="mailto:directors@atelier.fashion" className="underline">
            directors@atelier.fashion
          </a>
          .
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-700">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              1. Eligibility &amp; Commercial Output
            </h2>
            <p>
              You must be at least 18 years old (or the age of majority in your jurisdiction) to use
              ATELIER. Subject to your active plan and credit balance, you retain commercial usage
              rights to imagery generated from garments and prompts you own or license.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              2. AI-Generated Content Disclosure &amp; Limitations
            </h2>
            <p>
              Outputs created in ATELIER are synthetically generated using third-party AI models.
              Minor variations in fabric texture, color shade, drape, or details may occur. You are
              solely responsible for reviewing every output for accuracy before publishing and for
              applying any synthetic-media or AI-generated model disclosures required by law (such
              as the EU AI Act or local advertising standards).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              3. Copyright, Portrait Rights &amp; Acceptable Use
            </h2>
            <p>
              You retain ownership of your original uploaded photos and grant ATELIER only a
              limited, non-exclusive license to store, process, and send them to our AI processing
              sub-processors solely to deliver the service. You warrant that you hold all necessary
              copyrights, trademarks, and explicit written consent for any garments, prints,
              reference photos, competitor/stock images, or real human likenesses (portrait rights)
              uploaded to ATELIER. You may not upload infringing, unlawful, sexually explicit,
              harmful, or deceptive content, nor attempt to bypass credit, rate-limit, Turnstile,
              OTP, or access controls.
            </p>
            <p>
              <strong>Copyright &amp; Takedown Notice (EU / DMCA / India):</strong> If you believe
              content uploaded to or generated via ATELIER infringes your copyright, trademark, or
              portrait rights, email{' '}
              <a href="mailto:directors@atelier.fashion" className="underline">
                directors@atelier.fashion
              </a>{' '}
              with proof of ownership and the relevant asset details for prompt review and removal.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              4. Third-Party Links &amp; Integrations
            </h2>
            <p>
              ATELIER may contain links to or integrate with third-party websites and services
              (such as payment gateways, social platforms, or external documentation). We do not
              control, endorse, or assume responsibility for the content, copyrights, availability,
              or privacy practices of any external websites or third-party links.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              5. Credits, Cancellations &amp; Refunds
            </h2>
            <p>
              Credits are consumed per generation job according to the active model and resolution
              schedule. Failed generations caused by verified provider or system errors are not
              charged or are refunded to your credit balance. Because AI compute costs are incurred
              immediately upon generation, completed renders are generally non-refundable. You may
              delete your account at any time from Settings. For billing inquiries or refund
              requests, contact{' '}
              <a href="mailto:directors@atelier.fashion" className="underline">
                directors@atelier.fashion
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              6. Warranty Disclaimer &amp; Limitation of Liability
            </h2>
            <p>
              ATELIER is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
              warranties of uninterrupted uptime, exact physical color matching, or fitness for a
              particular purpose. To the maximum extent permitted by applicable law, ATELIER shall
              not be liable for any indirect, incidental, consequential, or lost-profit damages,
              and total aggregate liability for any claim shall not exceed the amount actually paid
              by you to ATELIER in the three (3) months preceding the claim.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">7. Indemnification</h2>
            <p>
              You agree to indemnify and hold harmless ATELIER and its operators from any claims,
              losses, or legal costs arising from content you upload (including copyrighted designs,
              trademarks, or non-consensual likenesses), your published AI imagery, or your breach
              of these Terms.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              8. Governing Law &amp; Updates
            </h2>
            <p>
              These Terms are governed by the laws of India, without regard to conflict-of-law
              principles. We may update these Terms and the Privacy Policy as our legal entity
              registration and services evolve; material changes will be reflected by the updated
              date above.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
