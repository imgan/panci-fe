<!-- Dialog menampilkan API key: setelah generate / regenerate, atau hasil reveal (role dengan izin Lihat Key) -->
<script setup>
import { ElMessage } from 'element-plus';
import { computed } from 'vue';

const model = defineModel({ type: Object, default: null });
const open = computed({ get: () => !!model.value, set: (v) => !v && (model.value = null) });

async function copy() {
  try {
    await navigator.clipboard.writeText(model.value.key);
    ElMessage.success('API key disalin');
  } catch {
    ElMessage.warning('Gagal menyalin, salin manual');
  }
}
</script>

<template>
  <el-dialog v-model="open" :title="model?.revealed ? 'Lihat API Key' : 'API Key Baru'" width="560px" :close-on-click-modal="false">
    <template v-if="model">
      <el-alert v-if="model.revealed" type="info" :closable="false" show-icon title="Akses melihat key ini tercatat di Audit Log. Jangan bagikan key di luar tim yang berwenang." />
      <el-alert v-else type="warning" :closable="false" show-icon title="Simpan key ini dengan aman. Key lengkap hanya bisa dilihat lagi oleh role yang punya izin Lihat Key." />
      <p class="label">{{ model.name }}</p>
      <div class="key-row">
        <el-input :model-value="model.key" readonly class="key" />
        <el-button type="primary" :icon="'DocumentCopy'" @click="copy">Salin</el-button>
      </div>
      <p class="hint">Kirim di header <code>mid-client-key</code> untuk setiap request ESB ke <code>/api/esb</code>.</p>
    </template>
    <template #footer>
      <el-button type="primary" @click="open = false">{{ model?.revealed ? 'Tutup' : 'Sudah Disimpan' }}</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.label {
  margin: 16px 0 6px;
  font-weight: 600;
}
.key-row {
  display: flex;
  gap: 8px;
}
.key :deep(input) {
  font-family: ui-monospace, Consolas, monospace;
  letter-spacing: 0.5px;
}
.hint {
  margin-top: 10px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
</style>
