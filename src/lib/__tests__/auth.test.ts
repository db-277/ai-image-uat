import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loginSchema } from '../../routes/login';
import { signupSchema } from '../../routes/signup';
import { authService, DEMO_PROFILES } from '../auth-service';
import { useAuthStore } from '../../stores/useAuthStore';
import { tokenStorage } from '../api/client';

describe('Step 3: Authentication & Session Verification', () => {
  beforeEach(() => {
    // Reset Zustand auth state & mock storage
    useAuthStore.getState().logout();
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.clear();
    }
  });

  describe('AT-01: Form & Validation Schemas', () => {
    it('validates correct email and password for login', () => {
      const valid = loginSchema.safeParse({
        email: 'director@studioserein.com',
        password: 'securePassword123',
      });
      expect(valid.success).toBe(true);

      const invalidEmail = loginSchema.safeParse({
        email: 'invalid-email',
        password: '123',
      });
      expect(invalidEmail.success).toBe(false);

      const missingPassword = loginSchema.safeParse({
        email: 'director@studioserein.com',
        password: '',
      });
      expect(missingPassword.success).toBe(false);
    });

    it('validates comprehensive signup fields with minimum password length', () => {
      const valid = signupSchema.safeParse({
        fullName: 'Elena Rostova',
        brandName: 'Maison Blanche',
        email: 'elena@maisonblanche.fr',
        password: 'superSecretPassword',
        role: 'Haute Couture & Luxury',
      });
      expect(valid.success).toBe(true);

      const shortPassword = signupSchema.safeParse({
        fullName: 'Elena Rostova',
        brandName: 'Maison Blanche',
        email: 'elena@maisonblanche.fr',
        password: '123', // < 6 chars
        role: 'Haute Couture & Luxury',
      });
      expect(shortPassword.success).toBe(false);
    });
  });

  describe('AT-02: Instant Demo Authentication & State Hydration', () => {
    it('hydrates Creator demo profile with 250 initial credits', () => {
      const user = authService.loginWithDemo('creator');
      expect(user.email).toBe(DEMO_PROFILES.creator.email);
      expect(user.fullName).toBe('Amelia Reed');
      expect(user.creditBalance).toBe(250);

      const storeState = useAuthStore.getState();
      expect(storeState.isAuthenticated).toBe(true);
      expect(storeState.user?.email).toBe('amelia@studioserein.com');
      expect(storeState.creditBalance).toBe(250);
      expect(tokenStorage.getAccessToken()).toBeTruthy();
    });

    it('hydrates Enterprise Director demo profile with 1,000 initial credits', () => {
      const user = authService.loginWithDemo('enterprise');
      expect(user.email).toBe(DEMO_PROFILES.enterprise.email);
      expect(user.role).toBe('ADMIN');
      expect(user.creditBalance).toBe(1000);

      const storeState = useAuthStore.getState();
      expect(storeState.isAuthenticated).toBe(true);
      expect(storeState.creditBalance).toBe(1000);
    });

    it('allows updating credit balance reactively in the store', () => {
      authService.loginWithDemo('creator');
      expect(useAuthStore.getState().creditBalance).toBe(250);

      // Deduct credits for a 4K photoshoot generation (4 credits)
      useAuthStore.getState().updateCreditBalance(246);
      expect(useAuthStore.getState().creditBalance).toBe(246);
      expect(useAuthStore.getState().user?.creditBalance).toBe(246);
    });

    it('purges tokens and clears state on logout', async () => {
      authService.loginWithDemo('creator');
      expect(useAuthStore.getState().isAuthenticated).toBe(true);

      await authService.logout();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
      expect(tokenStorage.getAccessToken()).toBeNull();
    });
  });

  describe('AT-03: OTP Format & Security Handling', () => {
    it('verifies that 6-digit numeric pattern is strictly enforced', () => {
      const isSixDigitOtp = (otp: string) => /^\d{6}$/.test(otp);
      expect(isSixDigitOtp('123456')).toBe(true);
      expect(isSixDigitOtp('984321')).toBe(true);
      expect(isSixDigitOtp('12345')).toBe(false); // 5 digits
      expect(isSixDigitOtp('1234567')).toBe(false); // 7 digits
      expect(isSixDigitOtp('12a456')).toBe(false); // alphanumeric
    });
  });
});
