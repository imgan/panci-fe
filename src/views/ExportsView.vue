<!-- Export Data: semua export Excel CMS dalam satu halaman (export di menu masing-masing tetap ada).
     Data list (Member, E-Receipt, Riwayat Poin, Voucher Member) lewat popup jumlah data (per 5.000 baris, > 1 file = ZIP);
     Laporan WhatsApp & Laporan langsung diunduh. Kartu hanya tampil bila admin punya permission export-nya. -->
<script setup>
import dayjs from 'dayjs';
import { ElMessage } from 'element-plus';
import { computed, ref } from 'vue';

import { exportApi, reportApi } from '@/api';
import ExportDialog from '@/components/ExportDialog.vue';
import { useAuthStore } from '@/stores/auth';
import { date as fmtDate } from '@/utils/format';

const auth = useAuthStore();

// kind: list = popup jumlah data (endpoint /{resource}/export/info), direct = langsung unduh, report = Laporan (from / to)
// dateRequired: laporan butuh rentang tanggal (default bulan ini); lainnya opsional (kosong = semua data)
const ITEMS = [
  { key: 'members', group: 'Data', title: 'Member', desc: 'Data member, tier, poin & kontak', icon: 'User', kind: 'list', endpoint: 'members', perm: 'members', dateLabel: 'Tanggal daftar' },
  { key: 'receipts', group: 'Data', title: 'E-Receipt', desc: 'Struk transaksi kasir dari POS', icon: 'Tickets', kind: 'list', endpoint: 'receipts', perm: 'receipts', dateLabel: 'Tanggal transaksi' },
  { key: 'transactions', group: 'Data', title: 'Riwayat Poin', desc: 'Mutasi poin seluruh member', icon: 'Coin', kind: 'list', endpoint: 'transactions', perm: 'transactions', dateLabel: 'Tanggal mutasi' },
  { key: 'vouchers', group: 'Data', title: 'Voucher Member', desc: 'Voucher yang dimiliki member & statusnya', icon: 'Ticket', kind: 'list', endpoint: 'vouchers', perm: 'vouchers', dateLabel: 'Tanggal terbit' },
  { key: 'whatsapp', group: 'Data', title: 'Laporan WhatsApp', desc: 'Status pesan WhatsApp OTP (Zenziva)', icon: 'ChatDotRound', kind: 'direct', endpoint: 'whatsapp-logs', perm: 'whatsapp-logs', dateLabel: 'Tanggal kirim', file: 'laporan-whatsapp' },
  { key: 'sales', group: 'Laporan', title: 'Penjualan Outlet & Menu', desc: 'Omset per outlet, penjualan per menu & jenis menu', icon: 'Histogram', kind: 'report', report: 'sales', perm: 'reports', dateLabel: 'Tanggal transaksi', dateRequired: true },
  { key: 'voucher-usage', group: 'Laporan', title: 'Voucher Terpakai per Member', desc: 'Pemakaian voucher per member', icon: 'Discount', kind: 'report', report: 'voucher-usage', perm: 'reports', dateLabel: 'Tanggal pakai', dateRequired: true },
  { key: 'voucher-claims', group: 'Laporan', title: 'Voucher Di-claim', desc: 'Voucher yang diterbitkan / di-claim member', icon: 'Present', kind: 'report', report: 'voucher-claims', perm: 'reports', dateLabel: 'Tanggal claim', dateRequired: true },
  { key: 'challenge-progress', group: 'Laporan', title: 'Progres Challenge', desc: 'Progres semua member di setiap challenge', icon: 'Trophy', kind: 'report', report: 'challenge-progress', perm: 'reports' },
];

const groups = computed(() =>
  ['Data', 'Laporan']
    .map((g) => ({ title: g, items: ITEMS.filter((i) => i.group === g && auth.can(i.perm, 'export')) }))
    .filter((g) => g.items.length),
);

const thisMonth = () => [dayjs().startOf('month').format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')];
const shortcuts = [
  { text: 'Hari ini', value: () => [new Date(), new Date()] },
  { text: '7 hari terakhir', value: () => [dayjs().subtract(6, 'day').toDate(), new Date()] },
  { text: 'Bulan ini', value: () => [dayjs().startOf('month').toDate(), new Date()] },
  { text: 'Bulan lalu', value: () => [dayjs().subtract(1, 'month').startOf('month').toDate(), dayjs().subtract(1, 'month').endOf('month').toDate()] },
  { text: '30 hari terakhir', value: () => [dayjs().subtract(29, 'day').toDate(), new Date()] },
];

const active = ref(null);
const range = ref(null);
const pickerOpen = ref(false);
const downloading = ref(false);

// Popup jumlah data untuk export list
const listOpen = ref(false);
const listParams = ref({});
const listLabels = ref([]);

function open(item) {
  active.value = item;
  range.value = item.dateRequired ? thisMonth() : null;
  pickerOpen.value = true;
}

const rangeDays = computed(() => (range.value ? dayjs(range.value[1]).diff(dayjs(range.value[0]), 'day') + 1 : 0));
const rangeError = computed(() => {
  if (active.value?.dateRequired && !range.value) return 'Pilih rentang tanggal';
  if (active.value?.kind === 'report' && rangeDays.value > 366) return 'Rentang tanggal laporan maksimal 366 hari';
  return '';
});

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

async function proceed() {
  const item = active.value;
  if (!item || rangeError.value) return;
  const [from, to] = range.value ?? [];
  const suffix = range.value ? `_${from}_${to}` : `_${dayjs().format('YYYYMMDD-HHmm')}`;

  if (item.kind === 'list') {
    listParams.value = range.value ? { dateFrom: from, dateTo: to } : {};
    listLabels.value = range.value ? [`${item.dateLabel}: ${fmtDate(from)} – ${fmtDate(to)}`] : ['Semua data'];
    pickerOpen.value = false;
    listOpen.value = true;
    return;
  }

  downloading.value = true;
  try {
    if (item.kind === 'direct') {
      saveBlob(await exportApi.download(item.endpoint, range.value ? { dateFrom: from, dateTo: to } : {}), `${item.file}${suffix}.xlsx`);
    } else {
      saveBlob(await reportApi.export(item.report, range.value ? { from, to } : {}), `laporan-${item.report}${suffix}.xlsx`);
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
        <p>Semua export Excel CMS di satu tempat · tanggal mengikuti WIB</p>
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

    <!-- Pilih rentang tanggal -->
    <el-dialog v-model="pickerOpen" :title="`Export ${active?.title ?? ''}`" width="460px" :close-on-click-modal="!downloading">
      <template v-if="active">
        <p class="hint">{{ active.desc }}.</p>
        <template v-if="active.dateLabel">
          <div class="label">{{ active.dateLabel }}{{ active.dateRequired ? '' : ' (opsional)' }}</div>
          <el-date-picker
            v-model="range"
            type="daterange"
            unlink-panels
            range-separator="s/d"
            start-placeholder="Dari"
            end-placeholder="Sampai"
            value-format="YYYY-MM-DD"
            format="DD MMM YYYY"
            :shortcuts="shortcuts"
            :clearable="!active.dateRequired"
            style="width: 100%"
          />
          <p class="hint">{{ active.dateRequired ? 'Maksimal 366 hari.' : 'Kosongkan untuk export semua data.' }}</p>
        </template>
        <p v-else class="hint">Export semua data.</p>
        <el-alert v-if="rangeError && range !== null" :title="rangeError" type="error" :closable="false" show-icon />
      </template>
      <template #footer>
        <el-button :disabled="downloading" @click="pickerOpen = false">Batal</el-button>
        <el-button type="primary" :icon="'Download'" :loading="downloading" :disabled="!!rangeError" @click="proceed">
          {{ active?.kind === 'list' ? 'Lanjut' : 'Download Excel' }}
        </el-button>
      </template>
    </el-dialog>

    <ExportDialog v-if="active?.kind === 'list'" v-model="listOpen" :endpoint="active.endpoint" :title="active.title" :params="listParams" :filter-labels="listLabels" />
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
.label {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
}
.hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin: 6px 0 12px;
}
</style>
