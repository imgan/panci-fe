<!-- Select remote untuk field relasi (merchant, member, tier) dengan pencarian -->
<script setup>
import { onMounted, ref, watch } from 'vue';

import { resourceApi } from '@/api';

const props = defineProps({
  modelValue: { type: [Number, String], default: null },
  endpoint: { type: String, required: true },
  labelKey: { type: String, default: 'name' },
  subKey: { type: String, default: null },
  placeholder: { type: String, default: 'Pilih...' },
  initialLabel: { type: String, default: null },
});
const emit = defineEmits(['update:modelValue']);

const options = ref([]);
const loading = ref(false);
const api = resourceApi(props.endpoint);

async function search(q = '') {
  loading.value = true;
  try {
    const res = await api.list({ search: q, limit: 20 });
    options.value = res.data;
    ensureSelected();
  } finally {
    loading.value = false;
  }
}

// Pastikan nilai terpilih tetap punya label walau tidak ada di hasil pencarian (mis. filter dari URL)
async function ensureSelected() {
  const id = props.modelValue == null || props.modelValue === '' ? null : Number(props.modelValue);
  if (!id || options.value.some((o) => o.id === id && !o._placeholder)) return;
  if (!options.value.some((o) => o.id === id)) options.value.unshift({ id, [props.labelKey]: props.initialLabel ?? `#${id}`, _placeholder: true });
  if (props.initialLabel) return;
  try {
    const item = (await api.get(id)).data;
    options.value = options.value.map((o) => (o.id === id ? item : o));
  } catch {
    // biarkan label sementara bila data tidak bisa diambil
  }
}

const label = (o) => (props.subKey && o[props.subKey] ? `${o[props.labelKey]} · ${o[props.subKey]}` : o[props.labelKey]);

watch(() => props.modelValue, ensureSelected);
onMounted(() => search());
</script>

<template>
  <el-select
    :model-value="modelValue == null || modelValue === '' ? null : Number(modelValue)"
    filterable
    remote
    clearable
    :remote-method="search"
    :loading="loading"
    :placeholder="placeholder"
    style="width: 100%"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  >
    <el-option v-for="o in options" :key="`${o.id}-${label(o)}`" :label="label(o)" :value="o.id" />
  </el-select>
</template>
