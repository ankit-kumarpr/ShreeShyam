const configured = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

if (import.meta.env.PROD) {
  if (!configured) {
    throw new Error('VITE_API_URL is required for production builds.');
  }
  if (!configured.startsWith('https://')) {
    throw new Error('Production API URL must use HTTPS.');
  }
}

export const API_BASE_URL = configured || 'http://localhost:5500/api/v1';
export const REQUEST_TIMEOUT_MS = 15000;

export async function timedFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: init.signal ?? controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('The request timed out. Please try again.');
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}
