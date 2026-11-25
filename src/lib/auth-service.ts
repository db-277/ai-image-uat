import { authApi } from './api/endpoints';
import { AuthResponse, User } from './api/types';
import { useAuthStore } from '../stores/useAuthStore';
import { tokenStorage } from './api/client';
import { supabase, isSupabaseConfigured } from './supabase';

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

export const authService = {
  /**
   * Log in via Spring Boot backend with Supabase/Demo fallback
   */
  async login(email: string, password?: string): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      // 1. Try Spring Boot backend
      const res = await authApi.login({ email, password });
      useAuthStore.getState().setAuth(res);
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('atelier-demo-session', 'active');
      }
      return { success: true, user: res.user };
    } catch (err: any) {
      // 2. If Supabase is configured, try Supabase auth
      if (isSupabaseConfigured && supabase && password) {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({ email, password });
          if (!error && data.user) {
            const user: User = {
              id: data.user.id,
              email: data.user.email ?? email,
              fullName: data.user.user_metadata?.full_name ?? email.split('@')[0],
              brandName: data.user.user_metadata?.brand_name,
              role: 'USER',
              creditBalance: 150,
              emailVerified: Boolean(data.user.email_confirmed_at),
              createdAt: data.user.created_at,
            };
            const mockAuth: AuthResponse = {
              accessToken: data.session?.access_token ?? 'sb_token_' + Date.now(),
              refreshToken: data.session?.refresh_token ?? 'sb_refresh_' + Date.now(),
              tokenType: 'Bearer',
              expiresIn: 3600,
              user,
            };
            useAuthStore.getState().setAuth(mockAuth);
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.setItem('atelier-demo-session', 'active');
            }
            return { success: true, user };
          }
        } catch {
          // Continue to error return
        }
      }

      return {
        success: false,
        error: err?.response?.data?.message || err?.message || 'Authentication failed. Please verify your credentials.',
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
  }): Promise<{ success: boolean; requiresOtp?: boolean; message?: string; error?: string }> {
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
    } catch (err: any) {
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

      return {
        success: false,
        error: err?.response?.data?.message || err?.message || 'Unable to register account. Please try again.',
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
    } catch (err: any) {
      return {
        success: false,
        error: err?.response?.data?.message || err?.message || 'Invalid or expired OTP code. Please try again.',
      };
    }
  },

  /**
   * Sign out globally
   */
  async logout(): Promise<void> {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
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
  },

  /**
   * Social OAuth login
   */
  async getSocialLoginUrl(provider: 'google' = 'google'): Promise<string> {
    try {
      const res = await authApi.getSocialLoginUrl(provider);
      return res.url;
    } catch {
      // Fallback Google OAuth URL or mock
      return '#social-oauth';
    }
  },
};
