<!-- Form dinamis create/edit berdasarkan definisi field resource -->
<script setup>
import { computed, reactive, ref, watch, watchEffect } from 'vue';

import { useFormValidity } from '@/composables/useFormValidity';
import { getPath, phoneError, toDateInput, toLocalPhone } from '@/utils/format';
import CurrencyInput from './CurrencyInput.vue';
import ImageUpload from './ImageUpload.vue';
import PermissionMatrix from './PermissionMatrix.vue';
import RelationSelect from './RelationSelect.vue';

const props = defineProps({
  fields: { type: Array, required: true },
  record: { type: Object, default: null },
  serverErrors: { type: Array, default: () => [] },
});

// Pilihan cepat warna latar kartu (palet aplikasi Pancious)
const COLOR_PRESETS = ['#91A9B9', '#C8A27A', '#E8B4A0', '#A3B18A', '#6D8299', '#2E2E2E', '#F4E1C1', '#D9534F'];

const formRef = ref();
// Password dirender type="text" + disamarkan via CSS: tanpa input type="password",
// password manager browser tidak menganggap form ini form login sehingga tidak
// meng-autofill email/password CMS (email autofill sempat masuk ke field tag).
const shownPassword = reactive({});
// Dimensi gambar terpasang per field image (dari ImageUpload), untuk tooltip label
const imageDims = reactive({});
const model = reactive({});
const isEdit = computed(() => !!props.record);
// createOnly = hanya saat tambah, editOnly = hanya saat edit
const editableFields = computed(() => props.fields.filter((f) => !(f.createOnly && isEdit.value) && !(f.editOnly && !isEdit.value)));
// showIf(model) menyembunyikan field secara kondisional (mis. field per tipe voucher)
const visibleFields = computed(() => editableFields.value.filter((f) => !f.showIf || f.showIf(model)));

// Label relasi awal saat edit (mis. merchantId -> merchant.name)
const relationLabel = (f) => (props.record ? getPath(props.record, `${f.key.replace(/Id$/, '')}.${f.labelKey}`) : null);

// onChange(model, value): field lain ikut diisi saat admin mengubah field ini (mis. masa berlaku ↔ tanggal).
// Tidak jalan saat form diisi ulang (reset) & tidak berantai (perubahan dari onChange tidak memicu onChange lain).
let syncing = false;
for (const f of props.fields) {
  if (!f.onChange) continue;
  watch(
    () => model[f.key],
    (v, old) => {
      if (syncing || v === old) return;
      syncing = true;
      try {
        f.onChange(model, v);
      } finally {
        syncing = false;
      }
    },
    { flush: 'sync' },
  );
}

function reset() {
  syncing = true;
  try {
    fillModel();
  } finally {
    syncing = false;
  }
  formRef.value?.clearValidate();
}

function fillModel() {
  for (const k of Object.keys(model)) delete model[k];
  for (const k of Object.keys(shownPassword)) delete shownPassword[k];
  for (const f of props.fields) {
    const raw = props.record ? props.record[f.key] : typeof f.default === 'function' ? f.default() : f.default;
    if (f.type === 'date' || f.type === 'birthdate') model[f.key] = toDateInput(raw);
    else if (f.type === 'phone') model[f.key] = toLocalPhone(raw);
    else if (f.type === 'password') model[f.key] = '';
    else if (f.type === 'permissions') model[f.key] = raw && typeof raw === 'object' ? JSON.parse(JSON.stringify(raw)) : {};
    else if (f.type === 'tag-list') model[f.key] = Array.isArray(raw) ? [...raw] : typeof raw === 'string' && raw ? raw.split(',').map((tag) => tag.trim()).filter(Boolean) : [];
    else if (f.type === 'benefits' || f.type === 'tags' || f.type === 'images' || f.multiple) model[f.key] = Array.isArray(raw) ? JSON.parse(JSON.stringify(raw)) : [];
    else model[f.key] = raw ?? (f.type === 'switch' ? false : null);
  }
}
watch(() => props.record, reset, { immediate: true });

// Opsi select boleh berupa fungsi dari isi form (mis. jenis target sesuai Main / Side challenge);
// nilai yang tidak lagi ada di opsi diganti opsi pertama
const fieldOptions = (f) => (typeof f.options === 'function' ? f.options(model) : f.options);
watchEffect(() => {
  for (const f of visibleFields.value) {
    if (f.type !== 'select' || typeof f.options !== 'function' || f.multiple) continue;
    const opts = fieldOptions(f);
    if (model[f.key] != null && opts.length && !opts.some((o) => o.value === model[f.key])) model[f.key] = opts[0].value;
  }
});

// Label boleh berupa fungsi dari isi form (mis. label target berubah sesuai jenis target)
const fieldLabel = (f) => (typeof f.label === 'function' ? f.label(model) : f.label);

// Placeholder default bila field tidak mendefinisikan sendiri: "Masukkan <label>" / "Pilih <label>".
// Keterangan dalam kurung di label dibuang (mis. "Stok (0 = tidak terbatas)" -> "Stok").
const PICK_TYPES = ['select', 'relation'];
function ph(f) {
  if (f.placeholder) return f.placeholder;
  if (f.type === 'date' || f.type === 'birthdate') return 'Pilih tanggal';
  if (f.type === 'tags' || f.type === 'tag-list') return 'Ketik lalu tekan Enter';
  if (f.type === 'currency') return '0';
  if (f.type === 'phone') return '08xxxxxxxxxx';
  const label = String(fieldLabel(f)).replace(/\s*\(.*?\)\s*/g, ' ').trim();
  return `${PICK_TYPES.includes(f.type) ? 'Pilih' : 'Masukkan'} ${label}`;
}

const rules = computed(() =>
  Object.fromEntries(
    visibleFields.value
      .map((f) => {
        const list = [];
        if (f.required || (f.requiredOnCreate && !isEdit.value)) list.push({ required: true, message: 'Wajib Diisi', trigger: ['blur', 'change'] });
        if (f.type === 'password') list.push({ validator: (_r, v, cb) => (v && String(v).length < 8 ? cb(new Error('Minimal 8 karakter')) : cb()), trigger: ['blur', 'change'] });
        if (f.type === 'phone') list.push({ validator: (_r, v, cb) => { const err = phoneError(v); return err ? cb(new Error(err)) : cb(); }, trigger: ['blur', 'change'] });
        return [f.key, list];
      })
      .filter(([, list]) => list.length),
  ),
);

// Tombol Simpan di parent: disabled sampai semua field wajib terisi & lolos validasi
const { invalid } = useFormValidity(model, rules);

const serverError = (key) => props.serverErrors.find((e) => e.field === key)?.message;

// Validasi lalu kembalikan payload bersih (string kosong -> null, password kosong dibuang)
async function submit() {
  await formRef.value.validate();
  const payload = {};
  for (const f of editableFields.value) {
    if (f.showIf && !f.showIf(model)) {
      payload[f.key] = null;
      continue;
    }
    let v = model[f.key];
    if (f.type === 'password' && !v) continue;
    if (v === '' || v === undefined) v = null;
    // emptyValue: nilai yang dikirim bila field dibiarkan kosong (mis. rating kosong -> 0)
    if (v === null && f.emptyValue !== undefined) v = f.emptyValue;
    if (f.type === 'benefits') v = (v ?? []).filter((b) => b.title);
    if (f.type === 'tag-list') v = (v ?? []).map((tag) => tag.trim()).filter(Boolean).join(', ') || null;
    if (f.type === 'images') v = (v ?? []).filter(Boolean);
    payload[f.key] = v;
  }
  return payload;
}

// Tanggal lahir tidak boleh di masa depan
const isFuture = (d) => d > new Date();

const addBenefit = (key) => model[key].push({ iconKey: 'star', title: '', subtitle: '' });

defineExpose({ submit, reset, invalid });
</script>

<template>
  <!-- autocomplete off: cegah password manager browser mengisi email/password login CMS ke form ini -->
  <el-form ref="formRef" :model="model" :rules="rules" label-position="top" class="form" autocomplete="off">
    <el-row :gutter="16">
      <el-col v-for="f in visibleFields" :key="f.key" :span="f.full || ['textarea', 'benefits', 'permissions', 'image', 'images'].includes(f.type) ? 24 : 12" :xs="24">
        <el-form-item :label="fieldLabel(f)" :prop="f.key" :error="serverError(f.key)" :class="{ 'image-field': f.type === 'image' }">
          <!-- tooltip: keterangan panjang ditaruh di ikon info, bukan placeholder (biar tidak terpotong) -->
          <!-- Field gambar: tooltip juga memuat hint format/ukuran & dimensi gambar terpasang -->
          <template v-if="f.tooltip || (f.type === 'image' && f.hint)" #label>
            <span class="label-tip">
              {{ fieldLabel(f) }}
              <el-tooltip placement="top">
                <template #content>
                  <div v-if="f.tooltip">{{ f.tooltip }}</div>
                  <template v-if="f.type === 'image'">
                    <div v-if="f.hint">{{ f.hint }}</div>
                    <div v-if="imageDims[f.key]">Gambar saat ini: {{ imageDims[f.key].w }} × {{ imageDims[f.key].h }} px</div>
                  </template>
                </template>
                <el-icon class="tip-icon"><InfoFilled /></el-icon>
              </el-tooltip>
            </span>
          </template>
          <!-- No. telepon: format sama dengan mobile (08xxxxxxxxxx). Input +62 ditolak lewat validasi. -->
          <el-input
            v-if="f.type === 'phone'"
            v-model.trim="model[f.key]"
            inputmode="numeric"
            maxlength="13"
            clearable
            autocomplete="off"
            :placeholder="ph(f)"
          />
          <el-input v-else-if="f.type === 'text'" v-model="model[f.key]" :placeholder="ph(f)" :maxlength="f.maxlength" :show-word-limit="!!f.maxlength" clearable autocomplete="off" />
          <el-input
            v-else-if="f.type === 'password'"
            v-model="model[f.key]"
            :class="{ masked: !shownPassword[f.key] }"
            autocomplete="off"
            :placeholder="ph(f)"
          >
            <template #suffix>
              <el-icon class="pw-toggle" @click="shownPassword[f.key] = !shownPassword[f.key]">
                <component :is="shownPassword[f.key] ? 'Hide' : 'View'" />
              </el-icon>
            </template>
          </el-input>
          <el-input v-else-if="f.type === 'textarea'" v-model="model[f.key]" type="textarea" :autosize="{ minRows: f.rows ?? 3, maxRows: 12 }" :placeholder="ph(f)" />
          <CurrencyInput v-else-if="f.type === 'currency' || (f.type === 'number' && f.currencyIf?.(model))" v-model="model[f.key]" :placeholder="ph(f)" />
          <el-input-number
            v-else-if="f.type === 'number'"
            v-model="model[f.key]"
            :min="f.min"
            :max="f.max"
            :step="f.step ?? 1"
            :precision="f.precision"
            controls-position="right"
            style="width: 100%"
            :placeholder="ph(f)"
          />
          <el-switch v-else-if="f.type === 'switch'" v-model="model[f.key]" />
          <el-select v-else-if="f.type === 'select'" v-model="model[f.key]" clearable :multiple="f.multiple" :placeholder="ph(f)" style="width: 100%">
            <el-option v-for="o in fieldOptions(f)" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <RelationSelect
            v-else-if="f.type === 'relation'"
            v-model="model[f.key]"
            :endpoint="f.endpoint"
            :label-key="f.labelKey"
            :sub-key="f.subKey"
            :placeholder="ph(f)"
            :initial-label="f.multiple ? null : relationLabel(f)"
            :multiple="f.multiple"
            :initial-options="f.multiple && record && f.optionsKey ? getPath(record, f.optionsKey) ?? [] : []"
          />
          <el-date-picker
            v-else-if="f.type === 'date' || f.type === 'birthdate'"
            v-model="model[f.key]"
            type="date"
            :disabled-date="f.type === 'birthdate' ? isFuture : undefined"
            :editable="f.type !== 'birthdate'"
            value-format="YYYY-MM-DD"
            format="DD MMM YYYY"
            style="width: 100%"
            :placeholder="ph(f)"
          />
          <div v-else-if="f.type === 'color'" class="color-field">
            <el-color-picker v-model="model[f.key]" :predefine="COLOR_PRESETS" />
            <el-input v-model="model[f.key]" placeholder="#91A9B9" clearable maxlength="7" style="width: 140px" />
            <small v-if="f.hint" class="muted">{{ f.hint }}</small>
          </div>
          <ImageUpload v-else-if="f.type === 'image'" v-model="model[f.key]" :folder="f.folder" :hint="f.hint" :aspect-ratio="f.aspectRatio" @dims="imageDims[f.key] = $event" />
          <div v-else-if="f.type === 'images'" class="images-field">
            <div v-for="(_img, i) in model[f.key]" :key="i" class="images-item">
              <ImageUpload v-model="model[f.key][i]" :folder="f.folder" :hint="`Foto ${i + 1}`" />
              <el-button :icon="'Delete'" circle text type="danger" @click="model[f.key].splice(i, 1)" />
            </div>
            <el-button v-if="model[f.key].length < (f.max ?? 8)" :icon="'Plus'" size="small" @click="model[f.key].push(null)">Tambah Foto</el-button>
          </div>
          <PermissionMatrix v-else-if="f.type === 'permissions'" v-model="model[f.key]" />
          <el-input-tag v-else-if="f.type === 'tags' || f.type === 'tag-list'" v-model="model[f.key]" :placeholder="ph(f)" autocomplete="off" />
          <div v-else-if="f.type === 'benefits'" class="benefits">
            <div v-for="(b, i) in model[f.key]" :key="i" class="benefit-row">
              <el-select v-model="b.iconKey" style="width: 130px">
                <el-option v-for="o in f.iconOptions" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
              <el-input v-model="b.title" placeholder="Judul benefit" />
              <el-input v-model="b.subtitle" placeholder="Keterangan" />
              <el-button :icon="'Delete'" circle text type="danger" @click="model[f.key].splice(i, 1)" />
            </div>
            <el-button :icon="'Plus'" size="small" @click="addBenefit(f.key)">Tambah Benefit</el-button>
          </div>
          <!-- Pilihan cepat (mis. Hari Pakai: Weekday / Weekend), di luar rantai v-if input di atas -->
          <div v-if="f.presets" class="presets">
            <el-button v-for="p in f.presets" :key="p.label" size="small" link type="primary" @click="model[f.key] = Array.isArray(p.value) ? [...p.value] : p.value">{{ p.label }}</el-button>
          </div>
        </el-form-item>
      </el-col>
    </el-row>
  </el-form>
</template>

<style scoped>
.benefits { width: 100%; display: flex; flex-direction: column; gap: 8px; }
.benefit-row { display: flex; gap: 8px; }
.masked :deep(input) { -webkit-text-security: disc; text-security: disc; }
.pw-toggle { cursor: pointer; }
.label-tip { display: inline-flex; align-items: center; gap: 4px; }
.tip-icon { color: var(--el-text-color-secondary); cursor: help; }
.color-field { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; width: 100%; }
.color-field .muted { color: var(--el-text-color-secondary); font-size: 12px; }
.presets { display: flex; gap: 4px; width: 100%; }
.images-field { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.images-item { display: flex; align-items: flex-start; gap: 8px; }
</style>
