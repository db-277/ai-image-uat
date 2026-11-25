import axios from 'axios';
import type { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { ApiError, ApiErrorCode, ApiResponse, AuthResponse } from './types.ts';

const BASE_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || 'http://localhost:9096/api';

// Token management (in-memory access token + sessionStorage refresh token per SDD v3.1 D-17)
let memoryAccessToken: string | null = null;

export const tokenStorage = {
  getAccessToken: (): string | null => {
    if (memoryAccessToken) return memoryAccessToken;
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage.getItem('atelier_access_token');
    }
    return null;
  },
  setAccessToken: (token: string | null) => {
    memoryAccessToken = token;
    if (typeof sessionStorage !== 'undefined') {
      if (token) {
        sessionStorage.setItem('atelier_access_token', token);
      } else {
        sessionStorage.removeItem('atelier_access_token');
      }
    }
  },
  getRefreshToken: (): string | null => {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage.getItem('atelier_refresh_token');
    }
    return null;
  },
  setRefreshToken: (token: string | null) => {
    if (typeof sessionStorage !== 'undefined') {
      if (token) {
        sessionStorage.setItem('atelier_refresh_token', token);
      } else {
        sessionStorage.removeItem('atelier_refresh_token');
      }
    }
  },
  clearTokens: () => {
    memoryAccessToken = null;
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('atelier_access_token');
      sessionStorage.removeItem('atelier_refresh_token');
    }
  },
};

// Simple UUID generator fallback
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 200000, // 200s timeout per SDD v3.1 D-13 for synchronous AI generation
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Injects Bearer token and Idempotency-Key
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = tokenStorage.getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Attach Idempotency-Key on critical financial & generation operations (B-02 / G-04)
    const isIdempotentEndpoint =
      config.method?.toLowerCase() === 'post' &&
      (config.url?.includes('/generate') || config.url?.includes('/plan-purchases/order'));

    if (isIdempotentEndpoint && !config.headers['Idempotency-Key']) {
      config.headers['Idempotency-Key'] = generateUUID();
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Concurrency queue for 401 token refresh (AT-02)
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

// Response Interceptor: Envelope unwrapping and 401 Refresh Handshake
apiClient.interceptors.response.use(
  (response) => {
    // If backend wrapped in { success, data }, unwrap data directly
    const body = response.data as ApiResponse<unknown>;
    if (body && typeof body === 'object' && 'success' in body) {
      if (!body.success) {
        const errorPayload: ApiError = {
          status: response.status,
          message: body.message || 'Operation failed',
          errorCode: (body.errorCode as ApiErrorCode) || undefined,
          timestamp: body.timestamp,
        };
        return Promise.reject(errorPayload);
      }
      return body.data;
    }
    return response.data;
  },
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // 401 Unauthorized Handling (AT-02)
    if (error.response?.status === 401 && !originalRequest._retry) {
      const refreshToken = tokenStorage.getRefreshToken();

      // If no refresh token or already attempting refresh on the refresh endpoint itself
      if (!refreshToken || originalRequest.url?.includes('/auth/refresh')) {
        tokenStorage.clearTokens();
        window.dispatchEvent(new CustomEvent('atelier:unauthorized'));
        return Promise.reject(normalizeError(error));
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshResponse = await axios.post<ApiResponse<AuthResponse>>(
          `${BASE_URL}/auth/refresh`,
          { refreshToken }
        );

        const newAuth = refreshResponse.data.data;
        tokenStorage.setAccessToken(newAuth.accessToken);
        if (newAuth.refreshToken) {
          tokenStorage.setRefreshToken(newAuth.refreshToken);
        }

        processQueue(null, newAuth.accessToken);
        originalRequest.headers.Authorization = `Bearer ${newAuth.accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        tokenStorage.clearTokens();
        window.dispatchEvent(new CustomEvent('atelier:unauthorized'));
        return Promise.reject(normalizeError(error));
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(normalizeError(error));
  }
);

// Map raw Axios errors into typed ApiError
function normalizeError(error: AxiosError<ApiResponse<unknown>>): ApiError {
  const status = error.response?.status || 500;
  const backendData = error.response?.data;

  let message = 'An unexpected network error occurred.';
  let errorCode: ApiErrorCode | undefined = undefined;

  if (backendData && typeof backendData === 'object') {
    if (backendData.message) message = backendData.message;
    if (backendData.errorCode) errorCode = backendData.errorCode as ApiErrorCode;
  } else if (error.message) {
    message = error.message;
  }

  // Fallback machine-readable error codes based on status (G-10)
  if (!errorCode) {
    if (status === 400) errorCode = 'VALIDATION_ERROR';
    else if (status === 401) errorCode = 'UNAUTHENTICATED';
    else if (status === 402) errorCode = 'INSUFFICIENT_CREDITS';
    else if (status === 403) errorCode = 'FORBIDDEN';
    else if (status === 404) errorCode = 'RESOURCE_NOT_FOUND';
    else if (status === 409) errorCode = 'DUPLICATE_RESOURCE';
    else if (status === 413) errorCode = 'FILE_TOO_LARGE';
    else if (status === 502) errorCode = 'AI_SERVICE_ERROR';
    else errorCode = 'INTERNAL_ERROR';
  }

  return {
    status,
    message,
    errorCode,
    timestamp: backendData?.timestamp,
  };
}
