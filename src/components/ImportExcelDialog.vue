<!-- Dialog import Excel: download template, lalu upload file terisi; error ditampilkan per baris -->
<script setup>
import { ElMessage } from 'element-plus';
import { ref, watch } from 'vue';

import { importApi } from '@/api';
import RelationSelect from '@/components/RelationSelect.vue';

const props = defineProps({
  modelValue: Boolean,
  endpoint: { type: String, required: true },
  title: { type: String, required: true },
  // Tampilkan pilihan Group Member (import voucher & notifikasi): baris tanpa member → semua anggota group
  groupSelect: Boolean,
});
const emit = defineEmits(['update:modelValue', 'saved']);

const MAX_BYTES = 5 * 1024 * 1024;
const downloaded = ref(false);
const downloading = ref(false);
const uploading = ref(false);
const file = ref(null);
const fileList = ref([]);
const errorMessage = ref('');
const errors = ref([]);
const groupIds = ref([]);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    downloaded.value = false;
    file.value = null;
    fileList.value = [];
    errorMessage.value = '';
    errors.value = [];
    groupIds.value = [];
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
    a.download = `template-import-${props.endpoint.replace(/\//g, '-')}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    downloaded.value = true;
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
    ElMessage.error('File harus berformat .xlsx (gunakan format template)');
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
    const params = groupIds.value.length ? { groupIds: groupIds.value.join(',') } : {};
    const res = await importApi.upload(props.endpoint, file.value, params);
    // Import voucher member / notifikasi: push notification dikirim ke member di latar belakang
    const pushed = res.data?.pushQueued;
    ElMessage.success(pushed ? `${res.message}. Push notification sedang dikirim (${pushed}).` : res.message);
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

    <div v-if="groupSelect" class="step">
      <div class="step-no" :class="{ done: groupIds.length }">
        <el-icon v-if="groupIds.length"><Check /></el-icon>
        <span v-else>2</span>
      </div>
      <div class="step-body">
        <div class="step-title">Pilih Group Member <span class="muted">(opsional)</span></div>
        <p class="muted">Baris dengan kolom <strong>Kode Member / No. Telepon</strong> kosong berlaku untuk semua member aktif di group terpilih. Baris yang diisi member tetap hanya untuk member tersebut.</p>
        <RelationSelect v-model="groupIds" endpoint="member-groups" label-key="name" multiple placeholder="Pilih group (bisa lebih dari satu)" :disabled="uploading" />
      </div>
    </div>

    <div class="step">
      <div class="step-no">{{ groupSelect ? 3 : 2 }}</div>
      <div class="step-body">
        <div class="step-title">Upload file yang sudah diisi</div>
        <p class="muted">Format .xlsx sesuai template, maksimal 5 MB / 1.000 baris.</p>
        <el-upload
          drag
          action="#"
          accept=".xlsx"
          :auto-upload="false"
          :limit="2"
          :file-list="fileList"
          :disabled="uploading"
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
      <el-button type="primary" :icon="'Upload'" :loading="uploading" :disabled="!file" @click="submit">Import</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.step {
  display: flex;
  gap: 14px;
  margin-bottom: 18px;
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
