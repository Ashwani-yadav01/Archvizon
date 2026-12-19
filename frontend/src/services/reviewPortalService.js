import { downloadFileFromUrl } from '../utils/assetUrl';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');

async function reviewFetch(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(payload.message || `Request failed with status ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return payload.data;
}

export const reviewPortalService = {
  async getReviewPortal(token) {
    return reviewFetch(`/review/${encodeURIComponent(token)}`);
  },

  getPreviewUrl(token, deliverableId, variant = '') {
    const base = `${API_BASE_URL}/review/${encodeURIComponent(token)}/deliverables/${deliverableId}/preview`;
    return variant ? `${base}?variant=${encodeURIComponent(variant)}` : base;
  },

  getDownloadUrl(token, deliverableId) {
    return `${API_BASE_URL}/review/${encodeURIComponent(token)}/deliverables/${deliverableId}/download`;
  },

  getOriginalUrl(token, deliverableId) {
    return `${API_BASE_URL}/review/${encodeURIComponent(token)}/deliverables/${deliverableId}/original`;
  },

  getRevisionAttachmentUrl(token, revisionId) {
    return `${API_BASE_URL}/review/${encodeURIComponent(token)}/revisions/${revisionId}/attachment`;
  },

  getInvoiceUrl(token) {
    return `${API_BASE_URL}/review/${encodeURIComponent(token)}/invoice`;
  },

  getEventsUrl(token) {
    return `${API_BASE_URL}/review/${encodeURIComponent(token)}/events`;
  },

  async downloadDeliverableFile(token, deliverableId, defaultFilename = 'deliverable') {
    const url = this.getDownloadUrl(token, deliverableId);
    await downloadFileFromUrl(url, { defaultFilename });
  },

  async submitRevision(token, deliverableId, data) {
    if (data?.file) {
      const formData = new FormData();
      formData.append('description', data.description || '');
      if (data.clientName) formData.append('clientName', data.clientName);
      if (data.clientEmail) formData.append('clientEmail', data.clientEmail);
      if (data.pin) formData.append('pin', JSON.stringify(data.pin));
      formData.append('file', data.file);

      const url = `${API_BASE_URL}/review/${encodeURIComponent(token)}/deliverables/${deliverableId}/revisions`;
      const response = await fetch(url, {
        method: 'POST',
        body: formData
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const err = new Error(payload.message || `Request failed with status ${response.status}`);
        err.status = response.status;
        throw err;
      }
      return payload.data;
    }

    return reviewFetch(`/review/${encodeURIComponent(token)}/deliverables/${deliverableId}/revisions`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async respondToChangeOrder(token, changeOrderId, data) {
    return reviewFetch(`/review/${encodeURIComponent(token)}/change-orders/${changeOrderId}/respond`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async approveDeliverable(token, deliverableId, data = {}) {
    return reviewFetch(`/review/${encodeURIComponent(token)}/deliverables/${deliverableId}/approve`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async acceptAgreement(token, data = {}) {
    return reviewFetch(`/review/${encodeURIComponent(token)}/agreement/accept`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }
};

export default reviewPortalService;
