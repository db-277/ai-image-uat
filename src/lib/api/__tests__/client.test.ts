import { describe, it, expect, beforeEach } from 'vitest';
import { tokenStorage, apiClient } from '../client';

interface InterceptorManager {
  handlers: Array<{
    fulfilled: (value: unknown) => unknown;
    rejected: (error: unknown) => unknown;
  }>;
}

describe('API Client & Token Management', () => {
  beforeEach(() => {
    const mockStorage: Record<string, string> = {};
    (globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, value: string) => { mockStorage[key] = value; },
      removeItem: (key: string) => { delete mockStorage[key]; },
      clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); },
      length: 0,
      key: () => null,
    };
    tokenStorage.clearTokens();
  });

  it('handles access and refresh tokens properly in storage', () => {
    tokenStorage.setAccessToken('test-access-token-123');
    tokenStorage.setRefreshToken('test-refresh-token-456');

    expect(tokenStorage.getAccessToken()).toBe('test-access-token-123');
    expect(tokenStorage.getRefreshToken()).toBe('test-refresh-token-456');

    tokenStorage.clearTokens();
    expect(tokenStorage.getAccessToken()).toBeNull();
    expect(tokenStorage.getRefreshToken()).toBeNull();
  });

  it('attaches Bearer token in request interceptor when authenticated', async () => {
    tokenStorage.setAccessToken('bearer-jwt-token-xyz');

    const interceptor = (apiClient.interceptors.request as unknown as InterceptorManager).handlers[0].fulfilled;
    const config = await interceptor({
      headers: {},
      method: 'get',
      url: '/users/me',
    }) as { headers: Record<string, string> };

    expect(config.headers.Authorization).toBe('Bearer bearer-jwt-token-xyz');
  });

  it('injects Idempotency-Key on /generate and /plan-purchases/order POST requests', async () => {
    const interceptor = (apiClient.interceptors.request as unknown as InterceptorManager).handlers[0].fulfilled;

    const genConfig = await interceptor({
      headers: {},
      method: 'post',
      url: '/generate',
    }) as { headers: Record<string, string> };
    expect(genConfig.headers['Idempotency-Key']).toBeDefined();
    expect(genConfig.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/i);

    const orderConfig = await interceptor({
      headers: {},
      method: 'post',
      url: '/plan-purchases/order',
    }) as { headers: Record<string, string> };
    expect(orderConfig.headers['Idempotency-Key']).toBeDefined();

    const getConfig = await interceptor({
      headers: {},
      method: 'get',
      url: '/poses',
    }) as { headers: Record<string, string> };
    expect(getConfig.headers['Idempotency-Key']).toBeUndefined();
  });

  it('unwraps standard ApiResponse envelope in response interceptor', async () => {
    const interceptor = (apiClient.interceptors.response as unknown as InterceptorManager).handlers[0].fulfilled;

    const mockResponse = {
      status: 200,
      data: {
        success: true,
        message: 'Success',
        data: [{ id: 'm1', name: 'Elena' }],
        timestamp: '2026-11-25T12:00:00Z',
      },
    };

    const unwrapped = interceptor(mockResponse);
    expect(unwrapped).toEqual([{ id: 'm1', name: 'Elena' }]);
  });

  it('normalizes machine-readable error codes on failure', async () => {
    const interceptor = (apiClient.interceptors.response as unknown as InterceptorManager).handlers[0].rejected;

    const error402 = {
      response: {
        status: 402,
        data: {
          success: false,
          message: 'Insufficient credits',
          errorCode: 'INSUFFICIENT_CREDITS',
        },
      },
      config: { headers: {} },
    };

    await expect(interceptor(error402)).rejects.toMatchObject({
      status: 402,
      errorCode: 'INSUFFICIENT_CREDITS',
    });
  });
});
