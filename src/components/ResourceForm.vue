<!-- Form dinamis create/edit berdasarkan definisi field resource -->
<script setup>
import { computed, reactive, ref, watch } from 'vue';

import { getPath, toDateInput } from '@/utils/format';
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
// meng-autofill email/password CMS (email autofill sempat masuk jadi tag Preferensi Makanan).
const shownPassword = reactive({});
const model = reactive({});
const isEdit = computed(() => !!props.record);
// createOnly = hanya saat tambah, editOnly = hanya saat edit
const editableFields = computed(() => props.fields.filter((f) => !(f.createOnly && isEdit.value) && !(f.editOnly && !isEdit.value)));
// showIf(model) menyembunyikan field secara kondisional (mis. field per tipe voucher)
const visibleFields = computed(() => editableFields.value.filter((f) => !f.showIf || f.showIf(model)));

// Label relasi awal saat edit (mis. merchantId -> merchant.name)
const relationLabel = (f) => (props.record ? getPath(props.record, `${f.key.replace(/Id$/, '')}.${f.labelKey}`) : null);

function reset() {
  for (const k of Object.keys(model)) delete model[k];
  for (const k of Object.keys(shownPassword)) delete shownPassword[k];
  for (const f of props.fields) {
    const raw = props.record ? props.record[f.key] : typeof f.default === 'function' ? f.default() : f.default;
    if (f.type === 'date' || f.type === 'birthdate') model[f.key] = toDateInput(raw);
    else if (f.type === 'password') model[f.key] = '';
    else if (f.type === 'permissions') model[f.key] = raw && typeof raw === 'object' ? JSON.parse(JSON.stringify(raw)) : {};
    else if (f.type === 'tag-list') model[f.key] = Array.isArray(raw) ? [...raw] : typeof raw === 'string' && raw ? raw.split(',').map((tag) => tag.trim()).filter(Boolean) : [];
    else if (f.type === 'benefits' || f.type === 'tags') model[f.key] = Array.isArray(raw) ? JSON.parse(JSON.stringify(raw)) : [];
    else model[f.key] = raw ?? (f.type === 'switch' ? false : null);
  }
  formRef.value?.clearValidate();
}
watch(() => props.record, reset, { immediate: true });

// Label boleh berupa fungsi dari isi form (mis. label target berubah sesuai jenis target)
const fieldLabel = (f) => (typeof f.label === 'function' ? f.label(model) : f.label);

const rules = computed(() =>
  Object.fromEntries(
    visibleFields.value
      .filter((f) => f.required || (f.requiredOnCreate && !isEdit.value))
      .map((f) => [f.key, [{ required: true, message: `${fieldLabel(f)} wajib diisi`, trigger: ['blur', 'change'] }]]),
  ),
);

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
    if (f.type === 'benefits') v = (v ?? []).filter((b) => b.title);
    if (f.type === 'tag-list') v = (v ?? []).map((tag) => tag.trim()).filter(Boolean).join(', ') || null;
    payload[f.key] = v;
  }
  return payload;
}

// Tanggal lahir tidak boleh di masa depan
const isFuture = (d) => d > new Date();

const addBenefit = (key) => model[key].push({ iconKey: 'star', title: '', subtitle: '' });

defineExpose({ submit, reset });
</script>

<template>
  <!-- autocomplete off: cegah password manager browser mengisi email/password login CMS ke form ini -->
  <el-form ref="formRef" :model="model" :rules="rules" label-position="top" class="form" autocomplete="off">
    <el-row :gutter="16">
      <el-col v-for="f in visibleFields" :key="f.key" :span="f.full || ['textarea', 'benefits', 'permissions', 'image'].includes(f.type) ? 24 : 12" :xs="24">
        <el-form-item :label="fieldLabel(f)" :prop="f.key" :error="serverError(f.key)">
          <el-input v-if="f.type === 'text'" v-model="model[f.key]" :placeholder="f.placeholder" clearable autocomplete="off" />
          <el-input
            v-else-if="f.type === 'password'"
            v-model="model[f.key]"
            :class="{ masked: !shownPassword[f.key] }"
            autocomplete="off"
            :placeholder="f.placeholder"
          >
            <template #suffix>
              <el-icon class="pw-toggle" @click="shownPassword[f.key] = !shownPassword[f.key]">
                <component :is="shownPassword[f.key] ? 'Hide' : 'View'" />
              </el-icon>
            </template>
          </el-input>
          <el-input v-else-if="f.type === 'textarea'" v-model="model[f.key]" type="textarea" :autosize="{ minRows: f.rows ?? 3, maxRows: 12 }" :placeholder="f.placeholder" />
          <CurrencyInput v-else-if="f.type === 'currency' || (f.type === 'number' && f.currencyIf?.(model))" v-model="model[f.key]" :placeholder="f.placeholder ?? '0'" />
          <el-input-number
            v-else-if="f.type === 'number'"
            v-model="model[f.key]"
            :min="f.min"
            :max="f.max"
            :step="f.step ?? 1"
            :precision="f.precision"
            controls-position="right"
            style="width: 100%"
            :placeholder="f.placeholder"
          />
          <el-switch v-else-if="f.type === 'switch'" v-model="model[f.key]" />
          <el-select v-else-if="f.type === 'select'" v-model="model[f.key]" clearable :placeholder="f.placeholder ?? 'Pilih...'" style="width: 100%">
            <el-option v-for="o in f.options" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <RelationSelect
            v-else-if="f.type === 'relation'"
            v-model="model[f.key]"
            :endpoint="f.endpoint"
            :label-key="f.labelKey"
            :sub-key="f.subKey"
            :placeholder="f.placeholder"
            :initial-label="relationLabel(f)"
          />
          <el-date-picker
            v-else-if="f.type === 'date' || f.type === 'birthdate'"
            v-model="model[f.key]"
            type="date"
            :disabled-date="f.type === 'birthdate' ? isFuture : undefined"
            value-format="YYYY-MM-DD"
            format="DD MMM YYYY"
            style="width: 100%"
            :placeholder="f.placeholder ?? 'Pilih tanggal'"
          />
          <div v-else-if="f.type === 'color'" class="color-field">
            <el-color-picker v-model="model[f.key]" :predefine="COLOR_PRESETS" />
            <el-input v-model="model[f.key]" placeholder="#91A9B9" clearable maxlength="7" style="width: 140px" />
            <small v-if="f.hint" class="muted">{{ f.hint }}</small>
          </div>
          <ImageUpload v-else-if="f.type === 'image'" v-model="model[f.key]" :folder="f.folder" :hint="f.hint" />
          <PermissionMatrix v-else-if="f.type === 'permissions'" v-model="model[f.key]" />
          <el-input-tag v-else-if="f.type === 'tags' || f.type === 'tag-list'" v-model="model[f.key]" :placeholder="f.placeholder ?? 'Ketik lalu Enter'" autocomplete="off" />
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
.color-field { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; width: 100%; }
.color-field .muted { color: var(--el-text-color-secondary); font-size: 12px; }
</style>
