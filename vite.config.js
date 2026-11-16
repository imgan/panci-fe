import { fileURLToPath, URL } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';

// Konfigurasi Vite: alias @ ke src & proxy /api ke backend saat dev (target dari VITE_API_PROXY_TARGET di .env)
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_API_PROXY_TARGET || env.API_PROXY_TARGET || 'http://localhost:4000';
  return {
    plugins: [vue()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: Number(env.VITE_PORT) || 5173,
      proxy: { '/api/': { target: proxyTarget, changeOrigin: true } },
    },
  };
});
