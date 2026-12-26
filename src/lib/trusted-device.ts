const TRUSTED_DEVICE_STORAGE_KEY = 'atelier-trusted-device-token-v1';

export function getStoredTrustedDeviceToken(): string | undefined {
  if (typeof localStorage === 'undefined') return undefined;
  try {
    const v = localStorage.getItem(TRUSTED_DEVICE_STORAGE_KEY)?.trim();
    return v || undefined;
  } catch {
    return undefined;
  }
}

export function setStoredTrustedDeviceToken(token: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(TRUSTED_DEVICE_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors (private mode, quota)
  }
}

export function clearStoredTrustedDeviceToken(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(TRUSTED_DEVICE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function getBrowserDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent || '';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /Mac OS X/.test(ua)
    ? 'macOS'
    : /Windows/.test(ua)
      ? 'Windows'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Device';
  return `${browser} on ${os}`;
}
