<!-- Dialog import Excel: langkah 1 download template, langkah 2 upload file terisi; error ditampilkan per baris -->
<script setup>
import { ElMessage } from 'element-plus';
import { computed, ref, watch } from 'vue';

import { importApi } from '@/api';

const props = defineProps({
  modelValue: Boolean,
  endpoint: { type: String, required: true },
  title: { type: String, required: true },
});
const emit = defineEmits(['update:modelValue', 'saved']);

const MAX_BYTES = 5 * 1024 * 1024;
const storageKey = computed(() => `pancious_import_template_${props.endpoint}`);
const readFlag = () => {
  try {
    return localStorage.getItem(storageKey.value) === '1';
  } catch {
    return false;
  }
};

const downloaded = ref(false);
const downloading = ref(false);
const uploading = ref(false);
const file = ref(null);
const fileList = ref([]);
const errorMessage = ref('');
const errors = ref([]);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    // Template pernah didownload di browser ini → langkah upload langsung terbuka
    downloaded.value = readFlag();
    file.value = null;
    fileList.value = [];
    errorMessage.value = '';
    errors.value = [];
  },
);

// Pesan error dari response blob (download template gagal)
async function blobMessage(err) {
  try {
    if (err instanceof Blob) return JSON.parse(await err.text()).message;
  } catch {
    /* bukan JSON */
  }
  return err?.message ?? 'Gagal mendownload template';
}

async function downloadTemplate() {
  downloading.value = true;
  try {
    const blob = await importApi.template(props.endpoint);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `template-import-${props.endpoint}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    downloaded.value = true;
    try {
      localStorage.setItem(storageKey.value, '1');
    } catch {
      /* storage diblokir */
    }
  } catch (err) {
    ElMessage.error(await blobMessage(err));
  } finally {
    downloading.value = false;
  }
}

function onFileChange(uploadFile) {
  const raw = uploadFile.raw;
  errorMessage.value = '';
  errors.value = [];
  if (!/\.xlsx$/i.test(raw.name)) {
    ElMessage.error('File harus berformat .xlsx (gunakan template yang sudah didownload)');
    fileList.value = [];
    file.value = null;
    return;
  }
  if (raw.size > MAX_BYTES) {
    ElMessage.error('Ukuran file maksimal 5 MB');
    fileList.value = [];
    file.value = null;
    return;
  }
  fileList.value = [uploadFile];
  file.value = raw;
}

function onFileRemove() {
  file.value = null;
  fileList.value = [];
}

async function submit() {
  if (!file.value) return;
  uploading.value = true;
  errorMessage.value = '';
  errors.value = [];
  try {
    const res = await importApi.upload(props.endpoint, file.value);
    ElMessage.success(res.message);
    emit('saved', res.data);
    emit('update:modelValue', false);
  } catch (err) {
    errorMessage.value = err?.message ?? 'Import gagal';
    errors.value = Array.isArray(err?.errors) ? err.errors : [];
  } finally {
    uploading.value = false;
  }
}

const close = () => emit('update:modelValue', false);
</script>

<template>
  <el-dialog :model-value="modelValue" :title="`Import Excel ${title}`" width="680px" :close-on-click-modal="!uploading" @update:model-value="emit('update:modelValue', $event)">
    <div class="step">
      <div class="step-no" :class="{ done: downloaded }">
        <el-icon v-if="downloaded"><Check /></el-icon>
        <span v-else>1</span>
      </div>
      <div class="step-body">
        <div class="step-title">Download template</div>
        <p class="muted">Isi data di sheet <strong>Data</strong> mulai baris 2. Keterangan tiap kolom ada di sheet <strong>Petunjuk</strong>. Kolom bertanda * wajib diisi.</p>
        <el-button type="primary" plain :icon="'Download'" :loading="downloading" @click="downloadTemplate">Download Template</el-button>
      </div>
    </div>

    <div class="step" :class="{ disabled: !downloaded }">
      <div class="step-no">2</div>
      <div class="step-body">
        <div class="step-title">Upload file yang sudah diisi</div>
        <p class="muted">{{ downloaded ? 'Format .xlsx, maksimal 5 MB / 1.000 baris.' : 'Download template terlebih dahulu sebelum upload.' }}</p>
        <el-upload
          drag
          action="#"
          accept=".xlsx"
          :auto-upload="false"
          :limit="2"
          :file-list="fileList"
          :disabled="!downloaded || uploading"
          :on-change="onFileChange"
          :on-remove="onFileRemove"
        >
          <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
          <div class="el-upload__text">Tarik file ke sini atau <em>klik untuk memilih</em></div>
        </el-upload>
      </div>
    </div>

    <template v-if="errorMessage">
      <el-alert :title="errorMessage" type="error" :closable="false" show-icon style="margin-bottom: 12px" />
      <el-table v-if="errors.length" :data="errors" size="small" border max-height="280">
        <el-table-column prop="row" label="Baris" width="70" align="center" />
        <el-table-column prop="column" label="Kolom" width="190" show-overflow-tooltip />
        <el-table-column prop="message" label="Keterangan" min-width="240" />
      </el-table>
    </template>

    <template #footer>
      <el-button :disabled="uploading" @click="close">Batal</el-button>
      <el-button type="primary" :icon="'Upload'" :loading="uploading" :disabled="!file || !downloaded" @click="submit">Import</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.step {
  display: flex;
  gap: 14px;
  margin-bottom: 18px;
}
.step.disabled {
  opacity: 0.55;
}
.step-no {
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-weight: 600;
  color: #fff;
  background: var(--el-color-primary);
}
.step-no.done {
  background: var(--el-color-success);
}
.step-body {
  flex: 1;
  min-width: 0;
}
.step-title {
  font-weight: 600;
  margin: 3px 0 4px;
}
.step-body .muted {
  margin: 0 0 10px;
}
</style>
