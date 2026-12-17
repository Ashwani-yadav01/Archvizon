/**
 * Normalizes asset and upload URLs between frontend and backend.
 * Handles data: URLs, absolute http(s) URLs, and relative /uploads/... URLs.
 * @param {string} url
 * @returns {string}
 */
export function getAssetUrl(url) {
  if (!url) return '';
  if (
    url.startsWith('data:') ||
    url.startsWith('blob:') ||
    url.startsWith('http://') ||
    url.startsWith('https://')
  ) {
    return url;
  }

  const rawApi = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
  // Strip trailing /api/v1 or /api to reach backend root where /uploads is statically served
  const backendBase = rawApi.replace(/\/api(\/v\d+)?\/?$/, '').replace(/\/$/, '');
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${backendBase}${cleanPath}`;
}

/**
 * Fetches an authenticated or public file URL and triggers a browser download.
 * @param {string} url
 * @param {{ defaultFilename?: string, token?: string | null }} options
 */
export async function downloadFileFromUrl(url, { defaultFilename = 'download', token = null } = {}) {
  const res = await fetch(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  if (!res.ok) {
    const errorJson = await res.json().catch(() => null);
    throw new Error(errorJson?.message || 'Download failed');
  }

  const header = res.headers.get('content-disposition');
  const rawFilename = header?.split('filename=')[1]?.replace(/"/g, '') || defaultFilename;
  const blob = await res.blob();
  const objUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = decodeURIComponent(rawFilename);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(objUrl);
}

export default getAssetUrl;
