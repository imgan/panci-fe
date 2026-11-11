<!-- Detail member: profil, poin, voucher, stamp & riwayat transaksi -->
<script setup>
import { computed, onMounted, ref } from 'vue';

import { memberApi } from '@/api';
import AdjustPointsDialog from '@/components/AdjustPointsDialog.vue';
import { useAuthStore } from '@/stores/auth';
import { date, datetime, num } from '@/utils/format';

const props = defineProps({ id: { type: String, required: true } });
const auth = useAuthStore();
const member = ref(null);
const loading = ref(true);
const adjustOpen = ref(false);

async function load() {
  loading.value = true;
  try {
    member.value = (await memberApi.get(props.id)).data;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const VSTATUS = { ACTIVE: ['Aktif', 'success'], USED: ['Terpakai', 'info'], EXPIRED: ['Kedaluwarsa', 'danger'] };
const GENDER = { PRIA: 'Pria', WANITA: 'Wanita', LAINNYA: 'Lainnya' };
const counts = computed(() => member.value?._count ?? {});
</script>

<template>
  <div v-loading="loading">
    <div class="page-header">
      <div>
        <el-button text :icon="'ArrowLeft'" @click="$router.push('/members')">Kembali</el-button>
        <h1>{{ member?.fullName ?? 'Member' }}</h1>
        <p v-if="member">{{ member.memberCode }} · Member sejak {{ date(member.createdAt) }}</p>
      </div>
      <el-button v-if="auth.canWrite && member" type="warning" :icon="'Coin'" @click="adjustOpen = true">Sesuaikan Poin</el-button>
    </div>

    <template v-if="member">
      <el-row :gutter="16">
        <el-col :xs="24" :lg="8" style="margin-bottom: 16px">
          <div class="card points">
            <span>Saldo Poin</span>
            <strong>{{ num(member.points) }}</strong>
            <el-tag effect="dark" color="#855300" style="border: none">{{ member.tier?.title ?? 'Tanpa Tier' }}</el-tag>
            <span class="exp">Kedaluwarsa {{ date(member.pointsExpiry) }}</span>
          </div>
          <div class="card">
            <el-descriptions :column="1" size="small">
              <el-descriptions-item label="Panggilan">{{ member.nickname ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="No. HP">{{ member.phone }}</el-descriptions-item>
              <el-descriptions-item label="Email">{{ member.email ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="Tgl Lahir">{{ date(member.birthDate) }}</el-descriptions-item>
              <el-descriptions-item label="Gender">{{ GENDER[member.gender] ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="Referral">{{ member.referralCode ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="Status">
                <el-tag :type="member.isActive ? 'success' : 'info'" size="small">{{ member.isActive ? 'Aktif' : 'Nonaktif' }}</el-tag>
              </el-descriptions-item>
            </el-descriptions>
            <div style="margin-top: 8px">
              <el-tag v-for="p in member.foodPreferences" :key="p" size="small" style="margin: 0 6px 6px 0">{{ p }}</el-tag>
            </div>
          </div>
        </el-col>

        <el-col :xs="24" :lg="16">
          <div class="card" style="margin-bottom: 16px">
            <h3>Kartu Stamp</h3>
            <el-empty v-if="!member.stamps.length" description="Belum ikut program stamp" :image-size="60" />
            <div v-for="s in member.stamps" :key="s.id" class="stamp">
              <div class="stamp-head">
                <strong>{{ s.program.title }}</strong>
                <span class="muted">{{ s.program.merchant.name }} · {{ s.collected }}/{{ s.program.totalStamps }} cap</span>
              </div>
              <el-progress :percentage="Math.round((s.collected / s.program.totalStamps) * 100)" :stroke-width="10" color="#a33900" />
            </div>
          </div>

          <el-tabs type="border-card">
            <el-tab-pane :label="`Voucher (${counts.vouchers ?? 0})`">
              <el-table :data="member.vouchers" size="small">
                <el-table-column prop="code" label="Kode" width="160" />
                <el-table-column prop="title" label="Judul" min-width="180" show-overflow-tooltip />
                <el-table-column label="Merchant" min-width="140"><template #default="{ row }">{{ row.merchant?.name ?? 'Semua Tenant' }}</template></el-table-column>
                <el-table-column label="Berlaku s/d" width="120"><template #default="{ row }">{{ date(row.validUntil) }}</template></el-table-column>
                <el-table-column label="Status" width="110">
                  <template #default="{ row }"><el-tag :type="VSTATUS[row.status][1]" size="small">{{ VSTATUS[row.status][0] }}</el-tag></template>
                </el-table-column>
              </el-table>
            </el-tab-pane>
            <el-tab-pane :label="`Transaksi (${counts.transactions ?? 0})`">
              <el-table :data="member.transactions" size="small">
                <el-table-column label="Waktu" width="150"><template #default="{ row }">{{ datetime(row.createdAt) }}</template></el-table-column>
                <el-table-column prop="type" label="Tipe" width="110" />
                <el-table-column prop="title" label="Keterangan" min-width="200" show-overflow-tooltip />
                <el-table-column label="Poin" width="90" align="right">
                  <template #default="{ row }">
                    <span :class="row.points > 0 ? 'pts-plus' : 'pts-minus'">{{ row.points > 0 ? '+' : '' }}{{ num(row.points) }}</span>
                  </template>
                </el-table-column>
              </el-table>
            </el-tab-pane>
          </el-tabs>
        </el-col>
      </el-row>
    </template>

    <AdjustPointsDialog v-model="adjustOpen" :member="member" @saved="load" />
  </div>
</template>

<style scoped lang="scss">
.points {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
  color: #fff;
  background: linear-gradient(135deg, #a33900, #cc4900 60%, #e07a1f);
  border: none;
  strong { font-size: 36px; letter-spacing: -0.02em; }
  .exp { font-size: 12px; opacity: 0.8; }
}
h3 { margin: 0 0 12px; font-size: 16px; }
.stamp { margin-bottom: 12px; }
.stamp-head { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 13px; }
.page-header h1 { margin-top: 4px; }
</style>
