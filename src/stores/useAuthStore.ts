import { create } from 'zustand';
import { User, AuthResponse } from '../lib/api/types';
import { tokenStorage, apiClient } from '../lib/api/client';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  creditBalance: number;
  setAuth: (auth: AuthResponse) => void;
  updateUser: (user: Partial<User>) => void;
  updateCreditBalance: (credits: number) => void;
  logout: () => void;
  initAuth: () => Promise<void>;
}

export function getStoredCredits(userId?: string): number {
  if (!userId || typeof localStorage === 'undefined') return 0;
  const raw = localStorage.getItem(`atelier-credits-v1:${userId}`);
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function setStoredCredits(userId: string | undefined, credits: number): void {
  if (!userId || typeof localStorage === 'undefined') return;
  localStorage.setItem(`atelier-credits-v1:${userId}`, String(Math.max(0, Math.floor(credits))));
}

const AUTH_USER_KEY = 'atelier-auth-user-v1';

function setStoredAuthUser(user: User | null): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    if (user) {
      sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(AUTH_USER_KEY);
    }
  } catch {
    // Non-fatal
  }
}

export function restoreStoredAuthUser(): User | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    return parsed?.id && parsed?.email ? parsed : null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isInitialized: false,
  creditBalance: 0,

  setAuth: (auth: AuthResponse) => {
    tokenStorage.setAccessToken(auth.accessToken);
    tokenStorage.setRefreshToken(auth.refreshToken);
    const balance = auth.user.creditBalance ?? getStoredCredits(auth.user.id);
    setStoredCredits(auth.user.id, balance);
    const nextUser = { ...auth.user, creditBalance: balance };
    setStoredAuthUser(nextUser);
    set({
      user: nextUser,
      isAuthenticated: true,
      creditBalance: balance,
    });
  },

  updateUser: (updatedFields: Partial<User>) => {
    const current = get().user;
    if (current) {
      const nextUser = { ...current, ...updatedFields };
      setStoredAuthUser(nextUser);
      set({ user: nextUser });
    }
  },

  updateCreditBalance: (credits: number) => {
    const safeCredits = Math.max(0, Math.floor(credits));
    set({ creditBalance: safeCredits });
    const current = get().user;
    if (current) {
      setStoredCredits(current.id, safeCredits);
      const nextUser = { ...current, creditBalance: safeCredits };
      setStoredAuthUser(nextUser);
      set({ user: nextUser });
    }
  },

  logout: () => {
    tokenStorage.clearTokens();
    setStoredAuthUser(null);
    set({
      user: null,
      isAuthenticated: false,
      creditBalance: 0,
    });
  },

  initAuth: async () => {
    const accessToken = tokenStorage.getAccessToken();
    const refreshToken = tokenStorage.getRefreshToken();

    if (!accessToken && !refreshToken) {
      set({ isInitialized: true, isAuthenticated: false });
      return;
    }

    try {
      // Validate session against backend /users/me
      const user = await apiClient.get<User>('/users/me') as unknown as User;
      set({
        user,
        isAuthenticated: true,
        creditBalance: user.creditBalance ?? 0,
        isInitialized: true,
      });
    } catch {
      // If token expired or invalid, check if we can refresh
      if (refreshToken) {
        try {
          const res = await apiClient.post<AuthResponse>('/auth/refresh', { refreshToken }) as unknown as AuthResponse;
          get().setAuth(res);
          set({ isInitialized: true });
          return;
        } catch {
          tokenStorage.clearTokens();
        }
      }
      set({ isInitialized: true, isAuthenticated: false, user: null });
    }
  },
}));

// Listen to global unauthorized broadcast
if (typeof window !== 'undefined') {
  window.addEventListener('atelier:unauthorized', () => {
    useAuthStore.getState().logout();
  });
}
