<!-- Dashboard ringkasan statistik program loyalti -->
<script setup>
import { computed, onMounted, ref } from 'vue';

import { dashboardApi } from '@/api';
import { datetime, num, rupiah } from '@/utils/format';

const data = ref(null);
const loading = ref(true);

onMounted(async () => {
  try {
    data.value = (await dashboardApi.summary()).data;
  } finally {
    loading.value = false;
  }
});

const stats = computed(() => {
  const t = data.value?.totals ?? {};
  return [
    { label: 'Total Member', value: num(t.members), sub: `${num(t.activeMembers)} aktif · +${num(t.newMembers30)} (30 hari)`, icon: 'User', to: '/members' },
    { label: 'Poin Beredar', value: num(t.outstandingPoints), sub: `${num(t.pointsIssued30)} poin diterbitkan (30 hari)`, icon: 'Coin', to: '/transactions' },
    { label: 'Penjualan 30 Hari', value: rupiah(t.sales30), sub: `${num(t.receipts30)} struk tercatat`, icon: 'Tickets', to: '/receipts' },
    { label: 'Merchant & Reward', value: `${num(t.merchants)} / ${num(t.rewards)}`, sub: 'merchant aktif / reward aktif', icon: 'Shop', to: '/merchants' },
  ];
});

const voucherStats = computed(() => [
  { label: 'Aktif', value: data.value?.vouchers?.ACTIVE ?? 0, color: '#1e8e3e' },
  { label: 'Terpakai', value: data.value?.vouchers?.USED ?? 0, color: '#5a4138' },
  { label: 'Kedaluwarsa', value: data.value?.vouchers?.EXPIRED ?? 0, color: '#ba1a1a' },
]);

const maxTier = computed(() => Math.max(1, ...(data.value?.tiers ?? []).map((t) => t.members)));
</script>

<template>
  <div v-loading="loading">
    <div class="page-header">
      <div>
        <h1>Dashboard</h1>
        <p>Ringkasan program loyalti BitePoints</p>
      </div>
    </div>

    <template v-if="data">
      <el-row :gutter="16">
        <el-col v-for="s in stats" :key="s.label" :xs="24" :sm="12" :lg="6" style="margin-bottom: 16px">
          <RouterLink :to="s.to" class="stat card">
            <div class="stat-icon"><el-icon><component :is="s.icon" /></el-icon></div>
            <span class="muted">{{ s.label }}</span>
            <strong>{{ s.value }}</strong>
            <span class="muted">{{ s.sub }}</span>
          </RouterLink>
        </el-col>
      </el-row>

      <el-row :gutter="16">
        <el-col :xs="24" :lg="16" style="margin-bottom: 16px">
          <div class="card">
            <div class="section-title">
              <h3>Transaksi Poin Terbaru</h3>
              <RouterLink to="/transactions">Lihat semua</RouterLink>
            </div>
            <el-table :data="data.recentTransactions" size="small">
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
        <el-col :xs="24" :lg="8">
          <div class="card" style="margin-bottom: 16px">
            <h3>Sebaran Tier</h3>
            <div v-for="t in data.tiers" :key="t.id" class="tier">
              <div class="tier-head"><strong>{{ t.name }}</strong><span class="muted">{{ num(t.members) }} member · min {{ num(t.minPoints) }}</span></div>
              <el-progress :percentage="Math.round((t.members / maxTier) * 100)" :show-text="false" :stroke-width="10" color="#cc4900" />
            </div>
          </div>
          <div class="card">
            <h3>Status Voucher</h3>
            <div class="vouchers">
              <div v-for="v in voucherStats" :key="v.label">
                <strong :style="{ color: v.color }">{{ num(v.value) }}</strong>
                <span class="muted">{{ v.label }}</span>
              </div>
            </div>
          </div>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<style scoped lang="scss">
.stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-decoration: none;
  color: inherit;
  transition: box-shadow 0.2s;
  &:hover { box-shadow: 0 10px 24px rgba(163, 57, 0, 0.08); }
  strong { font-size: 26px; letter-spacing: -0.02em; }
}
.stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: var(--el-color-primary-light-8);
  color: var(--el-color-primary);
  font-size: 20px;
  margin-bottom: 6px;
}
h3 { margin: 0 0 12px; font-size: 16px; }
.section-title {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  a { color: var(--el-color-primary); font-size: 13px; text-decoration: none; }
}
.tier { margin-bottom: 12px; }
.tier-head { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 13px; }
.vouchers {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  text-align: center;
  strong { display: block; font-size: 24px; }
}
</style>
