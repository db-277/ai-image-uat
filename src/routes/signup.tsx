import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, ArrowUpRight, ChevronRight, Loader2, RefreshCw, Shield, Sparkles } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Brand } from '../components/brand';
import { getTurnstileSiteKey, TurnstileWidget } from '../components/ui/TurnstileWidget';
import { authService } from '../lib/auth-service';
import { verifyTurnstileServerFn } from '../lib/server/turnstile-fn';
import { creativeAssetUrl } from '../lib/creatives-cdn';

export const signupSchema = z.object({
  fullName: z.string().min(2, 'Please enter your full name'),
  brandName: z.string().min(2, 'Please enter your brand or studio name'),
  email: z.string().email('Please enter a valid work email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.string().min(1, 'Please select your segment'),
});

export const Route = createFileRoute('/signup')({ component: Signup });

export function Signup() {
  const navigate = useNavigate();

  // Multi-step state
  const [step, setStep] = useState<'details' | 'otp'>('details');

  // Form fields
  const [fullName, setFullName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Haute Couture & Luxury');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // OTP state (6 separate digits for tactile feedback)
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [localOtpHint, setLocalOtpHint] = useState<string | null>(null);
  const [otpError, setOtpError] = useState('');
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);
  const otpInputsRef = useRef<(HTMLInputElement | null)[]>([]);

  // Cloudflare Turnstile state
  const turnstileEnabled = Boolean(getTurnstileSiteKey());
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  // Timer countdown for OTP resend
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (step === 'otp' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((c) => {
          if (c <= 1) {
            setCanResend(true);
            return 0;
          }
          return c - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [step, countdown]);

  // Handle Details submission -> register
  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const validation = signupSchema.safeParse({ fullName, brandName, email, password, role });
    if (!validation.success) {
      const errMap: Record<string, string> = {};
      validation.error.issues.forEach((issue) => {
        if (issue.path[0]) errMap[issue.path[0].toString()] = issue.message;
      });
      setFieldErrors(errMap);
      return;
    }
    if (!acceptedTerms) {
      setFieldErrors({ acceptedTerms: 'Please accept the Privacy Policy and Terms of Service.' });
      toast.error('Please accept the Privacy Policy and Terms of Service.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (turnstileEnabled) {
        if (!turnstileToken) {
          toast.error('Please complete the human verification challenge.');
          setIsSubmitting(false);
          return;
        }
        const check = await verifyTurnstileServerFn({ data: { token: turnstileToken } });
        if (!check.ok) {
          setTurnstileResetKey((k) => k + 1);
          toast.error(check.reason || 'Bot verification failed. Please retry.');
          setIsSubmitting(false);
          return;
        }
      }

      const res = await authService.register({
        email,
        password,
        fullName,
        brandName,
      });

      if (res.success) {
        if (res.devOtp) {
          setLocalOtpHint(res.devOtp);
          toast.success(`Account created! Local verification code: ${res.devOtp}`);
        } else {
          toast.success(res.message || 'Verification code sent to your email.');
        }
        setStep('otp');
        setCountdown(60);
        setCanResend(false);
        // Focus first OTP slot after transition
        setTimeout(() => otpInputsRef.current[0]?.focus(), 150);
      } else {
        setTurnstileResetKey((k) => k + 1);
        toast.error(res.error || 'Registration failed. Please check your details.');
      }
    } catch {
      setTurnstileResetKey((k) => k + 1);
      toast.error('Unable to reach the registration service. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle OTP digit changes
  const handleDigitChange = (index: number, value: string) => {
    // Only accept numeric digit
    const char = value.slice(-1);
    if (char && !/^\d$/.test(char)) return;

    const newDigits = [...otpDigits];
    newDigits[index] = char;
    setOtpDigits(newDigits);
    setOtpError('');

    // Advance focus
    if (char && index < 5) {
      otpInputsRef.current[index + 1]?.focus();
    }

    // Auto submit if all 6 digits entered
    if (char && index === 5 && newDigits.every((d) => d !== '')) {
      const fullCode = newDigits.join('');
      executeVerifyOtp(fullCode);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').trim();
    if (/^\d{6}$/.test(pasted)) {
      const digits = pasted.split('');
      setOtpDigits(digits);
      otpInputsRef.current[5]?.focus();
      executeVerifyOtp(pasted);
    }
  };

  const executeVerifyOtp = async (code: string) => {
    setIsVerifyingOtp(true);
    setOtpError('');
    try {
      const res = await authService.verifySignupOtp(email, code);
      if (res.success) {
        if (trustDevice) {
          await authService.trustCurrentDevice();
          toast.success('Workspace verified! Device trusted for 60 days.');
        } else {
          toast.success('Workspace verified! 100 creation credits granted.');
        }
        navigate({ to: '/app' });
      } else {
        setOtpError(res.error || 'Invalid OTP code.');
        toast.error(res.error || 'Invalid verification code.');
      }
    } catch {
      setOtpError('Unable to verify code. Please check your connection and try again.');
      toast.error('Unable to reach the verification service.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResend) return;
    const res = await authService.resendSignupOtp(email);
    if (res.success) {
      if (res.devOtp) {
        setLocalOtpHint(res.devOtp);
        toast.success(`New verification code: ${res.devOtp}`);
      } else {
        toast.success('New 6-digit code sent to ' + email);
      }
      setCountdown(60);
      setCanResend(false);
      setOtpDigits(['', '', '', '', '', '']);
      otpInputsRef.current[0]?.focus();
    } else {
      toast.error(res.error || 'Unable to resend verification code right now.');
    }
  };

  const handleInstantDemo = () => {
    authService.loginWithDemo('creator');
    toast.success('Instant studio demo started as Amelia Reed (Studio Serein)');
    navigate({ to: '/app' });
  };

  return (
    <div className="auth-page">
      {/* Left visual rail */}
      <div className="auth-art">
        <img
          src={creativeAssetUrl('/creatives/lb-camel-coat.jpg')}
          alt="Fashion Studio Production"
        />
        <div className="auth-art-overlay">
          <span>ATELIER / THE CREATIVE WORKSPACE</span>
          <h2>
            Your point<br />
            of <em>view, amplified.</em>
          </h2>
          <span>CREATE WITH INTENTION.</span>
          <div className="auth-pill-badges">
            <span className="auth-pill">100 Free Credits on Signup</span>
            <span className="auth-pill">Commercial IP Ownership</span>
          </div>
        </div>
      </div>

      {/* Right form rail */}
      <div className="auth-form-wrap">
        <Brand />
        <div className="auth-form">
          <Link to="/" className="back-link">
            <ArrowLeft size={14} /> Back to ATELIER
          </Link>

          {step === 'details' ? (
            <>
              <div className="eyebrow">A NEW CREATIVE CHAPTER</div>
              <h1>
                Make room<br />
                for <em>your vision.</em>
              </h1>
              <p>Set up your workspace. 100 free photoshoot credits are waiting for you.</p>

              {/* 1-Click Instant Demo Button (dev / explicit preview flag only) */}
              {(import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true') && (
                <div style={{ margin: '14px 0 18px', padding: '12px 14px', background: 'var(--bg-surface)', borderRadius: '8px', border: '1px solid rgba(212, 175, 55, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <strong style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--text-primary)' }}>
                      <Sparkles size={14} color="var(--accent-gold)" /> Evaluating the Studio?
                    </strong>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Skip sign-up & launch instant interactive demo</span>
                  </div>
                  <button
                    type="button"
                    className="button button-dark button-small"
                    onClick={handleInstantDemo}
                    style={{ fontSize: '12px', whiteSpace: 'nowrap' }}
                  >
                    Quick Demo <ArrowUpRight size={13} />
                  </button>
                </div>
              )}

              <form onSubmit={handleDetailsSubmit}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <label>
                    Full name
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Amelia Reed"
                      required
                    />
                    {fieldErrors.fullName && <span className="field-error" style={{ color: '#f87171', fontSize: '11px' }}>{fieldErrors.fullName}</span>}
                  </label>
                  <label>
                    Brand or studio name
                    <input
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      placeholder="e.g. Studio Serein"
                      required
                    />
                    {fieldErrors.brandName && <span className="field-error" style={{ color: '#f87171', fontSize: '11px' }}>{fieldErrors.brandName}</span>}
                  </label>
                </div>

                <label>
                  Work email
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@yourbrand.com"
                    autoComplete="email"
                    required
                  />
                  {fieldErrors.email && <span className="field-error" style={{ color: '#f87171', fontSize: '11px' }}>{fieldErrors.email}</span>}
                </label>

                <label>
                  Password (min 6 characters)
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a secure password"
                    autoComplete="new-password"
                    required
                  />
                  {fieldErrors.password && <span className="field-error" style={{ color: '#f87171', fontSize: '11px' }}>{fieldErrors.password}</span>}
                </label>

                <label>
                  Fashion sector
                  <select value={role} onChange={(e) => setRole(e.target.value)}>
                    <option>Haute Couture & Luxury</option>
                    <option>Ethnic & Traditional Wear (Saree, Lehenga, Kurti)</option>
                    <option>Western Ready-to-Wear</option>
                    <option>D2C Apparel Brand</option>
                    <option>Fashion Photography Agency</option>
                  </select>
                </label>

                <label className="checkbox-label" style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', gap: '8px', fontSize: '11px', fontWeight: 400, color: '#52525b', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      if (fieldErrors.acceptedTerms) {
                        setFieldErrors((prev) => ({ ...prev, acceptedTerms: '' }));
                      }
                    }}
                    style={{ width: 'auto', marginTop: '2px' }}
                  />
                  <span>
                    I agree to the{' '}
                    <Link to="/terms" style={{ textDecoration: 'underline', fontWeight: 600 }}>
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" style={{ textDecoration: 'underline', fontWeight: 600 }}>
                      Privacy &amp; AI Processing Policy
                    </Link>
                    .
                  </span>
                </label>
                {fieldErrors.acceptedTerms && (
                  <span className="field-error" style={{ color: '#f87171', fontSize: '11px' }}>
                    {fieldErrors.acceptedTerms}
                  </span>
                )}

                <TurnstileWidget
                  onTokenChange={setTurnstileToken}
                  resetKey={turnstileResetKey}
                />

                <button
                  className="button button-dark button-full"
                  type="submit"
                  disabled={isSubmitting || (turnstileEnabled && !turnstileToken)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '12px' }}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" /> Creating account...
                    </>
                  ) : (
                    <>
                      Continue to Verification <ChevronRight size={15} />
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            /* OTP Verification Screen */
            <div className="otp-verification-panel" style={{ padding: '10px 0' }}>
              <div className="eyebrow" style={{ color: 'var(--accent-gold)' }}>SECURITY VERIFICATION</div>
              <h1>
                Verify your<br />
                <em>email address.</em>
              </h1>
              <p style={{ margin: '8px 0 20px', fontSize: '13px', color: 'var(--text-muted)' }}>
                We've sent a 6-digit confirmation code to <strong style={{ color: 'var(--text-primary)' }}>{email}</strong>. Enter it below to activate your workspace.
              </p>

              {localOtpHint && (
                <div
                  style={{
                    marginBottom: '16px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: '1px solid rgba(212, 175, 55, 0.35)',
                    background: 'rgba(212, 175, 55, 0.08)',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                    textAlign: 'center',
                  }}
                >
                  Local server verification code: <strong style={{ letterSpacing: '0.15em', color: 'var(--accent-gold)' }}>{localOtpHint}</strong>
                </div>
              )}

              <div
                className="otp-boxes"
                onPaste={handlePaste}
                style={{ display: 'flex', gap: '10px', justifyContent: 'center', margin: '24px 0' }}
              >
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpInputsRef.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    style={{
                      width: '46px',
                      height: '56px',
                      textAlign: 'center',
                      fontSize: '22px',
                      fontWeight: 600,
                      borderRadius: '8px',
                      border: otpError ? '2px solid #f87171' : '1px solid var(--border-strong)',
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                    }}
                  />
                ))}
              </div>

              {otpError && (
                <div style={{ color: '#f87171', fontSize: '13px', textAlign: 'center', marginBottom: '14px' }}>
                  {otpError}
                </div>
              )}

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  marginBottom: '16px',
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
                type="button"
                className="button button-dark button-full"
                disabled={isVerifyingOtp || otpDigits.some((d) => !d)}
                onClick={() => executeVerifyOtp(otpDigits.join(''))}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                {isVerifyingOtp ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Verifying OTP...
                  </>
                ) : (
                  <>
                    Confirm & Launch Studio <ArrowUpRight size={15} />
                  </>
                )}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '20px', fontSize: '13px' }}>
                <button
                  type="button"
                  onClick={() => setStep('details')}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <ArrowLeft size={13} /> Change email
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={!canResend}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: canResend ? 'var(--accent-gold-hover)' : 'var(--text-muted)',
                    cursor: canResend ? 'pointer' : 'default',
                    fontWeight: canResend ? 600 : 400,
                    textDecoration: canResend ? 'underline' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <RefreshCw size={12} className={canResend ? '' : 'opacity-50'} />
                  {canResend ? 'Resend code' : `Resend in ${countdown}s`}
                </button>
              </div>
            </div>
          )}

          <div className="auth-switch" style={{ marginTop: '24px' }}>
            Already have an account? <Link to="/login" style={{ fontWeight: 600, textDecoration: 'underline' }}>Sign in</Link>
          </div>

          <div className="auth-disclaimer" style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Shield size={13} /> 256-bit TLS encrypted session. Commercial rights guaranteed.
          </div>
        </div>
      </div>
    </div>
  );
}
