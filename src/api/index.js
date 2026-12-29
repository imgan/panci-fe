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
  // Lupa password (tanpa login): minta link via email, cek link, set password baru
  forgotPassword: (email) => http.post('/auth/password/forgot', { email }, { silent: true }),
  resetInfo: (token) => http.get(`/auth/password/reset/${encodeURIComponent(token)}`, { silent: true }),
  resetPassword: (data) => http.post('/auth/password/reset', data, { silent: true }),
};

export const dashboardApi = {
  summary: () => http.get('/dashboard'),
  analytics: (from, to) => http.get('/dashboard/analytics', { params: { from, to } }),
};

export const memberApi = {
  ...resourceApi('members'),
  adjustPoints: (id, points, reason) => http.post(`/members/${id}/adjust-points`, { points, reason }),
};

export const docsApi = { openapi: (scope) => http.get('/docs/openapi', { params: { scope } }) };

export const roleApi = {
  ...resourceApi('roles'),
  catalog: () => http.get('/roles/permissions'),
};

export const apiKeyApi = {
  ...resourceApi('api-keys'),
  regenerate: (id) => http.post(`/api-keys/${id}/regenerate`),
  reveal: (id) => http.post(`/api-keys/${id}/reveal`),
};

// Upload gambar ke penyimpanan lokal BE (body = file mentah)
export const uploadApi = {
  image: (file, folder = 'vouchers') => http.post('/uploads/image', file, { params: { folder }, headers: { 'Content-Type': file.type } }),
};

// Import Excel per resource: download template (.xlsx) lalu upload file terisi (body = file mentah)
export const importApi = {
  template: (endpoint) => http.get(`/${endpoint}/import/template`, { responseType: 'blob', silent: true, timeout: 60000 }),
  // params.groupIds: Group Member terpilih (voucher & notifikasi), dikirim sebagai "1,2"
  upload: (endpoint, file, params = {}) => http.post(`/${endpoint}/import`, file, { params, headers: { 'Content-Type': 'application/octet-stream' }, silent: true, timeout: 300000 }),
};

// Export Excel per resource: params = search / filter / sort tabel (tanpa pagination)
export const exportApi = {
  // Timeout 10 menit: export member (ratusan ribu baris) dikirim streaming oleh BE
  // Jumlah data & file sebelum export (popup Export): { count, files, perFile, format: xlsx|zip, filename }
  info: (endpoint, params) => http.get(`/${endpoint}/export/info`, { params, timeout: 60000 }),
  download: (endpoint, params) => http.get(`/${endpoint}/export`, { params, responseType: 'blob', silent: true, timeout: 600000 }),
};

// Laporan CMS (params = filter laporan); export = file Excel
export const reportApi = {
  options: () => http.get('/reports/options'),
  get: (type, params) => http.get(`/reports/${type}`, { params, timeout: 60000 }),
  export: (type, params) => http.get(`/reports/${type}/export`, { params, responseType: 'blob', silent: true, timeout: 180000 }),
};

// Anggota Tag / Group Member (endpoint = 'member-tags' | 'member-groups'); import Excel lewat importApi dengan endpoint `${endpoint}/${id}/members`
export const memberCollectionApi = (endpoint) => ({
  list: (id, params) => http.get(`/${endpoint}/${id}/members`, { params }),
  add: (id, memberIds) => http.post(`/${endpoint}/${id}/members`, { memberIds }),
  remove: (id, memberIds) => http.delete(`/${endpoint}/${id}/members`, { data: { memberIds } }),
});

export const challengeApi = { recalculate: (id) => http.post(`/challenges/${id}/recalculate`) };
export const esbTransactionApi = { assignMember: (id, memberId) => http.post(`/esb-transactions/${id}/assign-member`, { memberId }) };

export const rewardApi = {
  ...resourceApi('rewards'),
  redeem: (id, memberId) => http.post(`/rewards/${id}/redeem`, { memberId }),
};

// Kirim ulang push notifikasi yang sudah ada (tanpa duplikasi notifikasi in-app)
export const notificationApi = {
  resend: (id) => http.post(`/notifications/${id}/resend`, null, { timeout: 120000 }),
};

export const voucherApi = {
  ...resourceApi('vouchers'),
  markUsed: (id) => http.patch(`/vouchers/${id}/use`),
  // Progres penerbitan voucher ke semua member aktif
  allMembersStatus: (jobId) => http.get(`/vouchers/all-members/${jobId}`),
};

// Menu Konfigurasi: konversi Rp → poin & minimal hari terdaftar voucher ulang tahun
export const configApi = {
  get: () => http.get('/configuration'),
  update: (data) => http.put('/configuration', data),
};
