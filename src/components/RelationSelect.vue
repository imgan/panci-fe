<!-- Select remote untuk field relasi (merchant, member, tier) dengan pencarian; multiple = pilih banyak (array id) -->
<script setup>
import { computed, onMounted, ref, watch } from 'vue';

import { resourceApi } from '@/api';

const props = defineProps({
  modelValue: { type: [Number, String, Array], default: null },
  endpoint: { type: String, required: true },
  labelKey: { type: String, default: 'name' },
  subKey: { type: String, default: null },
  placeholder: { type: String, default: 'Pilih...' },
  initialLabel: { type: String, default: null },
  // Mode multiple: data awal terpilih [{ id, [labelKey] }] agar label langsung tampil saat edit
  multiple: { type: Boolean, default: false },
  // Mode multiple di filter tabel: tag terpilih diringkas (+N) agar lebar filter tetap
  collapseTags: { type: Boolean, default: false },
  initialOptions: { type: Array, default: () => [] },
  // false = tidak memuat daftar rekomendasi di awal; data baru dicari saat admin mengetik (untuk data besar, mis. member)
  preload: { type: Boolean, default: true },
});
const emit = defineEmits(['update:modelValue']);

const options = ref([]);
const loading = ref(false);
const api = resourceApi(props.endpoint);

const toId = (v) => (v == null || v === '' ? null : Number(v));
const selectedIds = computed(() => (props.multiple ? (props.modelValue ?? []).map(toId).filter(Boolean) : [toId(props.modelValue)].filter(Boolean)));

async function search(q = '') {
  // Mode tanpa rekomendasi: kata kunci kosong tidak memuat daftar, cukup sisakan opsi terpilih
  if (!props.preload && !q.trim()) {
    options.value = options.value.filter((o) => selectedIds.value.includes(o.id));
    return;
  }
  loading.value = true;
  try {
    const res = await api.list({ search: q, limit: 20 });
    // Opsi terpilih tetap disimpan agar label tag tidak hilang saat hasil pencarian berubah
    const keep = options.value.filter((o) => selectedIds.value.includes(o.id) && !res.data.some((r) => r.id === o.id));
    options.value = [...keep, ...res.data];
    ensureSelected();
  } finally {
    loading.value = false;
  }
}

// Pastikan nilai terpilih tetap punya label walau tidak ada di hasil pencarian (mis. filter dari URL / data edit)
async function ensureSelected() {
  for (const id of selectedIds.value) {
    if (options.value.some((o) => o.id === id && !o._placeholder)) continue;
    const known = props.multiple ? props.initialOptions.find((o) => o.id === id) : props.initialLabel ? { id, [props.labelKey]: props.initialLabel } : null;
    if (known) {
      options.value = [known, ...options.value.filter((o) => o.id !== id)];
      continue;
    }
    if (!options.value.some((o) => o.id === id)) options.value.unshift({ id, [props.labelKey]: `#${id}`, _placeholder: true });
    try {
      const item = (await api.get(id)).data;
      options.value = options.value.map((o) => (o.id === id ? item : o));
    } catch {
      // biarkan label sementara bila data tidak bisa diambil
    }
  }
}

const label = (o) => (props.subKey && o[props.subKey] ? `${o[props.labelKey]} · ${o[props.subKey]}` : o[props.labelKey]);

const value = computed(() => (props.multiple ? selectedIds.value : selectedIds.value[0] ?? null));
const onChange = (v) => emit('update:modelValue', props.multiple ? v ?? [] : v ?? null);

watch(() => props.modelValue, ensureSelected, { deep: true });
onMounted(() => (props.preload ? search() : ensureSelected()));
</script>

<template>
  <el-select
    :model-value="value"
    filterable
    remote
    clearable
    :multiple="multiple"
    :collapse-tags="multiple && collapseTags"
    :collapse-tags-tooltip="multiple && collapseTags"
    :reserve-keyword="false"
    :remote-method="search"
    :loading="loading"
    :placeholder="placeholder"
    :no-data-text="preload ? undefined : 'Ketik untuk mencari'"
    style="width: 100%"
    @update:model-value="onChange"
  >
    <el-option v-for="o in options" :key="`${o.id}-${label(o)}`" :label="label(o)" :value="o.id" />
  </el-select>
</template>
