import api from './api';

export const organizationService = {
  async getMyOrganization() {
    const res = await api.get('/organizations/me');
    return res.data?.organization || null;
  },

  async createOrganization(orgData) {
    const res = await api.post('/organizations', orgData);
    return res.data?.organization;
  },

  async updateOrganization(orgId, orgData) {
    const res = await api.put(`/organizations/${orgId}`, orgData);
    return res.data?.organization;
  },

  async addMember(orgId, email) {
    const res = await api.post(`/organizations/${orgId}/members`, { email });
    return res.data?.organization;
  },

  async provisionMember(orgId, memberData) {
    const res = await api.post(`/organizations/${orgId}/members/provision`, memberData);
    return res.data;
  },

  async updateMemberRole(orgId, userId, role) {
    const res = await api.patch(`/organizations/${orgId}/members/${userId}/role`, { role });
    return res.data?.organization;
  },

  async updateMember(orgId, userId, memberData) {
    const res = await api.patch(`/organizations/${orgId}/members/${userId}`, memberData);
    return res.data?.organization;
  },

  async removeMember(orgId, userId) {
    const res = await api.delete(`/organizations/${orgId}/members/${userId}`);
    return res.data?.organization;
  }
};

export default organizationService;
