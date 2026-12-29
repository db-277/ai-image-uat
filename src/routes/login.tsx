import { createFileRoute, Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ArrowLeft, ArrowUpRight, CheckCircle2, KeyRound, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Brand } from '../components/brand';
import { getTurnstileSiteKey, TurnstileWidget } from '../components/ui/TurnstileWidget';
import { authService } from '../lib/auth-service';
import { creativeAssetUrl } from '../lib/creatives-cdn';

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid work email address'),
  password: z.string().min(1, 'Password is required'),
});

export interface LoginSearch {
  redirect?: string;
}

export const Route = createFileRoute('/login')({
  component: Login,
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
});

export function Login() {
  const navigate = useNavigate();
  const search = useSearch({ from: '/login' });
  const redirectTarget = search.redirect || '/app';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authMode, setAuthMode] = useState<'direct' | 'quick-demo'>('direct');

  // Forgot password state
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [isForgotSubmitting, setIsForgotSubmitting] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);

  // Email OTP + Trusted Device (60 days) state
  const [otpRequired, setOtpRequired] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(false);
  const [isOtpVerifying, setIsOtpVerifying] = useState(false);
  const [isResendingOtp, setIsResendingOtp] = useState(false);

  // Cloudflare Turnstile state
  const turnstileEnabled = Boolean(getTurnstileSiteKey());
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [forgotTurnstileToken, setForgotTurnstileToken] = useState<string | null>(null);
  const [forgotTurnstileResetKey, setForgotTurnstileResetKey] = useState(0);

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const validation = loginSchema.safeParse({ email, password });
    if (!validation.success) {
      const formatted = validation.error.format();
      setFieldErrors({
        email: formatted.email?._errors[0],
        password: formatted.password?._errors[0],
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (turnstileEnabled && !turnstileToken) {
        toast.error('Please complete the human verification challenge.');
        setIsSubmitting(false);
        return;
      }

      const result = await authService.login(
        email,
        password,
        turnstileEnabled ? turnstileToken || undefined : undefined
      );
      if (result.otpRequired) {
        setOtpRequired(true);
        setOtpCode('');
        setTrustDevice(false);
        toast.info('We sent a 6-digit verification code to your email.');
      } else if (result.success) {
        toast.success(`Welcome back, ${result.user?.fullName || 'Creator'}!`);
        navigate({ to: redirectTarget });
      } else {
        setTurnstileResetKey((k) => k + 1);
        toast.error(result.error || 'Authentication failed. Please verify credentials.');
      }
    } catch {
      setTurnstileResetKey((k) => k + 1);
      toast.error('Unable to connect to the authentication service.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = (type: 'creator' | 'enterprise') => {
    const user = authService.loginWithDemo(type);
    toast.success(`Signed in as ${user.fullName} (${user.brandName}) — ${user.creditBalance} Credits available`);
    navigate({ to: redirectTarget });
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsOtpVerifying(true);
    try {
      const res = await authService.verifyLoginEmailOtp(email, otpCode, trustDevice);
      if (res.success) {
        toast.success(
          trustDevice
            ? `Welcome back, ${res.user?.fullName || 'Creator'}! Device trusted for 60 days.`
            : `Welcome back, ${res.user?.fullName || 'Creator'}!`
        );
        setOtpRequired(false);
        setOtpCode('');
        navigate({ to: redirectTarget });
      } else {
        toast.error(res.error || 'Invalid or expired verification code.');
      }
    } catch {
      toast.error('Unable to verify email code.');
    } finally {
      setIsOtpVerifying(false);
    }
  };

  const handleResendLoginOtp = async () => {
    setIsResendingOtp(true);
    try {
      const res = await authService.sendLoginEmailOtp(email);
      if (res.success) {
        toast.success('A new 6-digit code has been sent to your email.');
      } else {
        toast.error(res.error || 'Could not resend code.');
      }
    } finally {
      setIsResendingOtp(false);
    }
  };

  const handleOtpCancel = async () => {
    await authService.cancelEmailOtpLogin();
    setOtpRequired(false);
    setOtpCode('');
  };

  const handleGoogleLogin = async () => {
    try {
      const url = await authService.getSocialLoginUrl('google');
      if (url && url !== '#social-oauth') {
        window.location.href = url;
      } else {
        toast.error('Google Sign-In is not configured. Connect your backend or Supabase OAuth credentials.');
      }
    } catch {
      toast.error('Unable to start Google Sign-In. Please try again later.');
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail || !forgotEmail.includes('@')) {
      toast.error('Please enter a valid email address');
      return;
    }
    if (turnstileEnabled && !forgotTurnstileToken) {
      toast.error('Please complete the human verification challenge.');
      return;
    }
    setIsForgotSubmitting(true);
    try {
      const res = await authService.forgotPassword(
        forgotEmail,
        turnstileEnabled ? forgotTurnstileToken || undefined : undefined
      );
      if (res.success) {
        setForgotSuccess(true);
        toast.success(res.message || 'Password reset instructions sent to your email.');
      } else {
        setForgotTurnstileResetKey((k) => k + 1);
        toast.error(res.error || 'Unable to reach the password recovery service.');
      }
    } catch {
      setForgotTurnstileResetKey((k) => k + 1);
      toast.error('Unable to reach the password recovery service. Please try again.');
    } finally {
      setIsForgotSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Visual Editorial Left Rail */}
      <div className="auth-art">
        <img
          src={creativeAssetUrl('/creatives/hero-model-trench.jpg')}
          alt="Haute Couture Editorial Campaign"
        />
        <div className="auth-art-overlay">
          <span>ATELIER / STUDIO NOTES</span>
          <h2>
            Make space<br />
            for the <em>unexpected.</em>
          </h2>
          <span>FASHION IMAGERY, DIRECTED.</span>
          <div className="auth-pill-badges">
            <span className="auth-pill">4K Multi-Engine</span>
            <span className="auth-pill">Sub-mm Drape Fidelity</span>
            <span className="auth-pill">Commercial Clearance</span>
          </div>
        </div>
      </div>

      {/* Form Right Rail */}
      <div className="auth-form-wrap">
        <Brand />
        <div className="auth-form">
          <Link to="/" className="back-link">
            <ArrowLeft size={14} /> Back to ATELIER
          </Link>

          <div className="eyebrow">WELCOME BACK</div>
          <h1>
            Enter your<br />
            <em>creative space.</em>
          </h1>
          <p>Sign in to orchestrate luxury fashion photoshoots in minutes.</p>

          {/* Mode Switcher (demo access gated to dev / explicit preview flag) */}
          {(import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true') && (
            <div className="auth-mode-toggle" style={{ display: 'flex', gap: '8px', margin: '16px 0 20px', background: 'rgba(0,0,0,0.04)', padding: '4px', borderRadius: '8px' }}>
              <button
                type="button"
                className={`button button-small ${authMode === 'direct' ? 'button-dark' : 'button-ghost'}`}
                style={{ flex: 1, height: '36px', fontSize: '13px' }}
                onClick={() => setAuthMode('direct')}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`button button-small ${authMode === 'quick-demo' ? 'button-dark' : 'button-ghost'}`}
                style={{ flex: 1, height: '36px', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                onClick={() => setAuthMode('quick-demo')}
              >
                <Sparkles size={14} /> 1-Click Demo
              </button>
            </div>
          )}

          {otpRequired ? (
            <form
              onSubmit={handleOtpSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: '14px', margin: '16px 0' }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid rgba(52, 211, 153, 0.3)',
                  background: 'rgba(52, 211, 153, 0.08)',
                }}
              >
                <ShieldCheck size={18} color="#34d399" />
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Email Verification Required
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Enter the 6-digit OTP sent to {email}.
                  </div>
                </div>
              </div>

              <label>
                Email OTP code
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  style={{
                    textAlign: 'center',
                    fontFamily: 'monospace',
                    fontSize: '18px',
                    letterSpacing: '0.35em',
                  }}
                  required
                  autoFocus
                />
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  margin: 0,
                }}
              >
                <input
                  type="checkbox"
                  checked={trustDevice}
                  onChange={(e) => setTrustDevice(e.target.checked)}
                />
                Trust this device for 60 days
              </label>

              <button
                className="button button-dark button-full"
                type="submit"
                disabled={isOtpVerifying || otpCode.length !== 6}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                {isOtpVerifying ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Verifying...
                  </>
                ) : (
                  <>
                    Verify &amp; Sign In <ArrowUpRight size={15} />
                  </>
                )}
              </button>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={handleOtpCancel}
                  disabled={isOtpVerifying}
                >
                  Back to Sign In
                </button>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={handleResendLoginOtp}
                  disabled={isResendingOtp || isOtpVerifying}
                >
                  {isResendingOtp ? 'Sending...' : 'Resend OTP'}
                </button>
              </div>
            </form>
          ) : authMode === 'direct' ? (
            <>
              {/* Social Login */}
              <button
                type="button"
                className="button button-outline button-full"
                onClick={handleGoogleLogin}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '16px' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                Continue with Google
              </button>

              <div className="auth-divider" style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '14px 0', color: 'var(--text-muted)', fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                <span style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
                or with email
                <span style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
              </div>

              {/* Email + Password Form */}
              <form onSubmit={handleDirectSubmit}>
                <label>
                  Work email
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    placeholder="you@yourbrand.com"
                    autoComplete="email"
                    required
                  />
                  {fieldErrors.email && <span className="field-error" style={{ color: '#f87171', fontSize: '12px', marginTop: '4px', display: 'block' }}>{fieldErrors.email}</span>}
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                    placeholder="••••••••••••"
                    autoComplete="current-password"
                    required
                  />
                  {fieldErrors.password && <span className="field-error" style={{ color: '#f87171', fontSize: '12px', marginTop: '4px', display: 'block' }}>{fieldErrors.password}</span>}
                </label>

                <div className="form-inline" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '8px 0 16px' }}>
                  <label className="checkbox-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', margin: 0 }}>
                    <input type="checkbox" defaultChecked /> Remember me
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setIsForgotPasswordOpen(true);
                    }}
                    style={{ background: 'none', border: 'none', color: 'var(--accent-gold-hover)', textDecoration: 'underline', fontSize: '13px', cursor: 'pointer' }}
                  >
                    Forgot password?
                  </button>
                </div>

                <TurnstileWidget
                  onTokenChange={setTurnstileToken}
                  resetKey={turnstileResetKey}
                />

                <button
                  className="button button-dark button-full"
                  type="submit"
                  disabled={isSubmitting || (turnstileEnabled && !turnstileToken)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Verifying...
                    </>
                  ) : (
                    <>
                      Sign In <ArrowUpRight size={15} />
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            /* Quick Demo Access Box */
            <div className="quick-demo-container" style={{ display: 'flex', flexDirection: 'column', gap: '12px', margin: '10px 0' }}>
              <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <strong style={{ fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)' }}>
                    <Sparkles size={15} color="var(--accent-gold)" /> Studio Brand Creator
                  </strong>
                  <span style={{ fontSize: '11px', background: 'rgba(212, 175, 55, 0.16)', color: 'var(--accent-gold-hover)', border: '1px solid rgba(212, 175, 55, 0.35)', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>250 CREDITS</span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 10px', lineHeight: 1.4 }}>
                  Test-drive garment draping, virtual casting, and high-fidelity 4K renders as Amelia Reed (Studio Serein).
                </p>
                <button
                  type="button"
                  className="button button-dark button-small button-full"
                  onClick={() => handleDemoLogin('creator')}
                >
                  Enter Workspace as Creator <ArrowUpRight size={14} />
                </button>
              </div>

              <div style={{ padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <strong style={{ fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)' }}>
                    <ShieldCheck size={15} color="#6ee7b7" /> Enterprise Studio Director
                  </strong>
                  <span style={{ fontSize: '11px', background: 'rgba(52, 211, 153, 0.14)', color: '#6ee7b7', border: '1px solid rgba(52, 211, 153, 0.3)', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>1,000 CREDITS</span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '0 0 10px', lineHeight: 1.4 }}>
                  Full multi-brand access, batch ZIP export, custom AI persona generation, and commercial clearance ledger.
                </p>
                <button
                  type="button"
                  className="button button-outline button-small button-full"
                  onClick={() => handleDemoLogin('enterprise')}
                >
                  Enter Workspace as Director <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          )}

          <div className="auth-switch" style={{ marginTop: '20px' }}>
            New to ATELIER? <Link to="/signup" style={{ fontWeight: 600, textDecoration: 'underline' }}>Create an account</Link>
          </div>

          <div className="auth-disclaimer" style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <KeyRound size={13} /> Dual auth enabled: Spring Boot backend API with Supabase token synchronization.
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {isForgotPasswordOpen && (
        <div className="modal-backdrop" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '20px' }}>
          <div className="modal-card" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)', borderRadius: '14px', padding: '28px', maxWidth: '440px', width: '100%', boxShadow: '0 20px 40px rgba(0,0,0,0.65)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)' }}>Reset your password</h3>
            <p style={{ margin: '0 0 16px', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Enter your registered work email and we will send you secure recovery instructions.
            </p>

            {forgotSuccess ? (
              <div style={{ textAlign: 'center', padding: '16px 0' }}>
                <CheckCircle2 size={36} color="#6ee7b7" style={{ margin: '0 auto 12px' }} />
                <p style={{ fontSize: '14px', fontWeight: 500, margin: '0 0 16px', color: 'var(--text-primary)' }}>Recovery link dispatched!</p>
                <button
                  type="button"
                  className="button button-dark button-full"
                  onClick={() => {
                    setIsForgotPasswordOpen(false);
                    setForgotSuccess(false);
                  }}
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotPasswordSubmit}>
                <label style={{ display: 'block', marginBottom: '14px' }}>
                  Email address
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@yourbrand.com"
                    required
                  />
                </label>
                <TurnstileWidget
                  onTokenChange={setForgotTurnstileToken}
                  resetKey={forgotTurnstileResetKey}
                />
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    className="button button-outline"
                    style={{ flex: 1 }}
                    onClick={() => setIsForgotPasswordOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button button-dark"
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                    disabled={isForgotSubmitting || (turnstileEnabled && !forgotTurnstileToken)}
                  >
                    {isForgotSubmitting ? <Loader2 size={15} className="animate-spin" /> : 'Send Link'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
