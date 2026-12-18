import React from 'react';
import ClientReviewPortal from '../../../components/review/ClientReviewPortal';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');

async function fetchInitialPortalData(token) {
  if (!token) return { initialData: null, initialError: 'Review link token is required.' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`${API_BASE_URL}/review/${encodeURIComponent(token)}`, {
      cache: 'no-store',
      signal: controller.signal
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        initialData: null,
        initialError: payload.message || 'This private client review link is invalid or has been revoked.'
      };
    }
    return { initialData: payload.data || null, initialError: '' };
  } catch {
    // Fallback to client-side fetch if SSR server cannot reach API directly
    return { initialData: null, initialError: '' };
  } finally {
    clearTimeout(timer);
  }
}

export default async function ClientReviewPortalPage({ params }) {
  const token = params?.token || '';
  const { initialData, initialError } = await fetchInitialPortalData(token);

  return (
    <ClientReviewPortal
      token={token}
      initialData={initialData}
      initialError={initialError}
    />
  );
}
