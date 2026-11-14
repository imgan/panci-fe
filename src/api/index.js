import http from './http';

// Factory endpoint REST CRUD per resource
export const resourceApi = (endpoint) => ({
  list: (params) => http.get(`/${endpoint}`, { params }),
  get: (id) => http.get(`/${endpoint}/${id}`),
  create: (data) => http.post(`/${endpoint}`, data),
  update: (id, data) => http.put(`/${endpoint}/${id}`, data),
  remove: (id) => http.delete(`/${endpoint}/${id}`),
});

// Endpoint khusus di luar CRUD standar
export const authApi = {
  login: (email, password) => http.post('/auth/login', { email, password }, { silent: true }),
  me: () => http.get('/auth/me'),
  changePassword: (data) => http.put('/auth/password', data),
};

export const dashboardApi = { summary: () => http.get('/dashboard') };

export const memberApi = {
  ...resourceApi('members'),
  adjustPoints: (id, points, reason) => http.post(`/members/${id}/adjust-points`, { points, reason }),
};

export const apiKeyApi = {
  ...resourceApi('api-keys'),
  regenerate: (id) => http.post(`/api-keys/${id}/regenerate`),
};

export const voucherApi = {
  ...resourceApi('vouchers'),
  markUsed: (id) => http.patch(`/vouchers/${id}/use`),
};
