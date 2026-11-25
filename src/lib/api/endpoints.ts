import { apiClient } from './client';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  VerifyOtpRequest,
  User,
  ApparelCategory,
  PoseResponse,
  Framing,
  StyleResponse,
  BackgroundResponse,
  PricingConfigResponse,
  ModelResponse,
  GenerateModelRequest,
  GenerateRequest,
  GenerationResponse,
  PageResponse,
  CreditResponse,
  CreditTransaction,
  PlanResponse,
  OrderResponse,
  VerifyPaymentRequest,
} from './types';

// ==========================================
// 1. Authentication Endpoints
// ==========================================
export const authApi = {
  login: async (payload: LoginRequest): Promise<AuthResponse> => {
    return apiClient.post('/auth/login', payload);
  },
  register: async (payload: RegisterRequest): Promise<AuthResponse> => {
    return apiClient.post('/auth/register', payload);
  },
  verifySignupOtp: async (payload: VerifyOtpRequest): Promise<AuthResponse> => {
    return apiClient.post('/auth/verify-signup-otp', payload);
  },
  resendSignupOtp: async (email: string): Promise<{ success: boolean; message: string }> => {
    return apiClient.post('/auth/resend-signup-otp', { email });
  },
  logout: async (): Promise<{ success: boolean }> => {
    return apiClient.post('/auth/logout');
  },
  getSocialLoginUrl: async (provider: 'google' = 'google'): Promise<{ url: string }> => {
    return apiClient.get(`/auth/social-login-url?provider=${provider}`);
  },
  forgotPassword: async (email: string): Promise<{ message: string }> => {
    return apiClient.post('/auth/forgot-password', { email });
  },
  resetPassword: async (token: string, newPassword: string): Promise<{ message: string }> => {
    return apiClient.post('/auth/reset-password', { token, newPassword });
  },
};

// ==========================================
// 2. User & Profile Endpoints
// ==========================================
export const userApi = {
  getMe: async (): Promise<User> => {
    return apiClient.get('/users/me');
  },
  updateMe: async (payload: Partial<User>): Promise<User> => {
    return apiClient.put('/users/me', payload);
  },
};

// ==========================================
// 3. Catalog & Pricing Endpoints
// ==========================================
export const catalogApi = {
  getApparelCategories: async (): Promise<ApparelCategory[]> => {
    return apiClient.get('/catalog/apparel-categories');
  },
  getPricingConfig: async (): Promise<PricingConfigResponse> => {
    return apiClient.get('/pricing/config');
  },
  getPoses: async (framing?: Framing): Promise<PoseResponse[]> => {
    const params = framing ? { framing } : {};
    return apiClient.get('/poses', { params });
  },
  getStyles: async (): Promise<StyleResponse[]> => {
    return apiClient.get('/styles');
  },
  getBackgrounds: async (): Promise<BackgroundResponse[]> => {
    return apiClient.get('/backgrounds');
  },
  generateBackground: async (prompt: string): Promise<BackgroundResponse> => {
    return apiClient.post('/backgrounds/generate', { prompt });
  },
};

// ==========================================
// 4. Casting & Models Endpoints
// ==========================================
export const modelApi = {
  getModels: async (gender?: 'FEMALE' | 'MALE'): Promise<ModelResponse[]> => {
    const params = gender ? { gender } : {};
    return apiClient.get('/models', { params });
  },
  uploadModel: async (formData: FormData): Promise<ModelResponse> => {
    return apiClient.post('/models', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  generateModel: async (payload: GenerateModelRequest): Promise<ModelResponse> => {
    return apiClient.post('/models/generate', payload);
  },
  deleteModel: async (id: string): Promise<{ success: boolean }> => {
    return apiClient.delete(`/models/${id}`);
  },
};

// ==========================================
// 5. Photoshoot Generation & History
// ==========================================
export const generationApi = {
  generate: async (payload: GenerateRequest): Promise<GenerationResponse> => {
    return apiClient.post('/generate', payload);
  },
  getGeneration: async (id: string): Promise<GenerationResponse> => {
    return apiClient.get(`/generate/${id}`);
  },
  toggleFavorite: async (id: string): Promise<{ favorite: boolean }> => {
    return apiClient.post(`/generate/${id}/favorite`);
  },
  getHistory: async (page = 0, size = 20, status?: string): Promise<PageResponse<GenerationResponse>> => {
    const params: Record<string, unknown> = { page, size };
    if (status && status !== 'ALL') params.status = status;
    return apiClient.get('/history', { params });
  },
  downloadImageBlob: async (id: string): Promise<Blob> => {
    const response = await apiClient.get(`/history/download/${id}`, {
      responseType: 'blob',
    });
    return response as unknown as Blob;
  },
};

// ==========================================
// 6. Credits & Razorpay Billing Endpoints
// ==========================================
export const billingApi = {
  getCredits: async (): Promise<CreditResponse> => {
    return apiClient.get('/credits');
  },
  getTransactions: async (page = 0, size = 20): Promise<PageResponse<CreditTransaction>> => {
    return apiClient.get('/credits/transactions', { params: { page, size } });
  },
  getPlans: async (): Promise<PlanResponse[]> => {
    return apiClient.get('/plans');
  },
  createOrder: async (planId: string): Promise<OrderResponse> => {
    return apiClient.post('/plan-purchases/order', { planId });
  },
  verifyPayment: async (payload: VerifyPaymentRequest): Promise<{ success: boolean; creditBalance: number }> => {
    return apiClient.post('/plan-purchases/verify', payload);
  },
};
