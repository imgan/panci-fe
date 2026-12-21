<!-- Anggota Tag / Group Member: lihat (cari + halaman), tambah member, keluarkan (satuan / terpilih), import Excel -->
<script setup>
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, ref, watch } from 'vue';

import { memberCollectionApi } from '@/api';
import ImportExcelDialog from '@/components/ImportExcelDialog.vue';
import RelationSelect from '@/components/RelationSelect.vue';
import { toLocalPhone } from '@/utils/format';

const props = defineProps({
  modelValue: Boolean,
  // 'member-tags' | 'member-groups'
  endpoint: { type: String, required: true },
  // Baris tag / group yang dibuka: { id, name }
  record: { type: Object, default: null },
  // Boleh tambah / keluarkan / import (permission update resource)
  canEdit: Boolean,
});
const emit = defineEmits(['update:modelValue', 'changed']);

const api = computed(() => memberCollectionApi(props.endpoint));
const kindLabel = computed(() => (props.endpoint === 'member-tags' ? 'Tag' : 'Group'));
const rows = ref([]);
const total = ref(0);
const page = ref(1);
const limit = ref(20);
const search = ref('');
const loading = ref(false);
const picked = ref([]);
const adding = ref(false);
const selected = ref([]);
const importOpen = ref(false);

async function load() {
  if (!props.record) return;
  loading.value = true;
  try {
    const res = await api.value.list(props.record.id, { page: page.value, limit: limit.value, search: search.value || undefined });
    rows.value = res.data;
    total.value = res.meta.total;
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.modelValue, props.record?.id],
  ([open]) => {
    if (!open) return;
    page.value = 1;
    search.value = '';
    picked.value = [];
    selected.value = [];
    load();
  },
);

let timer;
function onSearch() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    page.value = 1;
    load();
  }, 350);
}

function changed() {
  emit('changed');
  load();
}

async function addPicked() {
  if (!picked.value.length) return;
  adding.value = true;
  try {
    const res = await api.value.add(props.record.id, picked.value);
    const { added, alreadyMember } = res.data;
    ElMessage.success(`${added} member ditambahkan${alreadyMember ? `, ${alreadyMember} sudah menjadi anggota` : ''}`);
    picked.value = [];
    changed();
  } finally {
    adding.value = false;
  }
}

async function removeMembers(list) {
  if (!list.length) return;
  const who = list.length === 1 ? `${list[0].fullName} (${list[0].memberCode})` : `${list.length} member terpilih`;
  await ElMessageBox.confirm(`Keluarkan ${who} dari ${kindLabel.value.toLowerCase()} "${props.record.name}"? Data member tidak dihapus.`, `Keluarkan dari ${kindLabel.value}`, {
    confirmButtonText: 'Keluarkan',
    cancelButtonText: 'Batal',
    type: 'warning',
  });
  const res = await api.value.remove(props.record.id, list.map((m) => m.id));
  ElMessage.success(`${res.data.removed} member dikeluarkan`);
  selected.value = [];
  changed();
}

const close = () => emit('update:modelValue', false);
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="record ? `Anggota ${kindLabel} · ${record.name}` : 'Anggota'"
    width="920px"
    top="6vh"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="canEdit" class="add-row">
      <RelationSelect v-model="picked" endpoint="members" label-key="fullName" sub-key="memberCode" multiple :preload="false" placeholder="Ketik nama / kode / No. HP member untuk ditambahkan" class="add-select" />
      <el-button type="primary" :icon="'Plus'" :loading="adding" :disabled="!picked.length" @click="addPicked">Tambah</el-button>
      <el-button :icon="'Upload'" @click="importOpen = true">Import Excel</el-button>
    </div>

    <div class="toolbar">
      <el-input v-model="search" :prefix-icon="'Search'" placeholder="Cari anggota (nama / kode / No. HP / email)" clearable class="search" @input="onSearch" @clear="onSearch" />
      <span class="muted">Total {{ total.toLocaleString('id-ID') }} anggota</span>
      <el-button v-if="canEdit" type="danger" plain :icon="'Remove'" :disabled="!selected.length" @click="removeMembers(selected)">
        Keluarkan terpilih{{ selected.length ? ` (${selected.length})` : '' }}
      </el-button>
    </div>

    <el-table v-loading="loading" :data="rows" row-key="id" size="small" max-height="440" empty-text="Belum ada anggota" @selection-change="selected = $event">
      <el-table-column v-if="canEdit" type="selection" width="44" />
      <el-table-column prop="memberCode" label="Kode" width="130" />
      <el-table-column prop="fullName" label="Nama" min-width="170" show-overflow-tooltip />
      <el-table-column label="No. HP" width="135">
        <template #default="{ row }">{{ toLocalPhone(row.phone) || '-' }}</template>
      </el-table-column>
      <el-table-column prop="email" label="Email" min-width="170" show-overflow-tooltip>
        <template #default="{ row }">{{ row.email || '-' }}</template>
      </el-table-column>
      <el-table-column label="Tier" width="90">
        <template #default="{ row }">{{ row.tier?.name ?? '-' }}</template>
      </el-table-column>
      <el-table-column label="Status" width="110">
        <template #default="{ row }">
          <el-tag v-if="row.deletedAt" size="small" type="info">Akun dihapus</el-tag>
          <el-tag v-else size="small" :type="row.isActive ? 'success' : 'info'">{{ row.isActive ? 'Aktif' : 'Nonaktif' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="canEdit" label="Aksi" width="64" align="center" fixed="right">
        <template #default="{ row }">
          <el-tooltip :content="`Keluarkan dari ${kindLabel}`">
            <el-button :icon="'Remove'" circle size="small" type="danger" plain @click="removeMembers([row])" />
          </el-tooltip>
        </template>
      </el-table-column>
    </el-table>

    <div class="pager">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="limit"
        :total="total"
        :page-sizes="[20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        background
        @current-change="load"
        @size-change="
          page = 1;
          load();
        "
      />
    </div>

    <template #footer>
      <el-button @click="close">Tutup</el-button>
    </template>

    <ImportExcelDialog
      v-if="canEdit && record"
      v-model="importOpen"
      :endpoint="`${endpoint}/${record.id}/members`"
      :title="`Anggota ${kindLabel} ${record.name}`"
      append-to-body
      @saved="changed"
    />
  </el-dialog>
</template>

<style scoped>
.add-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.add-select {
  flex: 1;
}
.toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 10px;
}
.search {
  width: 320px;
}
.toolbar .muted {
  flex: 1;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
