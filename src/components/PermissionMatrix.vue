<!-- Matriks hak akses role: baris = menu/resource, kolom = aksi (lihat/tambah/ubah/hapus/lihat key) -->
<script setup>
import { computed, onMounted, ref } from 'vue';

import { roleApi } from '@/api';

const model = defineModel({ type: Object, default: () => ({}) });
// readonly = tampilan saja (detail role); full = role sistem (Super Admin) yang otomatis punya semua aksi
const props = defineProps({ readonly: Boolean, full: Boolean });
const catalog = ref([]);
const loading = ref(false);
const ACTIONS = [
  { key: 'view', label: 'Lihat' },
  { key: 'create', label: 'Tambah' },
  { key: 'update', label: 'Ubah' },
  { key: 'delete', label: 'Hapus' },
  { key: 'reveal', label: 'Lihat Key' },
  { key: 'export', label: 'Export' },
];

const rows = computed(() => catalog.value.map((p, i) => ({ ...p, groupStart: i === 0 || catalog.value[i - 1].group !== p.group })));
const acts = (key) => (props.full ? catalog.value.find((p) => p.key === key)?.actions : model.value?.[key]) ?? [];
const has = (key, action) => acts(key).includes(action);

// Set ulang aksi resource; aksi tulis otomatis menyertakan "view", hapus "view" mencabut semuanya
function setActs(p, list) {
  const next = { ...(model.value ?? {}) };
  let final = p.actions.filter((a) => list.includes(a));
  if (final.some((a) => a !== 'view') && !final.includes('view')) final = ['view', ...final];
  if (final.length) next[p.key] = final;
  else delete next[p.key];
  model.value = next;
}

function toggle(p, action, checked) {
  if (action === 'view' && !checked) return setActs(p, []);
  setActs(p, checked ? [...acts(p.key), action] : acts(p.key).filter((a) => a !== action));
}

const allOn = (p) => p.actions.every((a) => has(p.key, a));
const someOn = (p) => acts(p.key).length > 0 && !allOn(p);
const toggleRow = (p, checked) => setActs(p, checked ? p.actions : []);
const setAll = (on) => (model.value = on ? Object.fromEntries(catalog.value.map((p) => [p.key, [...p.actions]])) : {});
const setViewOnly = () => (model.value = Object.fromEntries(catalog.value.map((p) => [p.key, ['view']])));

onMounted(async () => {
  loading.value = true;
  try {
    catalog.value = (await roleApi.catalog()).data;
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div v-loading="loading" class="matrix">
    <el-alert v-if="full" type="success" :closable="false" show-icon title="Role sistem: otomatis memiliki semua akses, termasuk Lihat Key, dan tidak bisa diubah." style="margin-bottom: 10px" />
    <div v-if="!readonly" class="quick">
      <el-button size="small" @click="setAll(true)">Centang semua</el-button>
      <el-button size="small" @click="setViewOnly">Lihat saja (read-only)</el-button>
      <el-button size="small" @click="setAll(false)">Kosongkan</el-button>
    </div>
    <table>
      <thead>
        <tr>
          <th class="menu">Menu</th>
          <th v-if="!readonly" class="all">Semua</th>
          <th v-for="a in ACTIONS" :key="a.key">{{ a.label }}</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="p in rows" :key="p.key">
          <tr v-if="p.groupStart" class="group">
            <td :colspan="ACTIONS.length + (readonly ? 1 : 2)">{{ p.group }}</td>
          </tr>
          <tr>
            <td class="menu">
              {{ p.label }}
              <el-tooltip v-if="p.note" :content="p.note"><el-icon class="note"><InfoFilled /></el-icon></el-tooltip>
            </td>
            <td v-if="!readonly" class="all"><el-checkbox :model-value="allOn(p)" :indeterminate="someOn(p)" @change="toggleRow(p, $event)" /></td>
            <td v-for="a in ACTIONS" :key="a.key">
              <el-checkbox v-if="p.actions.includes(a.key)" :model-value="has(p.key, a.key)" :disabled="readonly" @change="toggle(p, a.key, $event)" />
              <span v-else class="na">–</span>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.matrix {
  width: 100%;
}
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
th,
td {
  border-bottom: 1px solid var(--el-border-color-lighter);
  padding: 4px 8px;
  text-align: center;
}
th {
  background: var(--el-fill-color-light);
  font-weight: 600;
}
.menu {
  text-align: left;
}
.all {
  width: 70px;
}
.group td {
  background: var(--el-fill-color-lighter);
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 600;
  text-align: left;
  text-transform: uppercase;
}
.note {
  margin-left: 4px;
  color: var(--el-text-color-secondary);
  vertical-align: middle;
}
.na {
  color: var(--el-text-color-placeholder);
}
</style>
