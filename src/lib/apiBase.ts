const RAW_API_BASE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_API_BASE_URL) ||
  '';

const NORMALIZED_API_BASE = RAW_API_BASE.trim().replace(/\/+$/, '');

/**
 * Resolves relative `/api/...` paths against `VITE_API_BASE_URL` when bundled
 * inside a native Capacitor Android/iOS WebView, or uses same-origin on web.
 */
export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (!NORMALIZED_API_BASE) return cleanPath;
  return `${NORMALIZED_API_BASE}${cleanPath}`;
}

/**
 * Resolves the WebSocket URL for both web and Capacitor native apps.
 */
export function wsUrl(path = '/ws'): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (NORMALIZED_API_BASE) {
    try {
      const parsed = new URL(NORMALIZED_API_BASE);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${parsed.host}${cleanPath}`;
    } catch {
      // Fall back to window location
    }
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${cleanPath}`;
}

export function isNativeMobileShell(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  return proto === 'capacitor:' || proto === 'ionic:';
}
