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

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isInitialized: false,
  creditBalance: 120, // Default demo/initial buffer

  setAuth: (auth: AuthResponse) => {
    tokenStorage.setAccessToken(auth.accessToken);
    tokenStorage.setRefreshToken(auth.refreshToken);
    set({
      user: auth.user,
      isAuthenticated: true,
      creditBalance: auth.user.creditBalance ?? 120,
    });
  },

  updateUser: (updatedFields: Partial<User>) => {
    const current = get().user;
    if (current) {
      set({ user: { ...current, ...updatedFields } });
    }
  },

  updateCreditBalance: (credits: number) => {
    set({ creditBalance: credits });
    const current = get().user;
    if (current) {
      set({ user: { ...current, creditBalance: credits } });
    }
  },

  logout: () => {
    tokenStorage.clearTokens();
    set({
      user: null,
      isAuthenticated: false,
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
        creditBalance: user.creditBalance ?? 120,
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
