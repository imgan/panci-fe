<!-- Dashboard: omset, voucher & poin per rentang tanggal (grafik) + ringkasan program loyalti -->
<script setup>
import dayjs from 'dayjs';
import { computed, onMounted, ref, watch } from 'vue';

import TimeSeriesChart from '@/components/TimeSeriesChart.vue';
import { dashboardApi } from '@/api';
import { compact, datetime, num, rupiah, rupiahCompact } from '@/utils/format';

// Warna kategori tetap (slot 1 biru, slot 2 oranye) — dipakai konsisten di semua grafik
const C1 = '#2a78d6';
const C2 = '#eb6834';

const summary = ref(null);
const data = ref(null);
const loading = ref(false);
const today = dayjs().format('YYYY-MM-DD');
const range = ref([dayjs().subtract(29, 'day').format('YYYY-MM-DD'), today]);
const grain = ref('auto');

const d = (n) => dayjs().subtract(n, 'day').toDate();
const shortcuts = [
  { text: 'Hari ini', value: () => [d(0), d(0)] },
  { text: 'Kemarin', value: () => [d(1), d(1)] },
  { text: '7 hari terakhir', value: () => [d(6), d(0)] },
  { text: '30 hari terakhir', value: () => [d(29), d(0)] },
  { text: 'Bulan ini', value: () => [dayjs().startOf('month').toDate(), d(0)] },
  { text: 'Bulan lalu', value: () => [dayjs().subtract(1, 'month').startOf('month').toDate(), dayjs().subtract(1, 'month').endOf('month').toDate()] },
  { text: '90 hari terakhir', value: () => [d(89), d(0)] },
  { text: 'Tahun ini', value: () => [dayjs().startOf('year').toDate(), d(0)] },
];
const disabledDate = (t) => dayjs(t).isAfter(dayjs(), 'day');

async function load() {
  loading.value = true;
  try {
    data.value = (await dashboardApi.analytics(range.value?.[0], range.value?.[1])).data;
  } finally {
    loading.value = false;
  }
}
watch(range, load);
onMounted(async () => {
  load();
  summary.value = (await dashboardApi.summary()).data;
});

// ---- Pengelompokan grafik: harian / mingguan / bulanan ----
const effectiveGrain = computed(() => {
  if (grain.value !== 'auto') return grain.value;
  const days = data.value?.range.days ?? 0;
  return days <= 62 ? 'day' : days <= 180 ? 'week' : 'month';
});
const buckets = computed(() => {
  const rows = data.value?.daily ?? [];
  const g = effectiveGrain.value;
  const map = new Map();
  for (const r of rows) {
    const t = dayjs(r.date);
    const key = g === 'day' ? r.date : g === 'week' ? t.subtract((t.day() + 6) % 7, 'day').format('YYYY-MM-DD') : t.format('YYYY-MM');
    const b = map.get(key) ?? { key, first: r.date, last: r.date, omsetMember: 0, omsetNonMember: 0, transactions: 0, vouchersIssued: 0, vouchersUsed: 0, pointsEarned: 0, pointsRedeemed: 0, newMembers: 0 };
    for (const k of ['omsetMember', 'omsetNonMember', 'transactions', 'vouchersIssued', 'vouchersUsed', 'pointsEarned', 'pointsRedeemed', 'newMembers']) b[k] += r[k];
    b.last = r.date;
    map.set(key, b);
  }
  return [...map.values()];
});
const axisLabels = computed(() =>
  buckets.value.map((b) => (effectiveGrain.value === 'month' ? dayjs(b.first).format('MMM YY') : dayjs(b.first).format('D MMM'))),
);
const tipLabels = computed(() =>
  buckets.value.map((b) => {
    if (effectiveGrain.value === 'day') return dayjs(b.first).format('dddd, D MMM YYYY');
    if (effectiveGrain.value === 'month') return dayjs(b.first).format('MMMM YYYY');
    return `${dayjs(b.first).format('D MMM')} – ${dayjs(b.last).format('D MMM YYYY')}`;
  }),
);
const col = (k) => buckets.value.map((b) => b[k]);
const grainLabel = computed(() => ({ day: 'per hari', week: 'per minggu', month: 'per bulan' })[effectiveGrain.value]);

const salesSeries = computed(() => [
  { key: 'm', label: 'Member', color: C1, values: col('omsetMember') },
  { key: 'n', label: 'Non-member', color: C2, values: col('omsetNonMember') },
]);
const voucherSeries = computed(() => [
  { key: 'i', label: 'Diterbitkan', color: C1, values: col('vouchersIssued') },
  { key: 'u', label: 'Dipakai', color: C2, values: col('vouchersUsed') },
]);
const newMemberSeries = computed(() => [{ key: 'nm', label: 'Member baru', color: C1, values: col('newMembers') }]);
const pointSeries = computed(() => [
  { key: 'e', label: 'Diterbitkan', color: C1, values: col('pointsEarned') },
  { key: 'r', label: 'Ditukar', color: C2, values: col('pointsRedeemed') },
]);

// ---- Kartu ringkasan ----
function delta(cur, prev) {
  if (!prev) return cur ? { text: 'Baru (periode lalu 0)', cls: 'flat' } : null;
  const p = ((cur - prev) / prev) * 100;
  const text = `${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toLocaleString('id-ID', { maximumFractionDigits: 1 })}% vs periode sebelumnya`;
  return { text, cls: p >= 0 ? 'up' : 'down' };
}
const salesTiles = computed(() => {
  const s = data.value?.sales;
  if (!s) return [];
  const memberPct = s.transactions ? Math.round((s.memberTransactions / s.transactions) * 100) : 0;
  return [
    { label: 'Total omset', value: rupiah(s.omset), sub: 'Grand total termasuk pajak & service', delta: delta(s.omset, s.previous.omset) },
    { label: 'Nilai sebelum pajak', value: rupiah(s.net), sub: 'Subtotal − diskon (dasar poin & tier)' },
    { label: 'Jumlah transaksi', value: num(s.transactions), sub: `${memberPct}% oleh member · omset member ${rupiahCompact(s.memberOmset)}`, delta: delta(s.transactions, s.previous.transactions) },
    { label: 'Rata-rata per transaksi', value: rupiah(s.avgTicket), sub: `${num(data.value.newMembers)} member baru di periode ini` },
  ];
});
const loyaltyTiles = computed(() => {
  const v = data.value?.vouchers;
  const p = data.value?.points;
  if (!v) return [];
  return [
    { label: 'Voucher diterbitkan', value: num(v.issued), sub: `${num(v.activeNow)} voucher aktif saat ini`, to: '/vouchers' },
    { label: 'Voucher dipakai', value: num(v.used), sub: `Tingkat pemakaian ${v.usageRate.toLocaleString('id-ID')}% · ${num(v.expired)} kedaluwarsa`, to: '/vouchers' },
    { label: 'Poin diterbitkan', value: num(p.earned), sub: `${num(p.redeemed)} ditukar · ${num(p.expired)} hangus`, to: '/transactions' },
    { label: 'Poin beredar', value: num(summary.value?.totals.outstandingPoints), sub: `${num(summary.value?.totals.members)} member · ${num(summary.value?.totals.activeMembers)} aktif`, to: '/members' },
  ];
});

// Ringkasan member baru di periode terpilih: sumber pendaftaran & yang sudah bertransaksi
const newMemberTiles = computed(() => {
  const m = data.value?.newMemberStats;
  if (!m) return [];
  const share = (n) => (m.total ? `${Math.round((n / m.total) * 100)}% dari member baru` : '-');
  return [
    { label: 'Member baru', value: num(m.total), delta: delta(m.total, m.previous), sub: `Periode sebelumnya ${num(m.previous)}` },
    { label: 'Daftar via aplikasi', value: num(m.app), sub: share(m.app) },
    { label: 'Dari CMS / import', value: num(m.total - m.app), sub: share(m.total - m.app) },
    { label: 'Sudah bertransaksi', value: num(m.transacted), sub: share(m.transacted) },
  ];
});

// Sebaran tier: % dari total member & pertumbuhan y.o.y (null = tidak ada pembanding 1 tahun lalu)
const tierRows = computed(() => {
  const s = summary.value;
  if (!s) return [];
  const rows = [...s.tiers];
  if (s.noTier?.members) rows.push({ id: 'none', name: 'Tanpa tier', minSpend: null, ...s.noTier });
  return rows;
});
function yoyBadge(row) {
  if (row.yoy == null) return row.members ? { text: 'Baru (1 thn lalu 0)', cls: 'flat' } : { text: '-', cls: 'flat' };
  return { text: `${row.yoy >= 0 ? '▲' : '▼'} ${Math.abs(row.yoy).toLocaleString('id-ID', { maximumFractionDigits: 1 })}% y.o.y`, cls: row.yoy >= 0 ? 'up' : 'down' };
}
const pctText = (v) => `${Number(v ?? 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;

const maxOutlet = computed(() => Math.max(1, ...(data.value?.topOutlets ?? []).map((o) => o.omset)));
const maxTier = computed(() => Math.max(1, ...tierRows.value.map((t) => t.members)));
const periodText = computed(() => {
  const r = data.value?.range;
  if (!r) return '';
  return r.from === r.to ? dayjs(r.from).format('D MMMM YYYY') : `${dayjs(r.from).format('D MMM YYYY')} – ${dayjs(r.to).format('D MMM YYYY')} (${r.days} hari)`;
});
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Dashboard</h1>
        <p>Ringkasan penjualan & program loyalti Pancious · {{ periodText }}</p>
      </div>
      <div class="filters">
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
          :disabled-date="disabledDate"
          :clearable="false"
        />
        <el-select v-model="grain" style="width: 130px">
          <el-option label="Otomatis" value="auto" />
          <el-option label="Harian" value="day" />
          <el-option label="Mingguan" value="week" />
          <el-option label="Bulanan" value="month" />
        </el-select>
      </div>
    </div>

    <div v-loading="loading">
      <template v-if="data">
        <el-row :gutter="16">
          <el-col v-for="t in salesTiles" :key="t.label" :xs="24" :sm="12" :lg="6" style="margin-bottom: 16px">
            <div class="card tile">
              <span class="muted">{{ t.label }}</span>
              <strong>{{ t.value }}</strong>
              <span v-if="t.delta" class="delta" :class="t.delta.cls">{{ t.delta.text }}</span>
              <span class="muted">{{ t.sub }}</span>
            </div>
          </el-col>
        </el-row>

        <div class="card" style="margin-bottom: 16px">
          <div class="section-title">
            <h3>Omset {{ grainLabel }}</h3>
            <RouterLink to="/esb-transactions">Transaksi POS</RouterLink>
          </div>
          <TimeSeriesChart :labels="axisLabels" :tooltip-labels="tipLabels" :series="salesSeries" :format="rupiah" :axis-format="compact" total-label="Total omset" :height="300" />
        </div>

        <el-row :gutter="16">
          <el-col v-for="t in loyaltyTiles" :key="t.label" :xs="24" :sm="12" :lg="6" style="margin-bottom: 16px">
            <RouterLink :to="t.to" class="card tile link">
              <span class="muted">{{ t.label }}</span>
              <strong>{{ t.value }}</strong>
              <span class="muted">{{ t.sub }}</span>
            </RouterLink>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :xs="24" :lg="12" style="margin-bottom: 16px">
            <div class="card">
              <h3>Voucher {{ grainLabel }}</h3>
              <TimeSeriesChart type="line" :labels="axisLabels" :tooltip-labels="tipLabels" :series="voucherSeries" :format="num" />
            </div>
          </el-col>
          <el-col :xs="24" :lg="12" style="margin-bottom: 16px">
            <div class="card">
              <h3>Poin {{ grainLabel }}</h3>
              <TimeSeriesChart type="line" :labels="axisLabels" :tooltip-labels="tipLabels" :series="pointSeries" :format="num" :axis-format="compact" />
            </div>
          </el-col>
        </el-row>

        <div class="card" style="margin-bottom: 16px">
          <div class="section-title">
            <h3>Member baru {{ grainLabel }}</h3>
            <RouterLink to="/members">Semua member</RouterLink>
          </div>
          <el-row :gutter="16">
            <el-col v-for="t in newMemberTiles" :key="t.label" :xs="12" :lg="6" style="margin-bottom: 12px">
              <div class="mini">
                <span class="muted">{{ t.label }}</span>
                <strong>{{ t.value }}</strong>
                <span v-if="t.delta" class="delta" :class="t.delta.cls">{{ t.delta.text }}</span>
                <span class="muted">{{ t.sub }}</span>
              </div>
            </el-col>
          </el-row>
          <TimeSeriesChart :labels="axisLabels" :tooltip-labels="tipLabels" :series="newMemberSeries" :format="num" />
        </div>

        <el-row :gutter="16">
          <el-col :xs="24" :lg="12" style="margin-bottom: 16px">
            <div class="card fill">
              <div class="section-title">
                <h3>Outlet dengan omset tertinggi</h3>
                <RouterLink to="/merchants">Semua outlet</RouterLink>
              </div>
              <div v-for="o in data.topOutlets" :key="o.name" class="hbar">
                <div class="hbar-head"><span>{{ o.name }}</span><b>{{ rupiah(o.omset) }}</b></div>
                <div class="track"><div class="fillbar" :style="{ width: `${(o.omset / maxOutlet) * 100}%` }" /></div>
                <span class="muted">{{ num(o.count) }} transaksi</span>
              </div>
              <el-empty v-if="!data.topOutlets.length" description="Belum ada transaksi di periode ini" :image-size="60" />
            </div>
          </el-col>
          <el-col :xs="24" :lg="12" style="margin-bottom: 16px">
            <div class="card fill">
              <div class="section-title">
                <h3>Voucher terpopuler</h3>
                <RouterLink to="/vouchers">Voucher member</RouterLink>
              </div>
              <el-table :data="data.vouchers.top" size="small">
                <el-table-column label="Voucher" prop="title" min-width="200" show-overflow-tooltip />
                <el-table-column label="Diterbitkan" width="110" align="right"><template #default="{ row }">{{ num(row.issued) }}</template></el-table-column>
                <el-table-column label="Dipakai" width="90" align="right"><template #default="{ row }">{{ num(row.used) }}</template></el-table-column>
                <template #empty>Belum ada voucher di periode ini</template>
              </el-table>
            </div>
          </el-col>
        </el-row>
      </template>
    </div>

    <el-row v-if="summary" :gutter="16">
      <el-col :xs="24" :lg="16" style="margin-bottom: 16px">
        <div class="card">
          <div class="section-title">
            <h3>Transaksi poin terbaru</h3>
            <RouterLink to="/transactions">Lihat semua</RouterLink>
          </div>
          <el-table :data="summary.recentTransactions" size="small">
            <el-table-column label="Waktu" width="150"><template #default="{ row }">{{ datetime(row.createdAt) }}</template></el-table-column>
            <el-table-column label="Member" prop="member.fullName" min-width="140" />
            <el-table-column label="Keterangan" prop="title" min-width="200" show-overflow-tooltip />
            <el-table-column label="Poin" width="90" align="right">
              <template #default="{ row }">
                <span :class="row.points > 0 ? 'pts-plus' : 'pts-minus'">{{ row.points > 0 ? '+' : '' }}{{ num(row.points) }}</span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
      <el-col :xs="24" :lg="8" style="margin-bottom: 16px">
        <div class="card">
          <h3>Sebaran tier</h3>
          <div v-for="t in tierRows" :key="t.id" class="hbar">
            <div class="hbar-head"><span>{{ t.name }} <b class="pct">{{ pctText(t.percent) }}</b></span><b>{{ num(t.members) }} member</b></div>
            <div class="track"><div class="fillbar" :style="{ width: `${(t.members / maxTier) * 100}%` }" /></div>
            <div class="hbar-foot">
              <span class="muted">{{ t.minSpend == null ? 'Belum dievaluasi' : `min. belanja ${rupiah(t.minSpend)} / 365 hari` }}</span>
              <el-tooltip :content="`1 tahun lalu (${summary.tierYoy.date}): ${num(t.yearAgo)} member`" placement="top">
                <span class="delta" :class="yoyBadge(t).cls">{{ yoyBadge(t).text }}</span>
              </el-tooltip>
            </div>
          </div>
          <div class="tier-total">
            <span>Total {{ num(summary.totals.members) }} member</span>
            <span class="delta" :class="yoyBadge({ members: summary.totals.members, yoy: summary.tierYoy.yoy }).cls">
              {{ yoyBadge({ members: summary.totals.members, yoy: summary.tierYoy.yoy }).text }}
            </span>
          </div>
          <p class="muted note">
            % = porsi dari total member. y.o.y dibanding sebaran per {{ summary.tierYoy.date }}, diestimasi ulang dari belanja 365 hari sebelum tanggal tersebut (tier tidak menyimpan riwayat).
          </p>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.page-header {
  flex-wrap: wrap;
  gap: 12px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tile {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: 100%;
  box-sizing: border-box;
  strong { font-size: 24px; letter-spacing: -0.02em; }
  &.link {
    text-decoration: none;
    color: inherit;
    transition: box-shadow 0.2s;
    &:hover { box-shadow: 0 10px 24px rgba(163, 57, 0, 0.08); }
  }
}
.delta {
  font-size: 12px;
  font-weight: 600;
  &.up { color: #1e8e3e; }
  &.down { color: #ba1a1a; }
  &.flat { color: var(--pc-muted); }
}
.fill { height: 100%; box-sizing: border-box; }
h3 { margin: 0 0 12px; font-size: 16px; }
.section-title {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  a { color: var(--el-color-primary); font-size: 13px; text-decoration: none; }
}
.hbar { margin-bottom: 12px; }
.hbar-foot { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; }
.pct { margin-left: 6px; color: var(--pc-muted); font-weight: 600; }
.tier-total { display: flex; justify-content: space-between; gap: 8px; padding-top: 10px; border-top: 1px solid var(--el-border-color-lighter); font-size: 13px; font-weight: 600; }
.note { margin: 8px 0 0; font-size: 11px; line-height: 1.4; }
.mini {
  display: flex;
  flex-direction: column;
  gap: 2px;
  strong { font-size: 20px; letter-spacing: -0.02em; }
  .muted { font-size: 12px; }
}
.hbar-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 4px;
  font-size: 13px;
}
.track {
  height: 10px;
  border-radius: 5px;
  background: #e8f0fb;
  margin-bottom: 2px;
}
.fillbar {
  height: 100%;
  min-width: 4px;
  border-radius: 5px;
  background: #2a78d6;
}
</style>
