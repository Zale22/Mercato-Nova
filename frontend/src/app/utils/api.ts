const rawApiBaseUrl = (globalThis as { __env?: { apiBaseUrl?: string } }).__env?.apiBaseUrl ?? '/api';

export const apiBaseUrl = rawApiBaseUrl.replace(/\/+$/, '');

export const buildApiUrl = (path = ''): string => {
  const normalizedPath = path ? `/${path.replace(/^\/+/, '')}` : '';
  return `${apiBaseUrl}${normalizedPath}`;
};
