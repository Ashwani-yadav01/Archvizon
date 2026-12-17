import api from './api';

export const changeOrderService = {
  async getProjectChangeOrders(projectId) {
    const res = await api.get(`/projects/${projectId}/change-orders`);
    return res.data;
  },

  async createChangeOrder(projectId, data) {
    const res = await api.post(`/projects/${projectId}/change-orders`, data);
    return res.data;
  },

  async respondToChangeOrder(changeOrderId, data) {
    const res = await api.post(`/change-orders/${changeOrderId}/respond`, data);
    return res.data;
  }
};

export default changeOrderService;
