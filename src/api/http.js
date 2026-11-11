import axios from 'axios';
import { ElMessage } from 'element-plus';

// Instance axios dengan token Bearer & penanganan error global
const TOKEN_KEY = 'pancious_token';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api/v1', timeout: 20000 });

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
