import api from '../services/api';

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
  const backendBase = rawApi.replace(/\/api(\/v\d+)?\/?$/, '').replace(/\/$/, '');
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${backendBase}${cleanPath}`;
}

/**
 * Uploads a FormData payload using direct-to-S3/B2 presigned PUT when enabled,
 * falling back seamlessly to multipart Express upload in local storage mode.
 */
export async function uploadWithPresignFallback({
  presignEndpoint,
  confirmEndpoint,
  fallbackUploadEndpoint,
  formData
}) {
  const file = formData.get('file');
  if (!file || typeof file === 'string') {
    return api.upload(fallbackUploadEndpoint, formData);
  }

  const metadata = {};
  for (const [key, value] of formData.entries()) {
    if (key !== 'file') {
      metadata[key] = value;
    }
  }

  const presignRes = await api.post(presignEndpoint, {
    originalName: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size
  });

  if (presignRes?.data?.mode === 's3' && presignRes.data.uploadUrl) {
    const { uploadUrl, storageKey, mimeType } = presignRes.data;
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': mimeType || file.type || 'application/octet-stream'
      },
      body: file
    });
    if (!putRes.ok) {
      throw new Error(`Direct cloud storage upload failed (${putRes.status})`);
    }

    return api.post(confirmEndpoint, {
      ...metadata,
      storageKey,
      originalName: file.name,
      mimeType: mimeType || file.type || 'application/octet-stream',
      size: file.size
    });
  }

  return api.upload(fallbackUploadEndpoint, formData);
}

/**
 * Fetches an authenticated or public file URL and triggers a browser download.
 * Uses presigned URL JSON resolution when available so large B2/S3 files download directly.
 */
export async function downloadFileFromUrl(url, { defaultFilename = 'download', token = null } = {}) {
  const isInvoice = url.includes('/invoice');
  const requestUrl = isInvoice ? url : `${url}${url.includes('?') ? '&' : '?'}format=json`;

  const res = await fetch(requestUrl, {
    credentials: 'include',
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {})
  });
  if (!res.ok) {
    const errorJson = await res.json().catch(() => null);
    throw new Error(errorJson?.message || 'Download failed');
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const json = await res.json();
    const directUrl = json?.data?.url;
    if (directUrl) {
      const a = document.createElement('a');
      a.href = directUrl;
      a.download = json?.data?.originalName || defaultFilename;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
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
