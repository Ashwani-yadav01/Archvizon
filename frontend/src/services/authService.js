import api from './api';

export const authService = {
  async registerFirm(firmData) {
    const response = await api.post('/auth/register-firm', firmData);
    return response.data;
  },

  async login(credentials) {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  },

  async getCurrentUser() {
    const response = await api.get('/auth/me');
    return response.data?.user;
  },

  async forgotPassword(email) {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  async resetPassword({ token, newPassword }) {
    const response = await api.post('/auth/reset-password', { token, newPassword });
    return response.data;
  },

  async updateProfile(profileData) {
    const response = await api.put('/auth/profile', profileData);
    return response.data?.user;
  },

  async verifyEmail(token) {
    const response = await api.post('/auth/verify-email', { token });
    return response.data;
  },

  async resendVerification() {
    const response = await api.post('/auth/resend-verification', {});
    return response.data;
  },

  async acceptClientInvite({ token, name, password }) {
    const response = await api.post('/auth/accept-client-invite', { token, name, password });
    return response.data;
  },

  async logout() {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // Ignore network errors during logout
    }
  }
};

export default authService;
