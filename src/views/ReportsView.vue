<!-- Laporan: penjualan per outlet & menu, voucher terpakai per member, progres challenge, voucher di-claim (+ export Excel) -->
<script setup>
import dayjs from 'dayjs';
import { ElMessage } from 'element-plus';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { reportApi } from '@/api';
import { useAuthStore } from '@/stores/auth';
import { datetime, date, num, rupiah, toLocalPhone } from '@/utils/format';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const canExport = computed(() => auth.can('reports', 'export'));

const TABS = [
  { name: 'sales', label: 'Penjualan per Outlet' },
  { name: 'voucher-usage', label: 'Voucher Terpakai per Member' },
  { name: 'challenge-progress', label: 'Progres Challenge' },
  { name: 'voucher-claims', label: 'Voucher Di-claim' },
];
const tab = ref(TABS.some((t) => t.name === route.query.tab) ? route.query.tab : 'sales');

const d = (n) => dayjs().subtract(n, 'day').toDate();
const shortcuts = [
  { text: 'Hari ini', value: () => [d(0), d(0)] },
  { text: '7 hari terakhir', value: () => [d(6), d(0)] },
  { text: '30 hari terakhir', value: () => [d(29), d(0)] },
  { text: 'Bulan ini', value: () => [dayjs().startOf('month').toDate(), d(0)] },
  { text: 'Bulan lalu', value: () => [dayjs().subtract(1, 'month').startOf('month').toDate(), dayjs().subtract(1, 'month').endOf('month').toDate()] },
  { text: '90 hari terakhir', value: () => [d(89), d(0)] },
  { text: 'Tahun ini', value: () => [dayjs().startOf('year').toDate(), d(0)] },
];
const disabledDate = (t) => dayjs(t).isAfter(dayjs(), 'day');
const defaultRange = () => [dayjs().subtract(29, 'day').format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')];

// Filter, hasil & pagination per tab
const state = reactive({
  sales: { range: defaultRange(), merchantId: null, categories: [], menu: '', data: null },
  'voucher-usage': { range: defaultRange(), merchantId: null, search: '', page: 1, limit: 20, data: null },
  'challenge-progress': { challengeId: null, status: null, search: '', page: 1, limit: 20, data: null },
  'voucher-claims': { range: defaultRange(), source: null, status: null, search: '', page: 1, limit: 20, data: null },
});
const cur = computed(() => state[tab.value]);
const loading = ref(false);
const exporting = ref(false);
const options = ref({ outlets: [], challenges: [], categories: [] });

const SOURCES = [
  { value: 'REWARD', label: 'Tukar Poin (Katalog Reward)' },
  { value: 'CHALLENGE', label: 'Hadiah Challenge' },
  { value: 'BIRTHDAY', label: 'Ulang Tahun' },
  { value: 'INITIAL', label: 'Welcome (Initial)' },
  { value: 'COMEBACK', label: 'Comeback' },
  { value: 'CMS', label: 'CMS / Import' },
];
const VOUCHER_STATUS = { ACTIVE: ['Aktif', 'success'], USED: ['Terpakai', 'primary'], EXPIRED: ['Kedaluwarsa', 'info'], REFUNDED: ['Direfund', 'warning'] };
const PROGRESS_STATUS = [
  { value: 'ONGOING', label: 'Berjalan' },
  { value: 'COMPLETED', label: 'Selesai (belum diklaim)' },
  { value: 'CLAIMED', label: 'Selesai & diklaim' },
];
const CHALLENGE_TYPE = { SPEND: 'Belanja', TRANSACTIONS: 'Transaksi', OUTLETS: 'Outlet', ITEM_QTY: 'Qty Menu' };

const categoryLabel = (c) => (c === '-' ? '(Tanpa kategori)' : c);
const target = (type, v) => (type === 'SPEND' ? rupiah(v) : num(v));
function progressStatus(row) {
  if (row.status === 'CLAIMED') return { label: 'Diklaim', type: 'success' };
  if (row.status === 'COMPLETED') return { label: 'Selesai', type: 'success' };
  if (new Date(row.challenge.endAt) < Date.now()) return { label: 'Tidak tercapai', type: 'info' };
  return { label: 'Berjalan', type: 'warning' };
}

// Parameter API dari filter tab aktif (nilai kosong tidak dikirim)
function params(name = tab.value, withPage = true) {
  const s = state[name];
  const p = {
    from: s.range?.[0],
    to: s.range?.[1],
    merchantId: s.merchantId,
    categories: s.categories?.length ? s.categories.join(',') : undefined,
    menu: s.menu?.trim() || undefined,
    search: s.search?.trim() || undefined,
    challengeId: s.challengeId,
    source: s.source,
    status: s.status,
    ...(withPage && s.page ? { page: s.page, limit: s.limit } : {}),
  };
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== undefined && v !== ''));
}

let seq = 0;
async function load() {
  const name = tab.value;
  const id = ++seq;
  loading.value = true;
  try {
    const res = await reportApi.get(name, params(name));
    if (id === seq) state[name].data = res.data;
  } finally {
    if (id === seq) loading.value = false;
  }
}

// Ganti filter → kembali ke halaman 1
function reload() {
  if (cur.value.page) cur.value.page = 1;
  load();
}
let timer;
function reloadDebounced() {
  clearTimeout(timer);
  timer = setTimeout(reload, 400);
}

async function exportExcel() {
  exporting.value = true;
  try {
    const blob = await reportApi.export(tab.value, params(tab.value, false));
    const url = URL.createObjectURL(blob);
    const range = cur.value.range ? `_${cur.value.range[0]}_${cur.value.range[1]}` : '';
    Object.assign(document.createElement('a'), { href: url, download: `laporan-${tab.value}${range}.xlsx` }).click();
    URL.revokeObjectURL(url);
  } catch (err) {
    // Error dari BE berupa Blob JSON
    let message = err?.message ?? 'Gagal export Excel';
    if (err instanceof Blob) message = JSON.parse(await err.text()).message ?? message;
    ElMessage.error(message);
  } finally {
    exporting.value = false;
  }
}

watch(tab, (t) => {
  router.replace({ query: { ...route.query, tab: t } });
  if (!state[t].data) load();
});

onMounted(async () => {
  load();
  options.value = (await reportApi.options()).data;
});

// ---- Ringkasan per tab ----
const salesTiles = computed(() => {
  const t = state.sales.data?.totals;
  if (!t) return [];
  const filtered = state.sales.categories.length || state.sales.menu.trim();
  return [
    { label: filtered ? 'Penjualan Menu Terfilter' : 'Penjualan Menu', value: rupiah(t.sales), sub: 'harga menu x qty' },
    { label: 'Qty Menu Terjual', value: num(t.qty), sub: `${num(t.transactions)} transaksi` },
    { label: 'Omset Outlet', value: rupiah(t.omset), sub: 'grand total semua menu, incl. pajak & service' },
    { label: 'Outlet', value: num(t.outlets), sub: 'outlet dengan penjualan' },
  ];
});
const categoryMax = computed(() => Math.max(1, ...(state.sales.data?.categories ?? []).map((c) => c.sales)));
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Laporan</h1>
        <p>Rentang tanggal mengikuti WIB · maksimal 366 hari</p>
      </div>
      <el-button v-if="canExport" :icon="'Download'" :loading="exporting" @click="exportExcel">Export Excel</el-button>
    </div>

    <el-tabs v-model="tab" class="tabs">
      <el-tab-pane v-for="t in TABS" :key="t.name" :name="t.name" :label="t.label" />
    </el-tabs>

    <!-- Filter -->
    <div class="card toolbar-card">
      <div class="toolbar">
        <el-date-picker
          v-if="cur.range"
          v-model="cur.range"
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
          style="max-width: 300px"
          @change="reload"
        />
        <el-select v-if="'merchantId' in cur" v-model="cur.merchantId" placeholder="Semua outlet" clearable filterable style="width: 220px" @change="reload">
          <el-option v-for="o in options.outlets" :key="o.id" :label="`${o.name} (${o.code})`" :value="o.id" />
        </el-select>
        <template v-if="tab === 'sales'">
          <el-select v-model="cur.categories" placeholder="Semua jenis menu" multiple collapse-tags collapse-tags-tooltip clearable filterable style="width: 240px" @change="reload">
            <el-option v-for="c in options.categories" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
          <el-input v-model="cur.menu" placeholder="Cari nama / kode menu" clearable :prefix-icon="'Search'" style="width: 220px" @input="reloadDebounced" />
        </template>
        <el-select v-if="tab === 'challenge-progress'" v-model="cur.challengeId" placeholder="Semua challenge" clearable filterable style="width: 260px" @change="reload">
          <el-option v-for="c in options.challenges" :key="c.id" :label="c.title" :value="c.id" />
        </el-select>
        <el-select v-if="tab === 'challenge-progress'" v-model="cur.status" placeholder="Semua status" clearable style="width: 200px" @change="reload">
          <el-option v-for="s in PROGRESS_STATUS" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
        <template v-if="tab === 'voucher-claims'">
          <el-select v-model="cur.source" placeholder="Semua sumber" clearable style="width: 230px" @change="reload">
            <el-option v-for="s in SOURCES" :key="s.value" :label="s.label" :value="s.value" />
          </el-select>
          <el-select v-model="cur.status" placeholder="Semua status" clearable style="width: 150px" @change="reload">
            <el-option v-for="(v, k) in VOUCHER_STATUS" :key="k" :label="v[0]" :value="k" />
          </el-select>
        </template>
        <el-input
          v-if="'search' in cur"
          v-model="cur.search"
          :placeholder="tab === 'challenge-progress' ? 'Cari member (kode / nama / HP)' : 'Cari member / kode / nama voucher'"
          clearable
          :prefix-icon="'Search'"
          style="width: 260px"
          @input="reloadDebounced"
        />
      </div>
    </div>

    <div v-loading="loading" class="content">
      <!-- 1. Penjualan per outlet & menu -->
      <template v-if="tab === 'sales' && state.sales.data">
        <el-row :gutter="16">
          <el-col v-for="t in salesTiles" :key="t.label" :xs="24" :sm="12" :lg="6" class="tile-col">
            <div class="card tile">
              <span class="muted">{{ t.label }}</span>
              <strong>{{ t.value }}</strong>
              <span class="muted">{{ t.sub }}</span>
            </div>
          </el-col>
        </el-row>

        <div class="card section">
          <h3>Per Outlet</h3>
          <el-table :data="state.sales.data.outlets" stripe show-summary :summary-method="({ columns, data }) => columns.map((c, i) => (i === 0 ? 'Total' : ['transactions', 'qty'].includes(c.property) ? num(data.reduce((n, r) => n + r[c.property], 0)) : ['sales', 'omset'].includes(c.property) ? rupiah(data.reduce((n, r) => n + r[c.property], 0)) : ''))">
            <el-table-column label="Outlet" min-width="220">
              <template #default="{ row }">{{ row.name }} <span class="muted">{{ row.code }}</span></template>
            </el-table-column>
            <el-table-column prop="transactions" label="Transaksi" width="110" align="right" sortable :formatter="(r) => num(r.transactions)" />
            <el-table-column prop="qty" label="Qty Menu" width="110" align="right" sortable :formatter="(r) => num(r.qty)" />
            <el-table-column prop="sales" label="Penjualan Menu" min-width="160" align="right" sortable :formatter="(r) => rupiah(r.sales)" />
            <el-table-column prop="omset" min-width="170" align="right" sortable :formatter="(r) => rupiah(r.omset)">
              <template #header>
                Omset Outlet
                <el-tooltip content="Grand total semua transaksi outlet (semua menu, termasuk pajak & service), tidak terpengaruh filter jenis menu" placement="top">
                  <el-icon class="hint"><QuestionFilled /></el-icon>
                </el-tooltip>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <el-row :gutter="16">
          <el-col :xs="24" :lg="9">
            <div class="card section">
              <h3>Per Jenis Menu</h3>
              <el-empty v-if="!state.sales.data.categories.length" description="Tidak ada data" :image-size="60" />
              <div v-for="c in state.sales.data.categories" :key="c.category" class="bar-row">
                <div class="bar-head">
                  <span>{{ categoryLabel(c.category) }}</span>
                  <strong>{{ rupiah(c.sales) }}</strong>
                </div>
                <div class="bar"><span :style="{ width: `${(c.sales / categoryMax) * 100}%` }" /></div>
                <span class="muted">{{ num(c.qty) }} qty · {{ num(c.transactions) }} transaksi</span>
              </div>
            </div>
          </el-col>
          <el-col :xs="24" :lg="15">
            <div class="card section">
              <h3>Per Menu</h3>
              <el-table :data="state.sales.data.menus" stripe max-height="520">
                <el-table-column label="Menu" min-width="200">
                  <template #default="{ row }">{{ row.name }} <span class="muted">{{ row.code }}</span></template>
                </el-table-column>
                <el-table-column label="Jenis Menu" min-width="130" :formatter="(r) => categoryLabel(r.category)" />
                <el-table-column prop="qty" label="Qty" width="90" align="right" sortable :formatter="(r) => num(r.qty)" />
                <el-table-column prop="sales" label="Penjualan" min-width="140" align="right" sortable :formatter="(r) => rupiah(r.sales)" />
              </el-table>
            </div>
          </el-col>
        </el-row>
      </template>

      <!-- 2. Voucher terpakai per member -->
      <template v-if="tab === 'voucher-usage' && cur.data">
        <el-row :gutter="16">
          <el-col :xs="24" :sm="8" class="tile-col">
            <div class="card tile"><span class="muted">Voucher Terpakai</span><strong>{{ num(cur.data.totals.vouchers) }}</strong></div>
          </el-col>
          <el-col :xs="24" :sm="8" class="tile-col">
            <div class="card tile"><span class="muted">Member Memakai Voucher</span><strong>{{ num(cur.data.totals.members) }}</strong></div>
          </el-col>
          <el-col :xs="24" :sm="8" class="tile-col">
            <div class="card tile">
              <span class="muted">Voucher Terbanyak Dipakai</span>
              <span v-for="v in cur.data.topVouchers.slice(0, 3)" :key="v.title" class="top-line">{{ v.title }} <b>{{ num(v.used) }}</b></span>
              <span v-if="!cur.data.topVouchers.length" class="muted">-</span>
            </div>
          </el-col>
        </el-row>
        <div class="card section">
          <el-table :data="cur.data.items" row-key="memberId" stripe>
            <el-table-column type="expand">
              <template #default="{ row }">
                <el-table :data="row.vouchers" size="small" class="nested">
                  <el-table-column label="Waktu Dipakai" width="170" :formatter="(r) => datetime(r.usedAt)" />
                  <el-table-column prop="code" label="Kode Voucher" width="140" />
                  <el-table-column prop="title" label="Voucher" min-width="200" />
                  <el-table-column prop="category" label="Kategori" width="140" />
                  <el-table-column label="Outlet" min-width="180" :formatter="(r) => r.outlet ?? '-'" />
                </el-table>
              </template>
            </el-table-column>
            <el-table-column label="Member" min-width="220">
              <template #default="{ row }">
                <router-link v-if="auth.can('members')" :to="`/members/${row.memberId}`">{{ row.fullName }}</router-link>
                <span v-else>{{ row.fullName }}</span>
                <span class="muted"> {{ row.memberCode }}</span>
              </template>
            </el-table-column>
            <el-table-column label="No. HP" width="150">
              <template #default="{ row }">{{ toLocalPhone(row.phone) || '-' }}</template>
            </el-table-column>
            <el-table-column label="Voucher Terpakai" width="150" align="right" :formatter="(r) => num(r.used)" />
            <el-table-column label="Terakhir Dipakai" width="180" :formatter="(r) => datetime(r.lastUsedAt)" />
          </el-table>
        </div>
      </template>

      <!-- 3. Progres challenge -->
      <template v-if="tab === 'challenge-progress' && cur.data">
        <div class="card section">
          <h3>Ringkasan per Challenge</h3>
          <el-table :data="cur.data.summary" stripe>
            <el-table-column label="Challenge" min-width="220">
              <template #default="{ row }">
                {{ row.title }}
                <el-tag v-if="!row.isActive" size="small" type="info">Nonaktif</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="Tipe / Target" min-width="160" :formatter="(r) => `${CHALLENGE_TYPE[r.type] ?? r.type} · ${target(r.type, r.target)}`" />
            <el-table-column label="Periode" min-width="200" :formatter="(r) => `${date(r.startAt)} - ${date(r.endAt)}`" />
            <el-table-column label="Peserta" width="95" align="right" :formatter="(r) => num(r.participants)" />
            <el-table-column label="Selesai" width="95" align="right" :formatter="(r) => num(r.completed)" />
            <el-table-column label="Diklaim" width="95" align="right" :formatter="(r) => num(r.claimed)" />
            <el-table-column label="Rata-rata Progres" min-width="160">
              <template #default="{ row }"><el-progress :percentage="Math.min(100, row.avgPercent)" :stroke-width="8" /></template>
            </el-table-column>
          </el-table>
        </div>
        <div class="card section">
          <h3>Progres Member</h3>
          <el-table :data="cur.data.items" stripe>
            <el-table-column label="Member" min-width="200">
              <template #default="{ row }">{{ row.member.fullName }} <span class="muted">{{ row.member.memberCode }}</span></template>
            </el-table-column>
            <el-table-column label="Challenge" prop="challenge.title" min-width="200" />
            <el-table-column label="Progres" min-width="260">
              <template #default="{ row }">
                <el-progress :percentage="row.percent" :stroke-width="8" :status="row.percent >= 100 ? 'success' : undefined" />
                <span class="muted">
                  {{ target(row.challenge.type, row.progress) }} / {{ target(row.challenge.type, row.target) }}
                  <template v-if="row.minVisits"> · {{ row.visits }}/{{ row.minVisits }}x datang</template>
                </span>
              </template>
            </el-table-column>
            <el-table-column label="Status" width="130">
              <template #default="{ row }"><el-tag :type="progressStatus(row).type" size="small">{{ progressStatus(row).label }}</el-tag></template>
            </el-table-column>
            <el-table-column label="Selesai" width="170" :formatter="(r) => datetime(r.completedAt)" />
            <el-table-column label="Hadiah" min-width="160">
              <template #default="{ row }">
                <span v-if="row.pointsAwarded">{{ num(row.pointsAwarded) }} poin</span>
                <span v-if="row.voucher"> {{ row.pointsAwarded ? '+ ' : '' }}{{ row.voucher.code }}</span>
                <span v-if="!row.pointsAwarded && !row.voucher" class="muted">-</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </template>

      <!-- 4. Voucher di-claim -->
      <template v-if="tab === 'voucher-claims' && cur.data">
        <el-row :gutter="16">
          <el-col :xs="24" :sm="12" :lg="6" class="tile-col">
            <div class="card tile"><span class="muted">Voucher Di-claim</span><strong>{{ num(cur.data.totals.vouchers) }}</strong><span class="muted">{{ num(cur.data.totals.members) }} member</span></div>
          </el-col>
          <el-col :xs="24" :sm="12" :lg="6" class="tile-col">
            <div class="card tile">
              <span class="muted">Sudah Dipakai</span><strong>{{ num(cur.data.totals.used) }}</strong>
              <span class="muted">{{ cur.data.totals.vouchers ? Math.round((cur.data.totals.used / cur.data.totals.vouchers) * 1000) / 10 : 0 }}% dari voucher di-claim</span>
            </div>
          </el-col>
          <el-col :xs="24" :sm="12" :lg="6" class="tile-col">
            <div class="card tile"><span class="muted">Poin Ditukar</span><strong>{{ num(cur.data.totals.points) }}</strong><span class="muted">tukar poin di Katalog Reward</span></div>
          </el-col>
          <el-col :xs="24" :sm="12" :lg="6" class="tile-col">
            <div class="card tile">
              <span class="muted">Per Sumber</span>
              <span v-for="s in cur.data.bySource" :key="s.source" class="top-line">{{ s.label }} <b>{{ num(s.vouchers) }}</b></span>
              <span v-if="!cur.data.bySource.length" class="muted">-</span>
            </div>
          </el-col>
        </el-row>
        <div class="card section">
          <el-table :data="cur.data.items" stripe>
            <el-table-column label="Waktu Claim" width="170" :formatter="(r) => datetime(r.createdAt)" />
            <el-table-column label="Member" min-width="200">
              <template #default="{ row }">{{ row.fullName }} <span class="muted">{{ row.memberCode }}</span></template>
            </el-table-column>
            <el-table-column label="Voucher" min-width="220">
              <template #default="{ row }">{{ row.title }} <span class="muted">{{ row.code }}</span></template>
            </el-table-column>
            <el-table-column label="Sumber" min-width="200">
              <template #default="{ row }">
                {{ row.sourceLabel }}
                <div v-if="row.rewardTitle || row.challengeTitle" class="muted">{{ row.rewardTitle ?? row.challengeTitle }}</div>
              </template>
            </el-table-column>
            <el-table-column label="Poin" width="90" align="right" :formatter="(r) => (r.cost ? num(r.cost) : '-')" />
            <el-table-column label="Status" width="120">
              <template #default="{ row }">
                <el-tag :type="VOUCHER_STATUS[row.status]?.[1]" size="small">{{ VOUCHER_STATUS[row.status]?.[0] ?? row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="Berlaku s/d" width="130" :formatter="(r) => date(r.validUntil)" />
            <el-table-column label="Dipakai" width="170" :formatter="(r) => datetime(r.usedAt)" />
          </el-table>
        </div>
      </template>

      <el-pagination
        v-if="cur.page && cur.data"
        v-model:current-page="cur.page"
        v-model:page-size="cur.limit"
        :total="cur.data.total"
        :page-sizes="[20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        class="pager"
        @current-change="load"
        @size-change="reload"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.tabs { margin-bottom: 4px; }
.toolbar-card { padding: 16px 16px 0; margin-bottom: 16px; }
.content { min-height: 200px; }
.tile-col { margin-bottom: 16px; }
.tile {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: 100%;
  box-sizing: border-box;
  strong { font-size: 22px; letter-spacing: -0.02em; }
}
.top-line {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}
.section {
  margin-bottom: 16px;
  h3 { margin: 0 0 12px; font-size: 16px; }
}
.bar-row { margin-bottom: 12px; }
.bar-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}
.bar {
  height: 8px;
  margin: 4px 0;
  border-radius: 4px;
  background: #eef3ff;
  span { display: block; height: 100%; border-radius: 4px; background: #2a78d6; }
}
.hint { vertical-align: middle; color: var(--pc-muted); cursor: help; }
.nested { margin: 0 16px 0 48px; width: auto; }
.pager { margin-top: 8px; justify-content: flex-end; }
</style>
