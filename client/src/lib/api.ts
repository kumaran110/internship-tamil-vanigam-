const TOKEN_KEY = 'tv_auth_token';
const CACHE_PREFIX = 'tv_swr_';

const rawBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE_URL = rawBase;

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (url.startsWith('/uploads/')) return resolveApiUrl(url);
  return url;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export function readCached<T>(path: string): T | null {
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + path);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T; ts: number };
    if (Date.now() - parsed.ts > 1000 * 60 * 10) return null; // 10 min max staleness
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCached<T>(path: string, data: T): void {
  try {
    sessionStorage.setItem(CACHE_PREFIX + path, JSON.stringify({ data, ts: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

/**
 * Fires a lightweight wake-up ping to reduce cold-start latency on free hosting.
 */
export function prewarmServer(): void {
  fetch(resolveApiUrl('/api/health'), { method: 'GET', cache: 'no-store' }).catch(() => {});
}

export async function api<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }

  if (!res.ok) {
    const msg =
      data?.error ||
      (Array.isArray(data?.details) ? data.details.map((d: any) => d.message).join(', ') : null) ||
      `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}

/**
 * Fast stale-while-revalidate GET helper for public endpoints.
 * Immediately calls onData with cached value (0ms perceived load), then refreshes live.
 */
export async function apiCached<T = any>(
  path: string,
  onData?: (data: T, fromCache: boolean) => void
): Promise<T> {
  const cached = readCached<T>(path);
  if (cached && onData) {
    onData(cached, true);
  }
  const fresh = await api<T>(path);
  writeCached(path, fresh);
  if (onData) onData(fresh, false);
  return fresh;
}
