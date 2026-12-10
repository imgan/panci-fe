<!-- Upload gambar ke storage BE (S3 / lokal): pratinjau, ganti, hapus; v-model berisi URL gambar (https://... S3, atau /api/uploads/... lokal) -->
<script setup>
import { ElMessage, useFormItem } from 'element-plus';
import { computed, ref, watch } from 'vue';

import { uploadApi } from '@/api';
import { assetUrl } from '@/api/http';

const props = defineProps({
  folder: { type: String, default: 'vouchers' },
  hint: { type: String, default: 'PNG / JPG / WEBP, maks. 2 MB' },
  aspectRatio: { type: String, default: '16 / 9' },
});
const model = defineModel({ type: String, default: null });
// dims: dimensi asli gambar terpasang (px) untuk tooltip di label form, null bila belum ada / gagal dimuat
const emit = defineEmits(['dims']);
const input = ref();
const uploading = ref(false);
const broken = ref(false);
watch(model, () => emit('dims', null));
const onLoad = (e) => emit('dims', { w: e.target.naturalWidth, h: e.target.naturalHeight });

// Re-validasi field form (mis. 'Wajib Diisi') setiap gambar diupload / dihapus
const { formItem } = useFormItem();
watch(model, () => formItem?.validate('change').catch(() => {}));
const invalid = computed(() => formItem?.validateState === 'error');

const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX = 2 * 1024 * 1024;

async function onPick(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  if (!TYPES.includes(file.type)) return ElMessage.warning('Format gambar harus PNG, JPG, atau WEBP');
  if (file.size > MAX) return ElMessage.warning('Ukuran gambar maksimal 2 MB');
  if (props.aspectRatio === '1 / 1') {
    try {
      const bitmap = await createImageBitmap(file);
      const square = bitmap.width === bitmap.height;
      bitmap.close();
      if (!square) return ElMessage.warning('Ukuran gambar harus rasio 1:1 (persegi)');
    } catch {
      return ElMessage.warning('Gambar tidak dapat dibaca');
    }
  }
  uploading.value = true;
  try {
    const res = await uploadApi.image(file, props.folder);
    model.value = res.data.path;
    broken.value = false;
    ElMessage.success('Gambar berhasil diupload');
  } finally {
    uploading.value = false;
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(assetUrl(model.value));
    ElMessage.success('Link gambar disalin');
  } catch {
    ElMessage.warning('Gagal menyalin link');
  }
}
</script>

<template>
  <div class="image-upload" :class="{ invalid }">
    <div v-if="model" class="preview">
      <img v-if="!broken" :src="assetUrl(model)" alt="Pratinjau gambar" @load="onLoad" @error="broken = true" />
      <div v-else class="broken"><el-icon><Picture /></el-icon><span>Gambar tidak bisa dimuat</span></div>
    </div>
    <div v-else class="empty" @click="input.click()">
      <el-icon size="28"><UploadFilled /></el-icon>
      <span>Klik untuk upload gambar</span>
          <small>{{ hint }}</small>
    </div>

    <!-- Pesan validasi tampil di antara kotak gambar & tombol upload (pesan bawaan form-item disembunyikan) -->
    <div v-if="invalid" class="error">{{ formItem.validateMessage }}</div>

    <div class="actions">
      <el-button size="small" :icon="'Upload'" :loading="uploading" @click="input.click()">{{ model ? 'Ganti Gambar' : 'Upload Gambar' }}</el-button>
      <template v-if="model">
        <el-button size="small" :icon="'DocumentCopy'" @click="copyLink">Salin Link</el-button>
        <el-button size="small" type="danger" plain :icon="'Delete'" @click="model = null">Hapus</el-button>
      </template>
    </div>
    <el-input v-if="model" :model-value="model" readonly size="small" class="link" />
    <input ref="input" type="file" accept="image/png,image/jpeg,image/webp" hidden @change="onPick" />
  </div>
</template>

<style scoped>
.image-upload {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}
.preview,
.empty {
  width: 100%;
  max-width: 420px;
  aspect-ratio: v-bind(aspectRatio);
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--el-border-color);
  background: var(--el-fill-color-lighter);
}
.preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.empty,
.broken {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 100%;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.empty {
  border-style: dashed;
  cursor: pointer;
}
.empty:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.actions .el-button + .el-button {
  margin-left: 0;
}
.link {
  max-width: 420px;
}
.error {
  color: var(--el-color-danger);
  font-size: 12px;
  line-height: 1;
}
/* Wajib diisi tapi kosong: kotak upload merah */
.invalid .empty,
.invalid .empty:hover {
  border-color: var(--el-color-danger);
  color: var(--el-color-danger);
  background: var(--el-color-danger-light-9);
}
</style>
