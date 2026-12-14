import type { IShellRegistryResponse, UserRole } from '@/types';

const resolveApiBaseUrl = (): string => {
  const win = window as unknown as { __SMARTCITY_API_URL__?: string };
  if (win.__SMARTCITY_API_URL__) {
    return win.__SMARTCITY_API_URL__.replace(/\/$/, '');
  }
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://localhost:8000';
  }
  return '';
};

/**
 * Fetches the RBAC-filtered remote micro-frontend catalog from the C# .NET 10 backend
 * (`GET /api/v1/shell/registry`). Remotes are never hardcoded in the Shell bundle.
 */
export const fetchShellRegistry = async (
  role: UserRole,
  signal?: AbortSignal,
): Promise<IShellRegistryResponse> => {
  const baseUrl = resolveApiBaseUrl();
  // The signed session decides the role; the X-User-Role header only counts for residents and
  // businesses who have not signed in (the API ignores it for staff roles).
  const headers: Record<string, string> = { Accept: 'application/json', 'X-User-Role': role };
  const token = window.localStorage.getItem('smartcity.sessionToken');
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(`${baseUrl}/api/v1/shell/registry`, {
    method: 'GET',
    headers,
    signal,
  });

  if (!response.ok) {
    throw new Error(`Registry endpoint returned HTTP ${response.status}`);
  }

  return (await response.json()) as IShellRegistryResponse;
};
