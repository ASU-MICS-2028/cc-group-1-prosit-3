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
  const response = await fetch(`${baseUrl}/api/v1/shell/registry`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'X-User-Role': role,
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Registry endpoint returned HTTP ${response.status}`);
  }

  return (await response.json()) as IShellRegistryResponse;
};
