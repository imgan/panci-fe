<!-- Export Data: semua export Excel CMS dalam satu halaman (export di menu masing-masing tetap ada).
     Filter tiap kartu = filter menu asalnya (search, filter tabel, rentang tanggal / filter laporan).
     Data list (Member, E-Receipt, Riwayat Poin, Voucher Member) lewat popup jumlah data (per 5.000 baris, > 1 file = ZIP);
     Laporan WhatsApp & Laporan langsung diunduh. Kartu hanya tampil bila admin punya permission export-nya.
     Rentang tanggal wajib diisi & hanya bisa sampai 3 bulan ke belakang dari hari ini (default 30 hari terakhir). -->
<script setup>
import dayjs from 'dayjs';
import { ElMessage } from 'element-plus';
import { computed, reactive, ref } from 'vue';

import { exportApi, reportApi } from '@/api';
import ExportDialog from '@/components/ExportDialog.vue';
import RelationSelect from '@/components/RelationSelect.vue';
import { applyFilterParams } from '@/composables/useCrud';
import { PROGRESS_STATUS, REPORT_SOURCES, REPORT_VOUCHER_STATUS } from '@/config/reports';
import { resources } from '@/config/resources';
import { useAuthStore } from '@/stores/auth';
import { createRangeLimit, exceedsRange, lastDaysRange } from '@/utils/dateRange';
import { date as fmtDate } from '@/utils/format';

const auth = useAuthStore();

// kind: list = popup jumlah data (/{resource}/export/info), direct = langsung unduh, report = Laporan
// list / direct: filter = filter menu asalnya (resources[resource].filters); bila menu tidak punya filter tanggal,
// ditambah rentang tanggal (dateLabel). report: fields = filter tab Laporan yang sama.
const ITEMS = [
  { key: 'members', group: 'Data', title: 'Member', desc: 'Data member, tier, poin & kontak', icon: 'User', kind: 'list', resource: 'members', dateLabel: 'Tanggal daftar' },
  { key: 'receipts', group: 'Data', title: 'E-Receipt', desc: 'Struk transaksi kasir dari POS', icon: 'Tickets', kind: 'list', resource: 'receipts' },
  { key: 'transactions', group: 'Data', title: 'Riwayat Poin', desc: 'Mutasi poin seluruh member', icon: 'Coin', kind: 'list', resource: 'transactions' },
  { key: 'vouchers', group: 'Data', title: 'Voucher Member', desc: 'Voucher yang dimiliki member & statusnya', icon: 'Ticket', kind: 'list', resource: 'vouchers', dateLabel: 'Tanggal terbit' },
  { key: 'whatsapp', group: 'Data', title: 'Laporan WhatsApp', desc: 'Status pesan WhatsApp OTP (Zenziva)', icon: 'ChatDotRound', kind: 'direct', resource: 'whatsapp-logs', dateLabel: 'Tanggal kirim', file: 'laporan-whatsapp' },
  { key: 'sales', group: 'Laporan', title: 'Penjualan per Outlet', desc: 'Omset per outlet, penjualan per menu & jenis menu', icon: 'Histogram', kind: 'report', report: 'sales', fields: ['range', 'merchantId', 'categories', 'menu'] },
  { key: 'voucher-usage', group: 'Laporan', title: 'Voucher Terpakai per Member', desc: 'Pemakaian voucher per member', icon: 'Discount', kind: 'report', report: 'voucher-usage', fields: ['range', 'merchantId', 'search'] },
  { key: 'challenge-progress', group: 'Laporan', title: 'Progres Challenge', desc: 'Progres semua member di setiap challenge', icon: 'Trophy', kind: 'report', report: 'challenge-progress', fields: ['challengeId', 'progressStatus', 'search'] },
  { key: 'audit', group: 'Laporan', title: 'Report for Audit', desc: 'Transaksi member per struk & mutasi poin (format audit)', icon: 'DocumentChecked', kind: 'report', report: 'audit', file: 'report-for-audit', fields: ['range', 'merchantId', 'search'] },
  { key: 'voucher-claims', group: 'Laporan', title: 'Voucher Di-claim', desc: 'Voucher yang diterbitkan / di-claim member', icon: 'Present', kind: 'report', report: 'voucher-claims', fields: ['range', 'source', 'voucherStatus', 'search'] },
];
const perm = (item) => (item.kind === 'report' ? 'reports' : item.resource);

const groups = computed(() =>
  ['Data', 'Laporan']
    .map((g) => ({ title: g, items: ITEMS.filter((i) => i.group === g && auth.can(perm(i), 'export')) }))
    .filter((g) => g.items.length),
);

// Data export maksimal 3 bulan ke belakang: tanggal paling awal = hari ini - 3 bulan
const BACK_MONTHS = 3;
const minDate = () => dayjs().subtract(BACK_MONTHS, 'month').startOf('day');
const minDateText = () => fmtDate(minDate().toDate());
const d = (n) => dayjs().subtract(n, 'day').toDate();
const shortcuts = [
  { text: 'Hari ini', value: () => [d(0), d(0)] },
  { text: '7 hari terakhir', value: () => [d(6), d(0)] },
  { text: '30 hari terakhir', value: () => [d(29), d(0)] },
  { text: 'Bulan ini', value: () => [dayjs().startOf('month').toDate(), d(0)] },
  { text: 'Bulan lalu', value: () => [dayjs().subtract(1, 'month').startOf('month').toDate(), dayjs().subtract(1, 'month').endOf('month').toDate()] },
  { text: '3 bulan terakhir', value: () => [minDate().toDate(), d(0)] },
];
// Tanggal setelah hari ini / sebelum 3 bulan ke belakang tidak bisa dipilih
const disabledDate = (t) => dayjs(t).isAfter(dayjs(), 'day') || dayjs(t).isBefore(minDate(), 'day');
const beforeMin = (range) => Array.isArray(range) && !!range[0] && dayjs(range[0]).isBefore(minDate(), 'day');
// Default rentang: 30 hari terakhir
const defaultRange = () => lastDaysRange();

const active = ref(null);
const pickerOpen = ref(false);
const downloading = ref(false);
const form = reactive({ search: '', filters: {}, range: null, merchantId: [], categories: [], menu: '', challengeId: null, status: null, source: null });

// Filter menu asal (list / direct), plus rentang tanggal bila menu tidak punya filter tanggal; di sini tanggal selalu wajib
const filtersOf = (item) => {
  if (!item || item.kind === 'report') return [];
  const filters = resources[item.resource]?.filters ?? [];
  const ownDate = filters.some((f) => f.type === 'daterange');
  const list = ownDate || !item.dateLabel ? filters : [{ key: 'date', label: item.dateLabel, type: 'daterange' }, ...filters];
  return list.map((f) => (f.type === 'daterange' ? { ...f, required: true } : f));
};
const menuFilters = computed(() => filtersOf(active.value));
const has = (field) => !!active.value?.fields?.includes(field);
const hasDate = computed(() => has('range') || menuFilters.value.some((f) => f.type === 'daterange'));

// Pilihan filter Laporan (outlet, jenis menu, challenge); butuh permission lihat Laporan
const reportOptions = ref({ outlets: [], challenges: [], categories: [] });
let optionsLoaded = false;
async function loadReportOptions() {
  if (optionsLoaded || !auth.can('reports')) return;
  try {
    reportOptions.value = (await reportApi.options()).data;
    optionsLoaded = true;
  } catch {
    /* tanpa pilihan: filter outlet / challenge kosong */
  }
}

function open(item) {
  active.value = item;
  // Filter tanggal (wajib): default 30 hari terakhir
  const dates = filtersOf(item).filter((f) => f.type === 'daterange');
  Object.assign(form, { search: '', filters: Object.fromEntries(dates.map((f) => [f.key, defaultRange()])), range: has('range') ? defaultRange() : null, merchantId: [], categories: [], menu: '', challengeId: null, status: null, source: null });
  if (item.kind === 'report') loadReportOptions();
  pickerOpen.value = true;
}

// Batas hari filter tanggal menu asal (mis. E-Receipt / Riwayat Poin maks. 90 hari)
const rangeLimits = {};
const rangeLimit = (flt) => (rangeLimits[flt.key] ??= createRangeLimit(flt.maxDays ?? 0));

const rangeError = computed(() => {
  const missing = menuFilters.value.find((f) => f.type === 'daterange' && f.required && !form.filters[f.key]?.length);
  if (missing) return `${missing.label} wajib diisi`;
  const old = menuFilters.value.find((f) => f.type === 'daterange' && beforeMin(form.filters[f.key]));
  if (old) return `${old.label} paling awal ${minDateText()} (maks. ${BACK_MONTHS} bulan ke belakang)`;
  const over = menuFilters.value.find((f) => exceedsRange(form.filters[f.key], f.maxDays));
  if (over) return `Rentang ${over.label.toLowerCase()} maksimal ${over.maxDays} hari`;
  if (!has('range')) return '';
  if (!form.range) return 'Pilih rentang tanggal';
  if (beforeMin(form.range)) return `Tanggal paling awal ${minDateText()} (maks. ${BACK_MONTHS} bulan ke belakang)`;
  return '';
});

const clean = (p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== undefined && v !== ''));
// Parameter export list / direct = search + filter menu (sama dengan tombol Export di menu asal)
const listParams = () => applyFilterParams(clean({ search: form.search.trim() || undefined }), form.filters);
// Parameter Laporan = filter tab Laporan (sama dengan halaman Laporan)
const reportParams = () =>
  clean({
    from: form.range?.[0],
    to: form.range?.[1],
    merchantId: form.merchantId.length ? form.merchantId.join(',') : undefined,
    categories: form.categories.length ? form.categories.join(',') : undefined,
    menu: form.menu.trim() || undefined,
    search: form.search.trim() || undefined,
    challengeId: form.challengeId,
    source: form.source,
    status: form.status,
  });

// Ringkasan filter aktif di popup jumlah data, mis. ["Cari: gmail", "Tanggal: 1 Des 2026 – 28 Des 2026", "Status: Aktif"]
function filterLabels() {
  const labels = form.search.trim() ? [`Cari: ${form.search.trim()}`] : [];
  for (const f of menuFilters.value) {
    const v = form.filters[f.key];
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (Array.isArray(v) && !v.length) continue;
    if (f.type === 'relation' && f.multiple) labels.push(`${f.label} (${v.length} dipilih)`);
    else if (Array.isArray(v)) labels.push(`${f.label}: ${v.map(fmtDate).join(' – ')}`);
    else {
      const opt = Array.isArray(f.options) ? f.options.find((o) => String(o.value) === String(v)) : null;
      labels.push(opt ? `${f.label}: ${opt.label}` : f.label);
    }
  }
  return labels.length ? labels : ['Semua data'];
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function blobMessage(err) {
  try {
    if (err instanceof Blob) return JSON.parse(await err.text()).message;
  } catch {
    /* bukan JSON */
  }
  return err?.message ?? 'Gagal export data';
}

// Popup jumlah data untuk export list
const listOpen = ref(false);
const listDialogParams = ref({});
const listDialogLabels = ref([]);

async function proceed() {
  const item = active.value;
  if (!item || rangeError.value) return;
  if (item.kind === 'list') {
    listDialogParams.value = listParams();
    listDialogLabels.value = filterLabels();
    pickerOpen.value = false;
    listOpen.value = true;
    return;
  }
  downloading.value = true;
  try {
    if (item.kind === 'direct') {
      saveBlob(await exportApi.download(resources[item.resource].endpoint, listParams()), `${item.file}-${dayjs().format('YYYYMMDD-HHmm')}.xlsx`);
    } else {
      const suffix = form.range ? `_${form.range[0]}_${form.range[1]}` : '';
      saveBlob(await reportApi.export(item.report, reportParams()), `${item.file ?? `laporan-${item.report}`}${suffix}.xlsx`);
    }
    ElMessage.success('File Excel berhasil diunduh');
    pickerOpen.value = false;
  } catch (err) {
    ElMessage.error(await blobMessage(err));
  } finally {
    downloading.value = false;
  }
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Export Data</h1>
        <p>Semua export Excel CMS di satu tempat · filter sama dengan menu masing-masing · tanggal mengikuti WIB</p>
      </div>
    </div>

    <el-empty v-if="!groups.length" description="Anda belum punya akses export data" />

    <section v-for="g in groups" :key="g.title" class="group">
      <h2>{{ g.title === 'Data' ? 'Export Data' : 'Export Laporan' }}</h2>
      <div class="grid">
        <button v-for="item in g.items" :key="item.key" type="button" class="export-card" @click="open(item)">
          <el-icon class="icon"><component :is="item.icon" /></el-icon>
          <span class="text">
            <span class="title">Export {{ item.title }}</span>
            <span class="desc">{{ item.desc }}</span>
          </span>
          <el-icon class="arrow"><ArrowRight /></el-icon>
        </button>
      </div>
    </section>

    <!-- Filter export: sama dengan menu / tab Laporan asalnya -->
    <el-dialog v-model="pickerOpen" :title="`Export ${active?.title ?? ''}`" width="520px" :close-on-click-modal="!downloading">
      <template v-if="active">
        <p class="hint">
          {{ active.desc }}. Filter lain kosong = semua data<template v-if="hasDate">; data bisa diexport sampai {{ BACK_MONTHS }} bulan ke belakang (mulai {{ minDateText() }})</template>.
        </p>
        <el-form label-position="top" class="filters" @submit.prevent>
          <!-- Data list / WhatsApp: search + filter menu asal -->
          <template v-if="active.kind !== 'report'">
            <el-form-item label="Cari">
              <el-input v-model="form.search" placeholder="Cari..." clearable :prefix-icon="'Search'" />
            </el-form-item>
            <el-form-item v-for="flt in menuFilters" :key="flt.key" :label="flt.label" :required="!!flt.required">
              <RelationSelect
                v-if="flt.type === 'relation'"
                v-model="form.filters[flt.key]"
                :endpoint="flt.endpoint"
                :label-key="flt.labelKey"
                :sub-key="flt.subKey"
                :placeholder="flt.preload === false ? `${flt.label} (ketik untuk cari)` : `Semua ${flt.label.toLowerCase()}`"
                :preload="flt.preload !== false"
                :multiple="!!flt.multiple"
                collapse-tags
                style="width: 100%"
              />
              <el-date-picker
                v-else-if="flt.type === 'daterange'"
                v-model="form.filters[flt.key]"
                type="daterange"
                value-format="YYYY-MM-DD"
                format="DD MMM YYYY"
                range-separator="s/d"
                start-placeholder="Dari"
                end-placeholder="Sampai"
                :shortcuts="shortcuts"
                :disabled-date="(t) => disabledDate(t) || rangeLimit(flt).disabledDate(t)"
                unlink-panels
                :clearable="!flt.required"
                style="width: 100%"
                @calendar-change="rangeLimit(flt).onCalendarChange"
                @visible-change="rangeLimit(flt).onVisibleChange"
              />
              <el-select v-else v-model="form.filters[flt.key]" :placeholder="`Semua ${flt.label.toLowerCase()}`" clearable style="width: 100%">
                <el-option v-for="o in flt.options" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
              <div v-if="flt.type === 'daterange'" class="field-hint">
                Wajib diisi, paling awal {{ minDateText() }}{{ flt.maxDays ? `, maksimal ${flt.maxDays} hari` : '' }}
              </div>
            </el-form-item>
          </template>

          <!-- Laporan: filter tab Laporan -->
          <template v-else>
            <el-form-item v-if="has('range')" label="Rentang tanggal" required>
              <el-date-picker
                v-model="form.range"
                type="daterange"
                unlink-panels
                range-separator="s/d"
                start-placeholder="Dari"
                end-placeholder="Sampai"
                value-format="YYYY-MM-DD"
                format="DD MMM YYYY"
                :shortcuts="shortcuts"
                :disabled-date="disabledDate"
                :clearable="false"
                style="width: 100%"
              />
              <div class="field-hint">Paling awal {{ minDateText() }} ({{ BACK_MONTHS }} bulan ke belakang)</div>
            </el-form-item>
            <el-form-item v-if="has('merchantId')" label="Outlet">
              <el-select v-model="form.merchantId" placeholder="Semua outlet" multiple collapse-tags collapse-tags-tooltip clearable filterable style="width: 100%">
                <el-option v-for="o in reportOptions.outlets" :key="o.id" :label="`${o.name} (${o.code})`" :value="o.id" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="has('categories')" label="Jenis menu">
              <el-select v-model="form.categories" placeholder="Semua jenis menu" multiple collapse-tags collapse-tags-tooltip clearable filterable style="width: 100%">
                <el-option v-for="c in reportOptions.categories" :key="c.value" :label="c.label" :value="c.value" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="has('menu')" label="Menu">
              <el-input v-model="form.menu" placeholder="Cari nama / kode menu" clearable :prefix-icon="'Search'" />
            </el-form-item>
            <el-form-item v-if="has('challengeId')" label="Challenge">
              <el-select v-model="form.challengeId" placeholder="Semua challenge" clearable filterable style="width: 100%">
                <el-option v-for="c in reportOptions.challenges" :key="c.id" :label="c.title" :value="c.id" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="has('progressStatus')" label="Status">
              <el-select v-model="form.status" placeholder="Semua status" clearable style="width: 100%">
                <el-option v-for="st in PROGRESS_STATUS" :key="st.value" :label="st.label" :value="st.value" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="has('source')" label="Sumber">
              <el-select v-model="form.source" placeholder="Semua sumber" clearable style="width: 100%">
                <el-option v-for="st in REPORT_SOURCES" :key="st.value" :label="st.label" :value="st.value" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="has('voucherStatus')" label="Status">
              <el-select v-model="form.status" placeholder="Semua status" clearable style="width: 100%">
                <el-option v-for="(v, k) in REPORT_VOUCHER_STATUS" :key="k" :label="v[0]" :value="k" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="has('search')" label="Cari">
              <el-input
                v-model="form.search"
                :placeholder="active.report === 'challenge-progress' ? 'Cari member (kode / nama / HP)' : active.report === 'audit' ? 'Cari member (kode / nama / HP / email) atau invoice' : 'Cari member / kode / nama voucher'"
                clearable
                :prefix-icon="'Search'"
              />
            </el-form-item>
          </template>
        </el-form>
        <el-alert v-if="rangeError" :title="rangeError" type="error" :closable="false" show-icon />
      </template>
      <template #footer>
        <el-button :disabled="downloading" @click="pickerOpen = false">Batal</el-button>
        <el-button type="primary" :icon="'Download'" :loading="downloading" :disabled="!!rangeError" @click="proceed">
          {{ active?.kind === 'list' ? 'Lanjut' : 'Download Excel' }}
        </el-button>
      </template>
    </el-dialog>

    <ExportDialog
      v-if="active?.kind === 'list'"
      v-model="listOpen"
      :endpoint="resources[active.resource].endpoint"
      :title="active.title"
      :params="listDialogParams"
      :filter-labels="listDialogLabels"
    />
  </div>
</template>

<style scoped>
.group {
  margin-bottom: 24px;
}
.group h2 {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 12px;
  color: var(--el-text-color-primary);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 14px;
}
.export-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  background: #fff;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 5%);
  cursor: pointer;
  text-align: left;
  font: inherit;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.export-card:hover {
  border-color: var(--el-color-primary-light-5);
  box-shadow: 0 4px 12px rgb(0 0 0 / 8%);
}
.export-card .icon {
  font-size: 22px;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  border-radius: 8px;
  padding: 9px;
  box-sizing: content-box;
}
.export-card .text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.export-card .title {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}
.export-card .desc {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 2px;
}
.export-card .arrow {
  color: var(--el-text-color-placeholder);
}
.hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin: 0 0 12px;
}
.field-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
  margin-top: 4px;
}
.filters :deep(.el-form-item) {
  margin-bottom: 12px;
}
</style>
