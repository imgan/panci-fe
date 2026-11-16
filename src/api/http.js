import axios from 'axios';
import { ElMessage } from 'element-plus';

// Instance axios dengan token Bearer & penanganan error global
const TOKEN_KEY = 'pancious_token';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// Base URL API CMS dari env: path relatif (/api/v1, lewat proxy / domain yang sama) atau URL lengkap (https://api.pancious.id/api/v1)
export const API_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/+$/, '');
// Origin backend, dipakai untuk gambar upload lokal (/api/uploads/...), Swagger & base URL ESB
export const API_ORIGIN = new URL(API_URL, window.location.origin).origin;

// URL gambar: link lengkap (S3 / eksternal) apa adanya; path lokal BE (/api/uploads/...) diarahkan ke origin backend
export const assetUrl = (v) => (!v || /^(https?:|data:|blob:)/i.test(v) ? v : `${API_ORIGIN}${v.startsWith('/') ? '' : '/'}${v}`);

const http = axios.create({ baseURL: API_URL, timeout: 20000 });

http.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res.data,
  async (err) => {
    const status = err.response?.status;
    const message = err.response?.data?.message ?? 'Tidak dapat terhubung ke server';
    if (status === 401) {
      // import router saat dibutuhkan saja untuk menghindari circular import
      const { default: router } = await import('@/router');
      if (router.currentRoute.value.name !== 'login') {
        tokenStorage.clear();
        router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
      }
    }
    if (status !== 422 && !err.config?.silent) ElMessage.error(message);
    return Promise.reject(err.response?.data ?? { message });
  },
);

export default http;
