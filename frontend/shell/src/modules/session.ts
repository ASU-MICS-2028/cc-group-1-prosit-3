import type { UserRole } from '@/types';

export const STORAGE_ROLE_KEY = 'smartcity.activeRole';
export const STORAGE_SESSION_TOKEN_KEY = 'smartcity.sessionToken';
export const STORAGE_SESSION_PHONE_KEY = 'smartcity.sessionPhone';
export const STORAGE_DEMO_PREVIEW_KEY = 'smartcity.demoPreview';

/** What POST /api/v1/auth/otp/verify, POST /api/v1/auth/preview and GET /api/v1/auth/session return. */
export interface IAuthSession {
  authenticated: boolean;
  sessionToken: string;
  role: UserRole;
  label: string;
  agency: string;
  defaultPath: string;
  maskedPhone: string;
  expiresAtUtc: string;
  preview: boolean;
}

export const resolveApiBaseUrl = (): string => {
  const win = window as unknown as { __SMARTCITY_API_URL__?: string };
  if (win.__SMARTCITY_API_URL__) {
    return win.__SMARTCITY_API_URL__.replace(/\/$/, '');
  }
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://localhost:8000';
  }
  return '';
};

export const storedToken = (): string | null => {
  const token = window.localStorage.getItem(STORAGE_SESSION_TOKEN_KEY);
  return token && token.trim().length > 0 ? token : null;
};

/** Keeps a session the server just issued. The role comes from the server's answer, never from a picker. */
export const saveSession = (session: IAuthSession): void => {
  window.localStorage.setItem(STORAGE_SESSION_TOKEN_KEY, session.sessionToken);
  window.localStorage.setItem(STORAGE_SESSION_PHONE_KEY, session.maskedPhone);
  window.localStorage.setItem(STORAGE_ROLE_KEY, session.role);
  if (session.preview) {
    window.localStorage.setItem(STORAGE_DEMO_PREVIEW_KEY, 'true');
  } else {
    window.localStorage.removeItem(STORAGE_DEMO_PREVIEW_KEY);
  }
};

export const clearSession = (): void => {
  window.localStorage.removeItem(STORAGE_SESSION_TOKEN_KEY);
  window.localStorage.removeItem(STORAGE_SESSION_PHONE_KEY);
  window.localStorage.removeItem(STORAGE_DEMO_PREVIEW_KEY);
  window.localStorage.removeItem(STORAGE_ROLE_KEY);
};

export type SessionCheck =
  | { kind: 'signed-in'; session: IAuthSession }
  | { kind: 'signed-out' }
  | { kind: 'offline' };

/** Asks the API who the stored token belongs to. A refused or expired token means signed out. */
export const checkSession = async (signal?: AbortSignal): Promise<SessionCheck> => {
  const token = storedToken();
  if (!token) {
    return { kind: 'signed-out' };
  }
  try {
    const res = await fetch(`${resolveApiBaseUrl()}/api/v1/auth/session`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      signal,
    });
    if (res.status === 401 || res.status === 403) {
      return { kind: 'signed-out' };
    }
    if (!res.ok) {
      return { kind: 'offline' };
    }
    const body = (await res.json()) as Omit<IAuthSession, 'sessionToken'>;
    return { kind: 'signed-in', session: { ...body, sessionToken: token } };
  } catch {
    return { kind: 'offline' };
  }
};
