export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export async function refreshAccess(): Promise<boolean> {
  const res = await fetch('/v1/auth/refresh', { method: 'POST', credentials: 'include' });
  if (!res.ok) {
    accessToken = null;
    return false;
  }
  const body = (await res.json()) as { accessToken: string };
  accessToken = body.accessToken;
  return true;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set('authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const res = await fetch(path, { ...init, headers, credentials: 'include' });

  if (res.status === 401 && retry) {
    if (await refreshAccess()) return apiFetch<T>(path, init, false);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    throw new ApiError(res.status, body.code ?? 'error', body.message ?? `Ошибка ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function apiLogin(email: string, password: string): Promise<SessionUser> {
  const res = await fetch('/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    accessToken?: string;
    user?: SessionUser;
    code?: string;
    message?: string;
  };
  if (!res.ok) throw new ApiError(res.status, body.code ?? 'error', body.message ?? 'Ошибка входа');
  accessToken = body.accessToken ?? null;
  return body.user as SessionUser;
}

export async function apiLogout(): Promise<void> {
  await fetch('/v1/auth/logout', { method: 'POST', credentials: 'include' });
  accessToken = null;
}

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  permissions: string[];
};

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'rejected';

export type Lead = {
  id: string;
  source: string;
  name: string;
  phone_raw: string;
  status: LeadStatus;
  email: string | null;
  message: string;
  created_at: string;
  converted_client_id: string | null;
  converted_project_id: string | null;
};

export type LeadEvent = {
  id: string;
  kind: string;
  from_status: string | null;
  to_status: string | null;
  comment: string | null;
  created_at: string;
};

export type UserRow = { id: string; email: string; name: string; roles: string[] };
