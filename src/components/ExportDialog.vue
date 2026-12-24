<!-- Popup Export Excel: tampilkan jumlah data (sesuai filter tabel) & jumlah file per 5.000 baris; lebih dari 1 file = 1 ZIP -->
<script setup>
import { ElMessage } from 'element-plus';
import { computed, ref, watch } from 'vue';

import { exportApi } from '@/api';
import { num } from '@/utils/format';

const props = defineProps({
  modelValue: Boolean,
  endpoint: { type: String, required: true },
  title: { type: String, default: 'Data' },
  // Parameter tabel saat ini (search / filter / sort)
  params: { type: Object, default: () => ({}) },
  // Ringkasan filter aktif untuk ditampilkan, mis. ["Tier: Blue", "Cari: gmail"]
  filterLabels: { type: Array, default: () => [] },
});
const emit = defineEmits(['update:modelValue']);

const info = ref(null);
const loading = ref(false);
const downloading = ref(false);
const errorMessage = ref('');

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    info.value = null;
    errorMessage.value = '';
    loading.value = true;
    try {
      info.value = (await exportApi.info(props.endpoint, props.params)).data;
    } catch (err) {
      errorMessage.value = err?.message ?? 'Gagal menghitung data';
    } finally {
      loading.value = false;
    }
  },
);

const isZip = computed(() => info.value?.format === 'zip');
const lastFileRows = computed(() => (info.value ? info.value.count - (info.value.files - 1) * info.value.perFile : 0));

async function blobMessage(err) {
  try {
    if (err instanceof Blob) return JSON.parse(await err.text()).message;
  } catch {
    /* bukan JSON */
  }
  return err?.message ?? 'Gagal export data';
}

async function download() {
  downloading.value = true;
  try {
    const blob = await exportApi.download(props.endpoint, props.params);
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: info.value.filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ElMessage.success(isZip.value ? `File ZIP berisi ${info.value.files} file Excel berhasil diunduh` : 'File Excel berhasil diunduh');
    emit('update:modelValue', false);
  } catch (err) {
    ElMessage.error(await blobMessage(err));
  } finally {
    downloading.value = false;
  }
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="`Export ${title}`"
    width="520px"
    :close-on-click-modal="!downloading"
    :close-on-press-escape="!downloading"
    :show-close="!downloading"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-loading="loading" class="body">
      <el-alert v-if="errorMessage" type="error" :closable="false" show-icon :title="errorMessage" />
      <template v-else-if="info">
        <div class="stat">
          <span class="muted">Jumlah data</span>
          <strong>{{ num(info.count) }} baris</strong>
        </div>
        <div class="stat">
          <span class="muted">Dibagi per {{ num(info.perFile) }} baris</span>
          <strong>{{ num(info.files) }} file Excel</strong>
        </div>
        <div class="stat">
          <span class="muted">Hasil download</span>
          <strong>
            <el-tag :type="isZip ? 'warning' : 'success'" size="small">{{ isZip ? 'ZIP' : 'Excel (.xlsx)' }}</el-tag>
            {{ info.filename }}
          </strong>
        </div>
        <p v-if="isZip" class="note">
          {{ num(info.files) }} file Excel digabung dalam 1 file ZIP. File 1 s/d {{ num(info.files - 1) }} masing-masing {{ num(info.perFile) }} baris, file terakhir {{ num(lastFileRows) }} baris.
        </p>
        <p v-if="filterLabels.length" class="note">Mengikuti filter tabel: {{ filterLabels.join(' · ') }}</p>
        <p v-else class="note">Tanpa filter: semua data diexport.</p>
        <el-alert v-if="info.count === 0" type="info" :closable="false" show-icon title="Tidak ada data untuk diexport" />
        <el-alert v-else-if="info.count > 50000" type="warning" :closable="false" show-icon title="Data besar: proses bisa memakan waktu beberapa menit. Jangan tutup halaman ini." />
      </template>
    </div>
    <template #footer>
      <el-button :disabled="downloading" @click="emit('update:modelValue', false)">Batal</el-button>
      <el-button type="primary" :icon="'Download'" :loading="downloading" :disabled="!info || !info.count" @click="download">
        {{ downloading ? 'Menyiapkan file...' : isZip ? 'Download ZIP' : 'Download Excel' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.body {
  min-height: 120px;
}
.stat {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.stat strong {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  word-break: break-all;
}
.note {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--el-text-color-regular);
  line-height: 1.5;
}
.el-alert {
  margin-top: 12px;
}
</style>
