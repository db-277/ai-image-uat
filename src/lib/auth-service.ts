import { authApi } from './api/endpoints';
import { AuthResponse, User } from './api/types';
import { getStoredCredits, useAuthStore } from '../stores/useAuthStore';
import { useAdminTelemetryStore } from '../stores/useAdminTelemetryStore';
import { tokenStorage } from './api/client';
import { adminSupabase, supabase, isSupabaseConfigured } from './supabase';
import {
  checkTrustedDeviceServerFn,
  trustCurrentDeviceServerFn,
} from './server/trusted-devices';
import {
  getBrowserDeviceLabel,
  getStoredTrustedDeviceToken,
  setStoredTrustedDeviceToken,
} from './trusted-device';
import {
  registerServerFn,
  verifyOtpServerFn,
  resendOtpServerFn,
  loginServerFn,
  forgotPasswordServerFn,
  issueLoginSessionIdServerFn,
} from './server/auth';

export interface DemoProfile {
  id: string;
  fullName: string;
  email: string;
  brandName: string;
  role: 'USER' | 'ADMIN';
  credits: number;
}

export const DEMO_PROFILES: Record<'creator' | 'enterprise', DemoProfile> = {
  creator: {
    id: 'demo-creator-01',
    fullName: 'Amelia Reed',
    email: 'amelia@studioserein.com',
    brandName: 'Studio Serein',
    role: 'USER',
    credits: 250,
  },
  enterprise: {
    id: 'demo-enterprise-01',
    fullName: 'Elena Rostova',
    email: 'elena@maisonblanche.fr',
    brandName: 'Maison Blanche Couture',
    role: 'ADMIN',
    credits: 1000,
  },
};

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const record = err as { response?: { data?: { message?: string } }; message?: string };
    if (record.response?.data?.message) return record.response.data.message;
    if (record.message) return record.message;
  }
  return fallback;
}

function syncUserToAdmin(user: User, action: 'user.login' | 'user.signup' = 'user.login'): void {
  const telemetry = useAdminTelemetryStore.getState();
  const nowIso = new Date().toISOString();
  telemetry.upsertUser({
    id: user.id,
    email: user.email,
    fullName: user.fullName || 'Creator',
    brandName: user.brandName || 'ATELIER Studio',
    status: 'active',
    plan: user.role === 'ADMIN' ? 'Enterprise' : 'Studio',
    createdAt: user.createdAt || nowIso,
    lastLoginId: user.loginSessionId,
    lastLoginAt: nowIso,
  });

  if (typeof window !== 'undefined') {
    void issueLoginSessionIdServerFn({
      data: {
        userId: user.id,
        email: user.email,
        fullName: user.fullName || 'Creator',
        brandName: user.brandName || 'ATELIER Studio',
        role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
      },
    })
      .then(({ loginSessionId, issuedAt }) => {
        useAuthStore.getState().updateUser({ loginSessionId });
        useAdminTelemetryStore.getState().upsertUser({
          id: user.id,
          email: user.email,
          fullName: user.fullName || 'Creator',
          brandName: user.brandName || 'ATELIER Studio',
          status: 'active',
          plan: user.role === 'ADMIN' ? 'Enterprise' : 'Studio',
          createdAt: user.createdAt || issuedAt,
          lastLoginId: loginSessionId,
          lastLoginAt: issuedAt,
        });
        useAdminTelemetryStore.getState().recordAuditLog({
          actorId: user.email,
          action,
          entityType: 'login_session',
          entityId: loginSessionId,
          reason: `${action === 'user.signup' ? 'Registered' : 'Signed in'} with backend ID ${loginSessionId}`,
          traceId: `tr_${Date.now().toString(36)}`,
        });
      })
      .catch(() => {
        // Fallback in unit test / offline environments
      });
  }
}

async function hydrateSessionUser(
  client: typeof supabase,
  isAdmin?: boolean
): Promise<User | null> {
  const existing = useAuthStore.getState().user;
  if (existing) return existing;
  if (!isSupabaseConfigured || !client) return null;

  const { data: sessionData } = await client.auth.getSession();
  const sbUser = sessionData.session?.user;
  if (!sbUser) return null;

  const hydrated: User = {
    id: sbUser.id,
    email: sbUser.email ?? '',
    fullName:
      (sbUser.user_metadata?.full_name as string) ||
      (sbUser.user_metadata?.name as string) ||
      (sbUser.email ? sbUser.email.split('@')[0] : 'Creator'),
    brandName: (sbUser.user_metadata?.brand_name as string) || 'ATELIER Studio',
    role: isAdmin ? 'ADMIN' : 'USER',
    creditBalance: getStoredCredits(sbUser.id),
    emailVerified: Boolean(sbUser.email_confirmed_at),
    createdAt: sbUser.created_at,
  };
  useAuthStore.getState().setAuth({
    accessToken: sessionData.session!.access_token,
    refreshToken: sessionData.session!.refresh_token,
    tokenType: 'Bearer',
    expiresIn: sessionData.session!.expires_in ?? 3600,
    user: hydrated,
  });
  return hydrated;
}

const EMAIL_OTP_ENABLED = import.meta.env?.VITE_ENABLE_EMAIL_OTP === 'true';

export const authService = {
  /**
   * Persist the current browser as a 60-day trusted device for the signed-in user.
   */
  async trustCurrentDevice(accessToken?: string): Promise<{ ok: boolean; expiresAt?: string; error?: string }> {
    const token = accessToken || tokenStorage.getAccessToken();
    if (!token) return { ok: false, error: 'Missing session token.' };
    try {
      const res = await trustCurrentDeviceServerFn({
        data: { accessToken: token, deviceLabel: getBrowserDeviceLabel() },
      });
      if (res.ok && res.deviceToken) {
        setStoredTrustedDeviceToken(res.deviceToken);
        return { ok: true, expiresAt: res.expiresAt };
      }
      return { ok: false, error: res.error || 'Could not trust device.' };
    } catch {
      return { ok: false, error: 'Could not trust device.' };
    }
  },

  /**
   * Re-send a 6-digit login verification code via email using Supabase Auth OTP.
   */
  async sendLoginEmailOtp(
    email: string,
    captchaToken?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: 'Supabase Auth is not configured.' };
    }
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: false,
          ...(captchaToken ? { captchaToken } : {}),
        },
      });
      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: extractErrorMessage(err, 'Unable to send verification code to your email.'),
      };
    }
  },

  /**
   * Verify the 6-digit Email OTP code during login, optionally trusting the device for 60 days.
   */
  async verifyLoginEmailOtp(
    email: string,
    code: string,
    trustDevice: boolean
  ): Promise<{ success: boolean; user?: User; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: 'Supabase Auth is not configured.' };
    }
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 6) {
      return { success: false, error: 'Please enter the 6-digit code sent to your email.' };
    }
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: clean,
        type: 'email',
      });
      if (error) {
        return { success: false, error: error.message || 'Invalid or expired code.' };
      }
      const sbUser = data.user || data.session?.user;
      const accessToken = data.session?.access_token;
      if (!sbUser || !accessToken) {
        return { success: false, error: 'Verification failed. Please sign in again.' };
      }

      const user: User = {
        id: sbUser.id,
        email: sbUser.email ?? email,
        fullName:
          sbUser.user_metadata?.full_name ||
          sbUser.user_metadata?.name ||
          email.split('@')[0],
        brandName: sbUser.user_metadata?.brand_name || 'ATELIER Studio',
        role: 'USER',
        creditBalance: getStoredCredits(sbUser.id),
        emailVerified: Boolean(sbUser.email_confirmed_at),
        createdAt: sbUser.created_at,
      };
      const authPayload: AuthResponse = {
        accessToken,
        refreshToken: data.session?.refresh_token ?? '',
        tokenType: 'Bearer',
        expiresIn: data.session?.expires_in ?? 3600,
        user,
      };
      useAuthStore.getState().setAuth(authPayload);
      syncUserToAdmin(user);

      if (trustDevice) {
        await this.trustCurrentDevice(accessToken);
      }

      return { success: true, user };
    } catch (err) {
      return {
        success: false,
        error: extractErrorMessage(err, 'Could not verify email OTP code.'),
      };
    }
  },

  async cancelEmailOtpLogin(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
  },

  /**
   * Log in via Supabase Auth (primary), with Spring Boot / TanStack Start fallback
   */
  async login(
    email: string,
    password?: string,
    captchaToken?: string
  ): Promise<{
    success: boolean;
    user?: User;
    error?: string;
    otpRequired?: boolean;
  }> {
    // 1. Direct Supabase Auth when configured
    if (isSupabaseConfigured && supabase && password) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
          ...(captchaToken ? { options: { captchaToken } } : {}),
        });
        if (error) {
          return { success: false, error: error.message };
        }
        if (data.user && data.session?.access_token) {
          // Only challenge untrusted devices with Email OTP when Custom SMTP / OTP is enabled
          if (EMAIL_OTP_ENABLED) {
            const storedToken = getStoredTrustedDeviceToken();
            let isTrusted = false;
            if (storedToken) {
              const check = await checkTrustedDeviceServerFn({
                data: {
                  accessToken: data.session.access_token,
                  deviceToken: storedToken,
                },
              }).catch(() => ({ trusted: false as const }));
              isTrusted = Boolean(check.trusted);
            }

            if (!isTrusted) {
              await supabase.auth.signOut().catch(() => undefined);
              const otpSend = await this.sendLoginEmailOtp(email);
              if (!otpSend.success) {
                return {
                  success: false,
                  error:
                    otpSend.error ||
                    'Unable to send verification OTP to your email. Please try again.',
                };
              }
              return {
                success: false,
                otpRequired: true,
              };
            }
          }

          const user: User = {
            id: data.user.id,
            email: data.user.email ?? email,
            fullName:
              data.user.user_metadata?.full_name ||
              data.user.user_metadata?.name ||
              email.split('@')[0],
            brandName: data.user.user_metadata?.brand_name || 'ATELIER Studio',
            role: 'USER',
            creditBalance: getStoredCredits(data.user.id),
            emailVerified: Boolean(data.user.email_confirmed_at),
            createdAt: data.user.created_at,
          };
          const authPayload: AuthResponse = {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token ?? 'sb_refresh_' + Date.now(),
            tokenType: 'Bearer',
            expiresIn: data.session.expires_in ?? 3600,
            user,
          };
          useAuthStore.getState().setAuth(authPayload);
          syncUserToAdmin(user);
          return { success: true, user };
        }
      } catch (err) {
        return {
          success: false,
          error: extractErrorMessage(err, 'Unable to sign in with Supabase.'),
        };
      }
    }

    try {
      // 2. Optional external Spring Boot backend
      const res = await authApi.login({ email, password });
      useAuthStore.getState().setAuth(res);
      syncUserToAdmin(res.user);
      return { success: true, user: res.user };
    } catch (err: unknown) {
      // 3. Built-in TanStack Start Server Auth (when no external backend/Supabase is configured)
      const hasHttpResponse = Boolean(err && typeof err === 'object' && (err as { response?: unknown }).response);
      if (!hasHttpResponse && !isSupabaseConfigured && password) {
        try {
          const localRes = await loginServerFn({ data: { email, password } });
          if (localRes.success) {
            useAuthStore.getState().setAuth(localRes.auth);
            syncUserToAdmin(localRes.auth.user);
            return { success: true, user: localRes.auth.user };
          }
          return { success: false, error: localRes.error };
        } catch {
          // Fall through
        }
      }

      return {
        success: false,
        error: extractErrorMessage(err, 'Authentication failed. Please verify your credentials.'),
      };
    }
  },

  /**
   * 1-Click instant demo login for evaluators and preview runs
   */
  loginWithDemo(type: 'creator' | 'enterprise' = 'creator'): User {
    const profile = DEMO_PROFILES[type];
    const user: User = {
      id: profile.id,
      email: profile.email,
      fullName: profile.fullName,
      brandName: profile.brandName,
      role: profile.role,
      creditBalance: profile.credits,
      emailVerified: true,
      createdAt: new Date().toISOString(),
    };

    const mockAuth: AuthResponse = {
      accessToken: `atelier_demo_${type}_${Date.now()}`,
      refreshToken: `atelier_refresh_${type}_${Date.now()}`,
      tokenType: 'Bearer',
      expiresIn: 86400,
      user,
    };

    useAuthStore.getState().setAuth(mockAuth);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('atelier-demo-session', 'active');
      sessionStorage.setItem('atelier-user-role', type);
    }
    return user;
  },

  /**
   * Register with Spring Boot backend (triggers 6-digit OTP email)
   */
  async register(params: {
    email: string;
    password: string;
    fullName: string;
    brandName?: string;
    phone?: string;
    captchaToken?: string;
  }): Promise<{ success: boolean; requiresOtp?: boolean; devOtp?: string; message?: string; error?: string }> {
    try {
      const res = await authApi.register({
        email: params.email,
        password: params.password,
        fullName: params.fullName,
        brandName: params.brandName,
        phone: params.phone,
      });

      return {
        success: true,
        requiresOtp: res.requiresOtp ?? true,
        message: 'A 6-digit verification code has been dispatched to your email.',
      };
    } catch (err: unknown) {
      // If backend is unavailable, check Supabase
      if (isSupabaseConfigured && supabase) {
        try {
          const { error } = await supabase.auth.signUp({
            email: params.email,
            password: params.password,
            options: {
              data: {
                full_name: params.fullName,
                brand_name: params.brandName,
              },
              ...(params.captchaToken ? { captchaToken: params.captchaToken } : {}),
            },
          });
          if (!error) {
            return {
              success: true,
              requiresOtp: true,
              message: 'Confirmation email sent. Please check your inbox.',
            };
          }
        } catch {
          // ignore
        }
      }

      // Built-in TanStack Start Server Auth
      const hasHttpResponse = Boolean(err && typeof err === 'object' && (err as { response?: unknown }).response);
      if (!hasHttpResponse && !isSupabaseConfigured) {
        try {
          const localRes = await registerServerFn({
            data: {
              email: params.email,
              password: params.password,
              fullName: params.fullName,
              brandName: params.brandName,
            },
          });
          if (localRes.success) {
            return {
              success: true,
              requiresOtp: true,
              devOtp: localRes.devOtp,
              message: localRes.message,
            };
          }
          return { success: false, error: localRes.error };
        } catch {
          // Fall through
        }
      }

      return {
        success: false,
        error: extractErrorMessage(err, 'Unable to register account. Please try again.'),
      };
    }
  },

  /**
   * Verify 6-digit signup OTP
   */
  async verifySignupOtp(email: string, otp: string): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const res = await authApi.verifySignupOtp({ email, otp });
      useAuthStore.getState().setAuth(res);
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('atelier-demo-session', 'active');
      }
      return { success: true, user: res.user };
    } catch (err: unknown) {
      const hasHttpResponse = Boolean(err && typeof err === 'object' && (err as { response?: unknown }).response);
      if (!hasHttpResponse && !isSupabaseConfigured) {
        try {
          const localRes = await verifyOtpServerFn({ data: { email, otp } });
          if (localRes.success) {
            useAuthStore.getState().setAuth(localRes.auth);
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.setItem('atelier-demo-session', 'active');
            }
            return { success: true, user: localRes.auth.user };
          }
          return { success: false, error: localRes.error };
        } catch {
          // Fall through
        }
      }

      return {
        success: false,
        error: extractErrorMessage(err, 'Invalid or expired OTP code. Please try again.'),
      };
    }
  },

  async resendSignupOtp(email: string): Promise<{ success: boolean; devOtp?: string; error?: string }> {
    try {
      await authApi.resendSignupOtp(email);
      return { success: true };
    } catch (err: unknown) {
      const hasHttpResponse = Boolean(err && typeof err === 'object' && (err as { response?: unknown }).response);
      if (!hasHttpResponse && !isSupabaseConfigured) {
        try {
          const localRes = await resendOtpServerFn({ data: { email } });
          if (localRes.success) {
            return { success: true, devOtp: localRes.devOtp };
          }
          return { success: false, error: localRes.error };
        } catch {
          // Fall through
        }
      }
      return { success: false, error: extractErrorMessage(err, 'Unable to resend verification code.') };
    }
  },

  async forgotPassword(
    email: string,
    captchaToken?: string
  ): Promise<{ success: boolean; message?: string; error?: string }> {
    if (isSupabaseConfigured && supabase) {
      try {
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined;
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo,
          ...(captchaToken ? { captchaToken } : {}),
        });
        if (error) {
          return { success: false, error: error.message };
        }
        return {
          success: true,
          message: 'Password reset link sent to your email via Supabase.',
        };
      } catch (err) {
        return {
          success: false,
          error: extractErrorMessage(err, 'Unable to reach password recovery service.'),
        };
      }
    }

    try {
      await authApi.forgotPassword(email);
      return { success: true, message: 'Password reset instructions sent to your email.' };
    } catch (err: unknown) {
      const hasHttpResponse = Boolean(err && typeof err === 'object' && (err as { response?: unknown }).response);
      if (!hasHttpResponse && !isSupabaseConfigured) {
        try {
          const localRes = await forgotPasswordServerFn({ data: { email } });
          return { success: localRes.success, message: localRes.message };
        } catch {
          // Fall through
        }
      }
      return { success: false, error: extractErrorMessage(err, 'Unable to reach password recovery service.') };
    }
  },

  /**
   * Update the signed-in user's profile details (fullName, brandName)
   */
  async updateProfile(input: {
    fullName: string;
    brandName: string;
    isAdmin?: boolean;
  }): Promise<{ success: boolean; user?: User; error?: string }> {
    const fullName = input.fullName.trim();
    const brandName = input.brandName.trim() || 'ATELIER Studio';
    if (!fullName) {
      return { success: false, error: 'Full name is required.' };
    }

    const client = input.isAdmin ? adminSupabase : supabase;
    const currentUser = await hydrateSessionUser(client, input.isAdmin);
    if (!currentUser) {
      return { success: false, error: 'No active user session. Please sign in again.' };
    }

    if (isSupabaseConfigured && client) {
      try {
        const { data, error } = await client.auth.updateUser({
          data: {
            full_name: fullName,
            brand_name: brandName,
          },
        });
        if (error) {
          return { success: false, error: error.message };
        }
        const updatedUser: User = {
          ...currentUser,
          fullName: (data.user?.user_metadata?.full_name as string) || fullName,
          brandName: (data.user?.user_metadata?.brand_name as string) || brandName,
        };
        useAuthStore.getState().updateUser({ fullName: updatedUser.fullName, brandName: updatedUser.brandName });
        useAdminTelemetryStore.getState().upsertUser({
          id: updatedUser.id,
          email: updatedUser.email,
          fullName: updatedUser.fullName,
          brandName: updatedUser.brandName || brandName,
          status: 'active',
          plan: updatedUser.role === 'ADMIN' ? 'Enterprise' : 'Studio',
          createdAt: updatedUser.createdAt || new Date().toISOString(),
        });
        useAdminTelemetryStore.getState().recordAuditLog({
          actorId: updatedUser.email,
          action: 'profile.updated',
          entityType: 'user_profile',
          entityId: updatedUser.id,
          reason: `Updated profile details (${updatedUser.fullName} / ${updatedUser.brandName})`,
          traceId: `tr_${Date.now().toString(36)}`,
        });
        return { success: true, user: updatedUser };
      } catch (err) {
        return { success: false, error: extractErrorMessage(err, 'Unable to update profile.') };
      }
    }

    useAuthStore.getState().updateUser({ fullName, brandName });
    useAdminTelemetryStore.getState().recordAuditLog({
      actorId: currentUser.email,
      action: 'profile.updated',
      entityType: 'user_profile',
      entityId: currentUser.id,
      reason: `Updated profile details (${fullName} / ${brandName})`,
      traceId: `tr_${Date.now().toString(36)}`,
    });
    return { success: true, user: { ...currentUser, fullName, brandName } };
  },

  /**
   * Change password for the currently signed-in user (User or Admin)
   */
  async changePassword(input: {
    currentPassword?: string;
    newPassword: string;
    isAdmin?: boolean;
  }): Promise<{ success: boolean; error?: string }> {
    const newPassword = input.newPassword;
    if (!newPassword || newPassword.length < 8) {
      return { success: false, error: 'New password must be at least 8 characters long.' };
    }

    const client = input.isAdmin ? adminSupabase : supabase;
    const currentUser = await hydrateSessionUser(client, input.isAdmin);
    if (!currentUser?.email) {
      return { success: false, error: 'No active user session. Please sign in again.' };
    }

    if (isSupabaseConfigured && client) {
      try {
        if (input.currentPassword && input.currentPassword.length > 0) {
          const { error: verifyErr } = await client.auth.signInWithPassword({
            email: currentUser.email,
            password: input.currentPassword,
          });
          if (verifyErr) {
            return { success: false, error: 'Current password is incorrect.' };
          }
        }

        const { error } = await client.auth.updateUser({ password: newPassword });
        if (error) {
          return { success: false, error: error.message };
        }

        useAdminTelemetryStore.getState().recordAuditLog({
          actorId: currentUser.email,
          action: currentUser.role === 'ADMIN' ? 'admin.password.changed' : 'user.password.changed',
          entityType: 'user_security',
          entityId: currentUser.id,
          reason: `Password updated for ${currentUser.email}`,
          traceId: `tr_${Date.now().toString(36)}`,
        });
        return { success: true };
      } catch (err) {
        return { success: false, error: extractErrorMessage(err, 'Unable to change password.') };
      }
    }

    return { success: false, error: 'Supabase Auth is not configured.' };
  },

  /**
   * Sign out globally
   */
  async logout(): Promise<void> {
    const currentUser = useAuthStore.getState().user;
    if (currentUser?.email) {
      useAdminTelemetryStore.getState().recordAuditLog({
        actorId: currentUser.email,
        action: 'user.logout',
        entityType: 'user_session',
        entityId: currentUser.id,
        reason: `User signed out (${currentUser.email})`,
        traceId: `tr_${Date.now().toString(36)}`,
      });
    }
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore
      }
    } else {
      try {
        await authApi.logout();
      } catch {
        // ignore
      }
    }
    tokenStorage.clearTokens();
    useAuthStore.getState().logout();
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('atelier-demo-session');
      sessionStorage.removeItem('atelier-user-role');
    }
    // D-06: Clear persisted workspace/credit caches on logout
    if (typeof localStorage !== 'undefined') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (
          key &&
          (key.startsWith('atelier-') ||
            key.startsWith('atelier_') ||
            key.startsWith('sb-'))
        ) {
          keysToRemove.push(key);
        }
      }
      for (const k of keysToRemove) localStorage.removeItem(k);
    }
    if (typeof indexedDB !== 'undefined') {
      try {
        indexedDB.deleteDatabase('atelier-storage');
        indexedDB.deleteDatabase('keyval-store');
      } catch {
        // ignore if restricted by browser privacy mode
      }
    }
  },

  /**
   * Social OAuth login (Supabase OAuth primary, Spring Boot fallback)
   */
  async getSocialLoginUrl(
    provider: 'google' = 'google',
    redirectPath = '/app'
  ): Promise<string | null> {
    if (isSupabaseConfigured && supabase) {
      try {
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}${redirectPath}` : undefined;
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo,
            skipBrowserRedirect: true,
          },
        });
        if (!error && data?.url) {
          return data.url;
        }
      } catch {
        // Fall through
      }
    }

    try {
      const res = await authApi.getSocialLoginUrl(provider);
      return res.url || null;
    } catch {
      return null;
    }
  },
};
