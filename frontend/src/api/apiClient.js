import { API_BASE_URL } from '../config/apiConfig';
import { readAuthSession } from '../auth/sessionStorage';

export class ApiClientError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, options = {}) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const { auth = true, headers: providedHeaders, ...fetchOptions } = options;
  const headers = new Headers(providedHeaders);
  if (fetchOptions.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (auth && !headers.has('Authorization')) {
    const token = readAuthSession()?.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...fetchOptions,
    headers,
  });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    throw new ApiClientError(data?.error?.message || `Request failed with status ${response.status}.`, response.status, data);
  }
  return data;
}
