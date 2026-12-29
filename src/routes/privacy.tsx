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
          PRIVACY NOTICE · UPDATED 29 DEC 2026
        </p>
        <h1 className="mt-2 font-serif text-4xl font-normal text-zinc-950">
          Privacy &amp; AI Data Processing Policy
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
              1. Account, Payment &amp; Security Data
            </h2>
            <p>
              ATELIER collects your name, work email address, brand/studio name, authentication
              metadata (via Supabase Auth), hashed trusted-device identifiers (never raw tokens),
              billing order identifiers (card details remain solely with the payment processor),
              and security telemetry (rate-limit, Turnstile verification, and tamper-evident audit
              records).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              2. Garment Uploads &amp; AI Generation
            </h2>
            <p>
              Uploaded garment photos, optional reference photos, casting selections, and prompts
              are processed server-side through Google Gemini APIs solely to generate your
              requested catalog imagery. You must own the rights to uploaded garments and hold
              explicit consent from any real person shown in uploaded photos. Operational logs store
              redacted prompt traces solely for quality review, abuse prevention, and dispute
              resolution.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              3. Legal Bases for Processing (GDPR Art. 6 &amp; DPDP Act 2023)
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Contract performance:</strong> Creating your account, managing credits, and
                generating requested imagery.
              </li>
              <li>
                <strong>Consent:</strong> Processing uploaded photos/likenesses, optional
                60-day trusted-device persistence, and optional third-party social connections.
              </li>
              <li>
                <strong>Legitimate interests:</strong> Fraud/bot prevention, Turnstile challenges,
                service reliability, and security diagnostics.
              </li>
              <li>
                <strong>Legal obligation:</strong> Retaining financial ledger records, tax
                documentation, and security audit logs where required by law.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              4. Sub-Processors &amp; Cross-Border Transfers
            </h2>
            <p>
              Depending on where you access ATELIER, your data may be processed in India, the
              United States, and European edge regions under provider-level transfer safeguards
              (such as Standard Contractual Clauses or applicable adequacy frameworks) by:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Supabase (Authentication, Postgres database with Row Level Security, and private
                Storage buckets)
              </li>
              <li>Google Gemini API (Server-side fashion image synthesis &amp; prompt compilation)</li>
              <li>Cloudflare (Workers edge runtime, TLS, CDN, WAF, and Turnstile bot protection)</li>
              <li>Razorpay (Payment processing and webhook verification, when billing is active)</li>
              <li>
                Email SMTP provider (e.g., Resend — transactional OTP and verification emails once
                connected)
              </li>
              <li>Meta (Optional Instagram/Facebook publishing only if you connect an account)</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              5. Browser Storage &amp; Trusted Devices
            </h2>
            <p>
              We use browser <code>localStorage</code>, <code>sessionStorage</code>, and{' '}
              <code>IndexedDB</code> solely for session continuity, workspace preferences, and
              cached studio history. Session and workspace caches are cleared when you sign out. If
              you explicitly opt in to <strong>&ldquo;Trust this device for 60 days&rdquo;</strong>,
              an opaque device token remains in browser <code>localStorage</code> across logouts so
              you are not prompted for an email OTP on every login; you can revoke it anytime from{' '}
              <strong>Settings → Email OTP &amp; Trusted Devices</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              6. Data Retention Periods
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Uploaded garments, reference photos &amp; renders:</strong> Retained while
                your account is active and deleted when you delete your account or request erasure.
              </li>
              <li>
                <strong>Trusted device records:</strong> Automatically expire after{' '}
                <strong>60 days</strong> or immediately upon revocation.
              </li>
              <li>
                <strong>Rate-limit &amp; temporary telemetry:</strong> Short-lived operational
                windows purged periodically.
              </li>
              <li>
                <strong>Financial ledger &amp; immutable audit logs:</strong> Retained for up to
                7–8 years (referenced by user ID) where required by applicable tax, accounting, or
                security laws.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              7. Your Privacy Rights &amp; CCPA/CPRA Notice
            </h2>
            <p>
              Depending on your jurisdiction (including India&apos;s DPDP Act 2023, EU/UK GDPR, and
              California CCPA/CPRA), you may have the right to: access, correct, delete/erase,
              export/port, or restrict processing of your personal data; withdraw consent at any
              time; object to legitimate-interest processing; and lodge a complaint with your local
              data protection authority (such as the Data Protection Board of India or your EU
              supervisory authority).
            </p>
            <p>
              <strong>No Sale or Sharing:</strong> ATELIER does <strong>not</strong> sell your
              personal information or share it for cross-context behavioral advertising.
            </p>
            <p>
              You can delete your account directly from <strong>Settings</strong> or email{' '}
              <a href="mailto:directors@atelier.fashion" className="underline">
                directors@atelier.fashion
              </a>{' '}
              (we aim to respond within 30 days).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-900">
              8. Breach Notification &amp; Grievance Contact
            </h2>
            <p>
              In the event of a confirmed security breach affecting personal data, ATELIER will
              contain the incident, rotate affected credentials, and notify impacted users and
              regulators in accordance with applicable law. Grievance contact:{' '}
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
