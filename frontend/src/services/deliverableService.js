import api from './api';
import { downloadFileFromUrl, uploadWithPresignFallback } from '../utils/assetUrl';

export const deliverableService = {
  async getProjectDeliverables(projectId, params = {}) {
    const searchParams = new URLSearchParams();
    if (params.serviceRequestId) searchParams.set('serviceRequestId', params.serviceRequestId);
    if (params.deliverableType) searchParams.set('deliverableType', params.deliverableType);

    const qs = searchParams.toString();
    const endpoint = `/projects/${projectId}/deliverables${qs ? `?${qs}` : ''}`;
    const res = await api.get(endpoint);
    return res.data;
  },

  async getDeliverableById(deliverableId) {
    const res = await api.get(`/deliverables/${deliverableId}`);
    return res.data;
  },

  async uploadDeliverable(projectId, formData) {
    const res = await uploadWithPresignFallback({
      presignEndpoint: `/projects/${projectId}/deliverables/presign`,
      confirmEndpoint: `/projects/${projectId}/deliverables/confirm`,
      fallbackUploadEndpoint: `/projects/${projectId}/deliverables`,
      formData
    });
    return res.data;
  },

  async uploadNewVersion(deliverableId, formData) {
    const res = await uploadWithPresignFallback({
      presignEndpoint: `/deliverables/${deliverableId}/versions/presign`,
      confirmEndpoint: `/deliverables/${deliverableId}/versions/confirm`,
      fallbackUploadEndpoint: `/deliverables/${deliverableId}/versions`,
      formData
    });
    return res.data;
  },

  async updateDeliverableStatus(deliverableId, statusData) {
    const res = await api.patch(`/deliverables/${deliverableId}/status`, statusData);
    return res.data;
  },

  getDeliverableDownloadUrl(deliverableId) {
    const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');
    return `${baseUrl}/deliverables/${deliverableId}/download`;
  },

  getDeliverablePreviewUrl(deliverableId, variant = '') {
    const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');
    const params = new URLSearchParams();
    if (variant) params.set('variant', variant);
    const qs = params.toString();
    return `${baseUrl}/deliverables/${deliverableId}/preview${qs ? `?${qs}` : ''}`;
  },

  async downloadDeliverableFile(deliverableId, defaultFilename = 'deliverable') {
    const downloadUrl = this.getDeliverableDownloadUrl(deliverableId);
    await downloadFileFromUrl(downloadUrl, { defaultFilename });
  }
};

export default deliverableService;
