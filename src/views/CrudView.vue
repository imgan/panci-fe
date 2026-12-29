<!-- Halaman CRUD generik: tabel + search/filter + form dialog + detail drawer -->
<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { ElLoading, ElMessage, ElMessageBox } from 'element-plus';

import { apiKeyApi, challengeApi, exportApi, notificationApi, voucherApi } from '@/api';
import AdjustPointsDialog from '@/components/AdjustPointsDialog.vue';
import ApiKeyDialog from '@/components/ApiKeyDialog.vue';
import AssignMemberDialog from '@/components/AssignMemberDialog.vue';
import RedeemRewardDialog from '@/components/RedeemRewardDialog.vue';
import CellValue from '@/components/CellValue.vue';
import DetailDrawer from '@/components/DetailDrawer.vue';
import ExportDialog from '@/components/ExportDialog.vue';
import ImportExcelDialog from '@/components/ImportExcelDialog.vue';
import IssueAllProgressDialog from '@/components/IssueAllProgressDialog.vue';
import MemberCollectionDialog from '@/components/MemberCollectionDialog.vue';
import RelationSelect from '@/components/RelationSelect.vue';
import ResourceForm from '@/components/ResourceForm.vue';
import { applyFilterParams, useCrud } from '@/composables/useCrud';
import { resources } from '@/config/resources';
import { useAuthStore } from '@/stores/auth';
import { createRangeLimit, exceedsRange, lastDaysRange } from '@/utils/dateRange';
import { date as fmtDate } from '@/utils/format';

const props = defineProps({ resourceKey: { type: String, required: true } });

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const res = computed(() => resources[props.resourceKey]);

// Lebar minimum kolom agar label header (+ ikon sort) muat satu baris.
// Estimasi ~8px/karakter (header 14px bold) + padding sel 24px + ikon sort 24px.
const headerWidth = (c) => String(c.label).length * 8 + 24 + (c.sortable ? 24 : 0);
const colWidth = (c) => (c.width ? Math.max(c.width, headerWidth(c)) : undefined);
const colMinWidth = (c) => (c.width ? undefined : Math.max(c.minWidth ?? 0, headerWidth(c)));
// Tombol aksi mengikuti permission role untuk resource ini
const allowed = (action) => !res.value.readOnly && auth.can(props.resourceKey, action);
const canCreate = computed(() => !res.value.noCreate && allowed('create'));
const canUpdate = computed(() => !res.value.noEdit && allowed('update'));
const canReveal = computed(() => props.resourceKey === 'api-keys' && auth.can('api-keys', 'reveal'));
const canDelete = computed(() => allowed('delete'));
// Import Excel: resource dengan importable: true & permission create
const canImport = computed(() => !!res.value.importable && allowed('create'));
const importOpen = ref(false);
// Export Excel: resource dengan exportable: true & permission export (data pribadi, dicatat di audit log)
const canExport = computed(() => !!res.value.exportable && auth.can(props.resourceKey, 'export'));
const exporting = ref(false);
const { rows, loading, saving, serverErrors, query, meta, fetch, save, remove, getOne } = useCrud(res.value.endpoint);

const formOpen = ref(false);
const formRef = ref();
const editing = ref(null);
const detailOpen = ref(false);
const detail = ref(null);
const adjustOpen = ref(false);
const adjustMember = ref(null);
const newKey = ref(null);
const redeemReward = ref(null);
// Transaksi POS selesai tanpa member (kasir sudah close bill): admin memilih member terdaftar
const assignTx = ref(null);
const canAssign = (row) => props.resourceKey === 'esb-transactions' && row.statusId === 8 && ['NON_MEMBER', 'MEMBER_NOT_FOUND'].includes(row.processStatus) && auth.can('esb-transactions', 'update');
// E-Receipt: pintasan ke transaksi POS yang belum punya member
// Tag / Group Member: kelola anggota dari menu masing-masing
const isMemberCollection = computed(() => ['member-tags', 'member-groups'].includes(props.resourceKey));
const collectionRow = ref(null);
const collectionOpen = ref(false);
const openCollection = (row) => {
  collectionRow.value = row;
  collectionOpen.value = true;
};
const showUnassigned = computed(() => props.resourceKey === 'receipts' && auth.can('esb-transactions', 'update'));

let searchTimer;
const onSearch = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => ((query.page = 1), fetch()), 350);
};
const onFilter = () => ((query.page = 1), fetch());
// Filter rentang tanggal dengan batas hari (maxDays, mis. 90): tanggal di luar batas dinonaktifkan di picker
const rangeLimits = {};
const rangeLimit = (flt) => (rangeLimits[flt.key] ??= createRangeLimit(flt.maxDays ?? 0));
// Filter tanggal wajib (required): tidak bisa dikosongkan; rentang kelebihan dikembalikan ke default 30 hari terakhir
function onRangeChange(flt, v) {
  if (exceedsRange(v, flt.maxDays)) {
    ElMessage.warning(`Rentang ${flt.label.toLowerCase()} maksimal ${flt.maxDays} hari`);
    query.filters[flt.key] = flt.required ? lastDaysRange() : null;
  } else if (flt.required && !v) query.filters[flt.key] = lastDaysRange();
  onFilter();
}
const onSort = ({ prop, order }) => {
  // sortKey: nama field sort untuk BE bila berbeda dari key kolom (mis. tier.name -> tier)
  const col = res.value.columns.find((c) => c.key === prop);
  query.sort = order ? (col?.sortKey ?? prop) : undefined;
  // Kolom bool (Status): ASC = Aktif dulu baru Nonaktif -> balik urutan (BE sort false < true)
  const asc = col?.type === 'bool' ? 'desc' : 'asc';
  const desc = col?.type === 'bool' ? 'asc' : 'desc';
  query.order = order === 'ascending' ? asc : order === 'descending' ? desc : undefined;
  fetch();
};

const recordLabel = (row) => row.title ?? row.name ?? row.fullName ?? row.code ?? row.invoice ?? (row.method && row.path ? `${row.method} ${row.path}` : `#${row.id}`);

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

const issueJob = ref(null); // progres penerbitan voucher ke semua member

async function submit() {
  const payload = await formRef.value.submit();
  // Voucher member tanpa Member / Tag / Group = terbitkan ke semua member aktif (konfirmasi dulu)
  if (props.resourceKey === 'vouchers' && !editing.value && !payload.memberIds?.length && !payload.tagIds?.length && !payload.groupIds?.length) {
    await ElMessageBox.confirm('Member, Tag Member & Group Member kosong: voucher akan diterbitkan ke SEMUA member aktif dan push notification dikirim ke member yang memakai aplikasi. Proses ini tidak bisa dibatalkan. Lanjutkan?', 'Terbitkan ke Semua Member', {
      type: 'warning',
      confirmButtonText: 'Ya, Terbitkan ke Semua',
      cancelButtonText: 'Batal',
      modalClass: 'issue-all-overlay',
    });
    payload.allMembers = true;
    // Layar diredupkan selama server menyiapkan (validasi & hitung member), lalu pindah ke dialog progress bar
    const mask = ElLoading.service({ fullscreen: true, text: 'Menyiapkan penerbitan voucher…', background: 'rgba(0, 0, 0, 0.65)' });
    const result = await save(null, payload).finally(() => mask.close());
    if (!result) return;
    formOpen.value = false;
    issueJob.value = result.data;
    return;
  }
  const result = await save(editing.value?.id, payload);
  if (!result) return;
  formOpen.value = false;
  if (result.data?.key) newKey.value = result.data;
  // Role yang sedang dipakai diubah: muat ulang permission sendiri agar menu ikut berubah
  if (props.resourceKey === 'roles' && result.data?.id === auth.role?.id) auth.fetchMe(true);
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

// Lihat key lengkap (permission api-keys.reveal), dicatat di audit log
async function revealKey(row) {
  const res = await apiKeyApi.reveal(row.id);
  newKey.value = { ...res.data, revealed: true };
}

// Kirim ulang push notifikasi (pribadi → perangkat member, broadcast → semua member sesuai topik)
async function resendPush(row) {
  const target = row.member ? `${row.member.fullName} (${row.member.memberCode})` : 'semua member';
  await ElMessageBox.confirm(`Kirim ulang push "${row.title}" ke ${target}? Notifikasi in-app tidak diduplikasi.`, 'Kirim Ulang Push', {
    type: 'warning',
    confirmButtonText: 'Kirim Ulang',
    cancelButtonText: 'Batal',
  });
  const d = (await notificationApi.resend(row.id)).data?.pushDelivery;
  if (d?.status === 'accepted') ElMessage.success(`Push terkirim ulang ke ${d.recipients} perangkat`);
  else ElMessage.warning(`Push tidak terkirim: ${d?.reason ?? 'unknown'}`);
}

async function markUsed(row) {
  await voucherApi.markUsed(row.id);
  fetch();
}

// Parameter export = search / filter / sort tabel yang sedang aktif (semua halaman)
function exportParams() {
  const params = { search: query.search || undefined, sort: query.sort, order: query.order };
  return applyFilterParams(params, query.filters);
}
// Ringkasan filter aktif untuk popup export, mis. ["Cari: gmail", "Tier"]
function exportFilterLabels() {
  const labels = query.search ? [`Cari: ${query.search}`] : [];
  for (const f of res.value.filters ?? []) {
    const v = query.filters[f.key];
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (f.type === 'relation' && f.multiple) {
      labels.push(`${f.label} (${v.length} dipilih)`);
      continue;
    }
    if (Array.isArray(v)) {
      labels.push(`${f.label}: ${v.map(fmtDate).join(' – ')}`);
      continue;
    }
    const opt = Array.isArray(f.options) ? f.options.find((o) => String(o.value) === String(v)) : null;
    labels.push(opt ? `${f.label}: ${opt.label}` : f.label);
  }
  return labels;
}
// Resource dengan exportDialog (mis. Member): popup jumlah data & file (per 5.000 baris, > 1 file = ZIP) sebelum download
const exportOpen = ref(false);
const exportDialogParams = ref({});
const exportDialogFilters = ref([]);

// Download Excel sesuai search / filter / sort yang sedang aktif (semua halaman)
async function exportExcel() {
  if (res.value.exportDialog) {
    exportDialogParams.value = exportParams();
    exportDialogFilters.value = exportFilterLabels();
    exportOpen.value = true;
    return;
  }
  exporting.value = true;
  try {
    const params = exportParams();
    const blob = await exportApi.download(res.value.endpoint, params);
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${res.value.endpoint}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    // Response error berupa blob JSON
    let message = err?.message ?? 'Gagal export data';
    try {
      if (err instanceof Blob) message = JSON.parse(await err.text()).message;
    } catch {
      /* bukan JSON */
    }
    ElMessage.error(message);
  } finally {
    exporting.value = false;
  }
}

function openAdjust(row) {
  adjustMember.value = row;
  adjustOpen.value = true;
}

// Filter awal dari URL, mis. /challenge-progress?challengeId=3
onMounted(() => {
  for (const flt of res.value.filters ?? []) {
    const raw = route.query[flt.key];
    if (raw !== undefined && raw !== '') {
      // Filter relasi multiple dari URL: ?merchantId=1,3
      if (flt.type === 'relation' && flt.multiple) query.filters[flt.key] = String(raw).split(',').map(Number).filter((n) => n > 0);
      else query.filters[flt.key] = flt.type === 'relation' ? Number(raw) : String(raw);
    }
    // Filter tanggal wajib: default 30 hari terakhir
    if (flt.type === 'daterange' && flt.required && !query.filters[flt.key]) query.filters[flt.key] = lastDaysRange();
  }
  fetch();
});

// Challenge: hitung ulang progres semua member di periode challenge
async function recalculate(row) {
  await ElMessageBox.confirm(`Hitung ulang progres "${row.title}" dari transaksi di periode challenge? Member yang sudah mencapai target akan langsung menerima hadiah.`, 'Hitung Ulang Progres', {
    type: 'warning',
    confirmButtonText: 'Hitung Ulang',
    cancelButtonText: 'Batal',
  });
  const res = await challengeApi.recalculate(row.id);
  ElMessage.success(res.message);
  fetch();
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>{{ res.title }}</h1>
        <p>{{ res.subtitle }}</p>
      </div>
      <div>
        <el-button v-if="showUnassigned" :icon="'User'" @click="router.push({ path: '/esb-transactions', query: { processStatus: 'NON_MEMBER' } })">Transaksi Tanpa Member</el-button>
        <el-button v-if="canExport" :icon="'Download'" :loading="exporting" @click="exportExcel">Export Excel</el-button>
        <el-button v-if="canImport" :icon="'Upload'" @click="importOpen = true">Import Excel</el-button>
        <el-button v-if="canCreate" type="primary" :icon="'Plus'" @click="openCreate">Tambah {{ res.title }}</el-button>
      </div>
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
            :placeholder="flt.preload === false ? `${flt.label} (ketik untuk cari)` : flt.label"
            :preload="flt.preload !== false"
            :multiple="!!flt.multiple"
            collapse-tags
            style="width: 220px"
            @update:model-value="onFilter"
          />
          <!-- Rentang tanggal: dikirim sebagai {key}From & {key}To (YYYY-MM-DD, hari WIB) -->
          <el-date-picker
            v-else-if="flt.type === 'daterange'"
            v-model="query.filters[flt.key]"
            type="daterange"
            value-format="YYYY-MM-DD"
            format="DD MMM YYYY"
            range-separator="–"
            :start-placeholder="flt.maxDays ? `${flt.label} (maks. ${flt.maxDays} hari)` : `${flt.label} dari`"
            end-placeholder="sampai"
            :disabled-date="rangeLimit(flt).disabledDate"
            unlink-panels
            :clearable="!flt.required"
            style="width: 300px"
            @calendar-change="rangeLimit(flt).onCalendarChange"
            @visible-change="rangeLimit(flt).onVisibleChange"
            @change="(v) => onRangeChange(flt, v)"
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
          :width="colWidth(c)"
          :min-width="colMinWidth(c)"
          :sortable="c.sortable ? 'custom' : false"
          show-overflow-tooltip
        >
          <template #default="{ row }"><CellValue :row="row" :col="c" /></template>
        </el-table-column>
        <el-table-column label="Aksi" fixed="right" :width="canUpdate || canDelete || canReveal ? 230 : resourceKey === 'esb-transactions' && auth.can('esb-transactions', 'update') ? 110 : 90" align="left" class-name="col-actions" label-class-name="col-actions">
          <template #default="{ row }">
            <el-tooltip content="Detail"><el-button :icon="'View'" circle size="small" @click="openDetail(row)" /></el-tooltip>
            <el-tag v-if="row.isSystem" size="small" type="info" style="margin-left: 6px">Terkunci</el-tag>
            <template v-else-if="canUpdate">
              <el-tooltip content="Edit"><el-button :icon="'Edit'" circle size="small" type="primary" plain @click="openEdit(row)" /></el-tooltip>
              <el-tooltip v-if="resourceKey === 'members'" content="Sesuaikan Poin">
                <el-button :icon="'Coin'" circle size="small" type="warning" plain @click="openAdjust(row)" />
              </el-tooltip>
              <el-tooltip v-if="resourceKey === 'vouchers' && row.status === 'ACTIVE'" content="Tandai Terpakai">
                <el-button :icon="'Check'" circle size="small" type="success" plain @click="markUsed(row)" />
              </el-tooltip>
              <el-tooltip v-if="resourceKey === 'rewards' && row.isActive && auth.can('vouchers', 'create')" content="Tukarkan untuk Member">
                <el-button :icon="'Present'" circle size="small" type="success" plain @click="redeemReward = row" />
              </el-tooltip>
              <el-tooltip v-if="resourceKey === 'challenges'" content="Hitung Ulang Progres">
                <el-button :icon="'Refresh'" circle size="small" type="warning" plain @click="recalculate(row)" />
              </el-tooltip>
              <el-tooltip v-if="resourceKey === 'api-keys'" content="Regenerate Key">
                <el-button :icon="'RefreshRight'" circle size="small" type="warning" plain @click="regenerate(row)" />
              </el-tooltip>
            </template>
            <el-tooltip v-if="resourceKey === 'notifications' && canCreate" content="Kirim Ulang Push">
              <el-button :icon="'Promotion'" circle size="small" type="primary" plain @click="resendPush(row)" />
            </el-tooltip>
            <el-tooltip v-if="resourceKey === 'challenges' && auth.can('challenge-progress')" content="Lihat Progres Member">
              <el-button :icon="'DataLine'" circle size="small" type="success" plain @click="router.push({ path: '/challenge-progress', query: { challengeId: row.id } })" />
            </el-tooltip>
            <el-tooltip v-if="isMemberCollection" content="Anggota">
              <el-button :icon="'User'" circle size="small" type="success" plain @click="openCollection(row)" />
            </el-tooltip>
            <el-tooltip v-if="canAssign(row)" content="Tetapkan Member">
              <el-button :icon="'UserFilled'" circle size="small" type="primary" plain @click="assignTx = row" />
            </el-tooltip>
            <el-tooltip v-if="canReveal" content="Lihat Key">
              <el-button :icon="'Unlock'" circle size="small" type="info" plain @click="revealKey(row)" />
            </el-tooltip>
            <el-tooltip v-if="canDelete && !row.isSystem" content="Hapus">
              <el-button :icon="'Delete'" circle size="small" type="danger" plain @click="remove(row, recordLabel(row))" />
            </el-tooltip>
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

    <el-dialog v-if="res.fields" v-model="formOpen" :title="`${editing ? 'Edit' : 'Tambah'} ${res.title}`" width="720px" destroy-on-close :close-on-click-modal="false">
      <ResourceForm ref="formRef" :fields="res.fields" :record="editing" :server-errors="serverErrors" />
      <template #footer>
        <el-button @click="formOpen = false">Batal</el-button>
        <el-button type="primary" :loading="saving" :disabled="formRef?.invalid" @click="submit">Simpan</el-button>
      </template>
    </el-dialog>

    <DetailDrawer
      v-model="detailOpen"
      :title="detail ? recordLabel(detail) : 'Detail'"
      :record="detail"
      :columns="res.columns"
      :json-fields="res.jsonFields ?? []"
      :curl="res.curl ?? null"
      :size="res.drawerSize ?? '520px'"
    />
    <ApiKeyDialog v-model="newKey" />
    <IssueAllProgressDialog v-model="issueJob" @finished="fetch" />
    <RedeemRewardDialog v-model="redeemReward" @saved="fetch" />
    <AssignMemberDialog v-model="assignTx" @saved="fetch" />
    <AdjustPointsDialog v-model="adjustOpen" :member="adjustMember" @saved="fetch" />
    <MemberCollectionDialog v-if="isMemberCollection" v-model="collectionOpen" :endpoint="res.endpoint" :record="collectionRow" :can-edit="auth.can(resourceKey, 'update')" @changed="fetch" />
    <ExportDialog v-if="canExport && res.exportDialog" v-model="exportOpen" :endpoint="res.endpoint" :title="res.title" :params="exportDialogParams" :filter-labels="exportDialogFilters" />
    <ImportExcelDialog v-if="canImport" v-model="importOpen" :endpoint="res.endpoint" :title="res.title" :group-select="!!res.importGroups" @saved="fetch" />
  </div>
</template>
