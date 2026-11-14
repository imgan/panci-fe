<!-- Halaman CRUD generik: tabel + search/filter + form dialog + detail drawer -->
<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { ElMessage, ElMessageBox } from 'element-plus';

import { apiKeyApi, voucherApi } from '@/api';
import AdjustPointsDialog from '@/components/AdjustPointsDialog.vue';
import ApiKeyDialog from '@/components/ApiKeyDialog.vue';
import CellValue from '@/components/CellValue.vue';
import DetailDrawer from '@/components/DetailDrawer.vue';
import RelationSelect from '@/components/RelationSelect.vue';
import ResourceForm from '@/components/ResourceForm.vue';
import { useCrud } from '@/composables/useCrud';
import { resources } from '@/config/resources';
import { useAuthStore } from '@/stores/auth';

const props = defineProps({ resourceKey: { type: String, required: true } });

const auth = useAuthStore();
const router = useRouter();
const res = computed(() => resources[props.resourceKey]);
const canWrite = computed(() => auth.canWrite && !res.value.readOnly);
const { rows, loading, saving, serverErrors, query, meta, fetch, save, remove, getOne } = useCrud(res.value.endpoint);

const formOpen = ref(false);
const formRef = ref();
const editing = ref(null);
const detailOpen = ref(false);
const detail = ref(null);
const adjustOpen = ref(false);
const adjustMember = ref(null);
const newKey = ref(null);

let searchTimer;
const onSearch = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => ((query.page = 1), fetch()), 350);
};
const onFilter = () => ((query.page = 1), fetch());
const onSort = ({ prop, order }) => {
  query.sort = order ? prop : undefined;
  query.order = order === 'ascending' ? 'asc' : order === 'descending' ? 'desc' : undefined;
  fetch();
};

const recordLabel = (row) => row.title ?? row.name ?? row.fullName ?? row.code ?? row.invoice ?? `#${row.id}`;

function openCreate() {
  editing.value = null;
  serverErrors.value = [];
  formOpen.value = true;
}

async function openEdit(row) {
  serverErrors.value = [];
  editing.value = await getOne(row.id);
  formOpen.value = true;
}

async function openDetail(row) {
  if (res.value.detailRoute) return router.push({ name: res.value.detailRoute, params: { id: row.id } });
  detail.value = await getOne(row.id);
  detailOpen.value = true;
}

async function submit() {
  const payload = await formRef.value.submit();
  const result = await save(editing.value?.id, payload);
  if (!result) return;
  formOpen.value = false;
  if (result.data?.key) newKey.value = result.data;
}

// Regenerate API key: key lama langsung tidak berlaku
async function regenerate(row) {
  await ElMessageBox.confirm(`Regenerate key "${row.name}"? Key lama langsung tidak berlaku dan sistem yang memakainya harus diperbarui.`, 'Regenerate API Key', {
    type: 'warning',
    confirmButtonText: 'Regenerate',
    cancelButtonText: 'Batal',
  });
  const res = await apiKeyApi.regenerate(row.id);
  ElMessage.success('API key berhasil di-regenerate');
  newKey.value = res.data;
  fetch();
}

async function markUsed(row) {
  await voucherApi.markUsed(row.id);
  fetch();
}

function openAdjust(row) {
  adjustMember.value = row;
  adjustOpen.value = true;
}

onMounted(fetch);
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>{{ res.title }}</h1>
        <p>{{ res.subtitle }}</p>
      </div>
      <el-button v-if="canWrite" type="primary" :icon="'Plus'" @click="openCreate">Tambah {{ res.title }}</el-button>
    </div>

    <div class="card">
      <div class="toolbar">
        <el-input v-model="query.search" placeholder="Cari..." clearable :prefix-icon="'Search'" style="width: 260px" @input="onSearch" @clear="onFilter" />
        <template v-for="flt in res.filters ?? []" :key="flt.key">
          <RelationSelect
            v-if="flt.type === 'relation'"
            v-model="query.filters[flt.key]"
            :endpoint="flt.endpoint"
            :label-key="flt.labelKey"
            :sub-key="flt.subKey"
            :placeholder="flt.label"
            style="width: 200px"
            @update:model-value="onFilter"
          />
          <el-select v-else v-model="query.filters[flt.key]" :placeholder="flt.label" clearable style="width: 160px" @change="onFilter">
            <el-option v-for="o in flt.options" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </template>
        <div style="flex: 1" />
        <el-button :icon="'Refresh'" circle @click="fetch" />
      </div>

      <el-table v-loading="loading" :data="rows" stripe style="width: 100%" empty-text="Belum ada data" @sort-change="onSort">
        <el-table-column type="index" label="#" width="56" :index="(i) => (query.page - 1) * query.limit + i + 1" />
        <el-table-column
          v-for="c in res.columns"
          :key="c.key"
          :prop="c.key"
          :label="c.label"
          :width="c.width"
          :min-width="c.minWidth"
          :sortable="c.sortable ? 'custom' : false"
          show-overflow-tooltip
        >
          <template #default="{ row }"><CellValue :row="row" :col="c" /></template>
        </el-table-column>
        <el-table-column label="Aksi" fixed="right" :width="canWrite ? 230 : 90" align="center">
          <template #default="{ row }">
            <el-tooltip content="Detail"><el-button :icon="'View'" circle size="small" @click="openDetail(row)" /></el-tooltip>
            <template v-if="canWrite">
              <el-tooltip content="Edit"><el-button :icon="'Edit'" circle size="small" type="primary" plain @click="openEdit(row)" /></el-tooltip>
              <el-tooltip v-if="resourceKey === 'members'" content="Sesuaikan Poin">
                <el-button :icon="'Coin'" circle size="small" type="warning" plain @click="openAdjust(row)" />
              </el-tooltip>
              <el-tooltip v-if="resourceKey === 'vouchers' && row.status === 'ACTIVE'" content="Tandai Terpakai">
                <el-button :icon="'Check'" circle size="small" type="success" plain @click="markUsed(row)" />
              </el-tooltip>
              <el-tooltip v-if="resourceKey === 'api-keys'" content="Regenerate Key">
                <el-button :icon="'RefreshRight'" circle size="small" type="warning" plain @click="regenerate(row)" />
              </el-tooltip>
              <el-tooltip content="Hapus"><el-button :icon="'Delete'" circle size="small" type="danger" plain @click="remove(row, recordLabel(row))" /></el-tooltip>
            </template>
          </template>
        </el-table-column>
      </el-table>

      <div style="display: flex; justify-content: flex-end; margin-top: 16px">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.limit"
          :total="meta.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          background
          @current-change="fetch"
          @size-change="onFilter"
        />
      </div>
    </div>

    <el-dialog v-if="res.fields" v-model="formOpen" :title="`${editing ? 'Edit' : 'Tambah'} ${res.title}`" width="720px" destroy-on-close>
      <ResourceForm ref="formRef" :fields="res.fields" :record="editing" :server-errors="serverErrors" />
      <template #footer>
        <el-button @click="formOpen = false">Batal</el-button>
        <el-button type="primary" :loading="saving" @click="submit">Simpan</el-button>
      </template>
    </el-dialog>

    <DetailDrawer v-model="detailOpen" :title="detail ? recordLabel(detail) : 'Detail'" :record="detail" :columns="res.columns" />
    <ApiKeyDialog v-model="newKey" />
    <AdjustPointsDialog v-model="adjustOpen" :member="adjustMember" @saved="fetch" />
  </div>
</template>
