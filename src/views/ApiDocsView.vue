<!-- Dokumentasi API: ringkasan integrasi ESB (base_url, header, status kontrak) + Swagger UI ESB / CMS -->
<script setup>
import { ElMessage } from 'element-plus';
import { computed, onMounted, ref } from 'vue';

import { docsApi } from '@/api';
import { API_ORIGIN } from '@/api/http';
import SwaggerViewer from '@/components/SwaggerViewer.vue';

const tab = ref('esb');
const loading = ref(false);
const specs = ref({});
const contract = ref([]);

// Base URL ESB mengikuti origin backend (VITE_API_URL), bukan origin CMS
const baseUrl = computed(() => `${API_ORIGIN}/api/esb`);
const available = computed(() => contract.value.filter((c) => c.available).length);
const METHOD_COLOR = { GET: 'success', POST: 'primary', PUT: 'warning', DELETE: 'danger' };
const REQ_COLOR = { Wajib: 'danger', Opsional: 'info' };

async function load(scope) {
  if (specs.value[scope]) return;
  loading.value = true;
  try {
    const res = await docsApi.openapi(scope);
    specs.value = { ...specs.value, [scope]: res.data.spec };
    if (!contract.value.length) contract.value = res.data.contract;
  } finally {
    loading.value = false;
  }
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    ElMessage.success('Disalin');
  } catch {
    ElMessage.warning('Gagal menyalin, salin manual');
  }
}

function downloadSpec() {
  const spec = specs.value[tab.value];
  const url = URL.createObjectURL(new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `pancious-${tab.value}-openapi.json` });
  a.click();
  URL.revokeObjectURL(url);
}

onMounted(() => load('esb'));
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Dokumentasi API</h1>
        <p>Daftar API untuk integrasi ESB Loyalty v1.5 dan API CMS (Swagger interaktif)</p>
      </div>
      <el-button :icon="'Download'" :disabled="!specs[tab]" @click="downloadSpec">Unduh OpenAPI (JSON)</el-button>
    </div>

    <div class="card" style="margin-bottom: 16px">
      <h3 style="margin-top: 0">Data untuk tim ESB</h3>
      <el-descriptions :column="1" border>
        <el-descriptions-item label="base_url">
          <code>{{ baseUrl }}</code>
          <el-button link type="primary" :icon="'DocumentCopy'" style="margin-left: 8px" @click="copy(baseUrl)" />
        </el-descriptions-item>
        <el-descriptions-item label="Header auth"><code>mid-client-key: &lt;API key&gt;</code></el-descriptions-item>
        <el-descriptions-item label="API key">Buat / regenerate di menu <strong>Integrasi ESB → API Key</strong> (key hanya tampil sekali).</el-descriptions-item>
        <el-descriptions-item label="Progres kontrak">
          <el-progress :percentage="contract.length ? Math.round((available / contract.length) * 100) : 0" :stroke-width="12" style="max-width: 360px" />
          <span class="muted">{{ available }} dari {{ contract.length }} API kontrak sudah tersedia</span>
        </el-descriptions-item>
      </el-descriptions>

      <h4>API yang dibutuhkan ESB (kontrak v1.5)</h4>
      <el-table v-loading="loading && !contract.length" :data="contract" size="small" border>
        <el-table-column prop="no" label="#" width="50" />
        <el-table-column prop="name" label="API" min-width="240" />
        <el-table-column label="Method" width="90">
          <template #default="{ row }"><el-tag :type="METHOD_COLOR[row.method]" size="small" effect="dark">{{ row.method }}</el-tag></template>
        </el-table-column>
        <el-table-column label="Path" min-width="260">
          <template #default="{ row }"><code>{{ row.path }}{{ row.query ? `?${row.query}=` : '' }}</code></template>
        </el-table-column>
        <el-table-column label="Kebutuhan" width="190">
          <template #default="{ row }"><el-tag :type="REQ_COLOR[row.required] ?? 'warning'" size="small">{{ row.required }}</el-tag></template>
        </el-table-column>
        <el-table-column label="Status" width="120">
          <template #default="{ row }">
            <el-tag :type="row.available ? 'success' : 'info'" size="small">{{ row.available ? 'Tersedia' : 'Belum dibuat' }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="card">
      <el-tabs v-model="tab" @tab-change="load">
        <el-tab-pane label="API ESB (mid-client-key)" name="esb" />
        <el-tab-pane label="API CMS (JWT)" name="cms" />
        <el-tab-pane label="API Mobile (token member)" name="mobile" />
      </el-tabs>
      <p class="muted hint">
        <template v-if="tab === 'esb'">Untuk mencoba: klik <strong>Authorize</strong>, isi API key, lalu <strong>Try it out</strong> pada endpoint.</template>
        <template v-else-if="tab === 'mobile'">Untuk mencoba: jalankan <strong>POST /auth/login</strong> dengan akun member yang sudah punya password, salin <code>data.token</code>, klik <strong>Authorize</strong>, lalu <strong>Try it out</strong>.</template>
        <template v-else>Request <strong>Try it out</strong> otomatis memakai sesi login Anda. Hati-hati: aksi tulis benar-benar mengubah data.</template>
      </p>
      <div v-loading="loading" style="min-height: 200px">
        <SwaggerViewer v-if="specs[tab]" :key="tab" :spec="specs[tab]" />
      </div>
    </div>
  </div>
</template>

<style scoped>
code {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 13px;
}
.muted {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.hint {
  margin: 0 0 8px;
}
</style>
