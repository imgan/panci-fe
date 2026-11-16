<!-- Swagger UI interaktif dari spec OpenAPI (Try it out lewat proxy /api; token CMS otomatis ditempel) -->
<script setup>
import 'swagger-ui-dist/swagger-ui.css';

import { SwaggerUIBundle } from 'swagger-ui-dist';
import { onMounted, ref, watch } from 'vue';

import { API_ORIGIN, tokenStorage } from '@/api/http';

const props = defineProps({ spec: { type: Object, required: true } });
const el = ref();

// Request ke API CMS otomatis memakai token login; endpoint ESB memakai mid-client-key dari tombol Authorize.
// Server di spec berupa path relatif (/api/...) → arahkan ke origin backend bila BE beda domain dengan CMS
function requestInterceptor(req) {
  const u = new URL(req.url, window.location.origin);
  if (u.origin === window.location.origin && u.pathname.startsWith('/api/') && API_ORIGIN !== window.location.origin) req.url = `${API_ORIGIN}${u.pathname}${u.search}`;
  const token = tokenStorage.get();
  if (token && req.url.includes('/api/v1/') && !req.headers.Authorization) req.headers.Authorization = `Bearer ${token}`;
  return req;
}

function render() {
  if (!el.value || !props.spec) return;
  SwaggerUIBundle({
    domNode: el.value,
    spec: props.spec,
    deepLinking: false,
    docExpansion: 'list',
    defaultModelsExpandDepth: 0,
    displayRequestDuration: true,
    tryItOutEnabled: false,
    persistAuthorization: true,
    requestInterceptor,
  });
}

onMounted(render);
watch(() => props.spec, render);
</script>

<template>
  <div ref="el" class="swagger-wrap" />
</template>

<style scoped>
.swagger-wrap :deep(.swagger-ui .info) {
  margin: 16px 0;
}
.swagger-wrap :deep(.swagger-ui .scheme-container) {
  padding: 12px 0;
  box-shadow: none;
}
</style>
