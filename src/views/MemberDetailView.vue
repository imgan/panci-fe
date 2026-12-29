<!-- Detail member: profil, poin, voucher, riwayat poin & histori transaksi (E-Receipt) -->
<script setup>
import { computed, onMounted, ref } from 'vue';

import { memberApi } from '@/api';
import http from '@/api/http';
import AdjustPointsDialog from '@/components/AdjustPointsDialog.vue';
import BrandLogo from '@/components/BrandLogo.vue';
import { useAuthStore } from '@/stores/auth';
import { date, datetime, num, rupiah, toLocalPhone } from '@/utils/format';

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
const isExpired = (row) => new Date(row.expiresAt) < new Date();
// Warna kartu saldo poin mengikuti member card di aplikasi mobile (per tier); default Blue
const tierTheme = computed(() => {
  const name = member.value?.tier?.name?.toLowerCase() ?? '';
  return ['blue', 'silver', 'gold'].find((t) => name.includes(t)) ?? 'blue';
});

// Daftar tier untuk progress bar ke tier berikutnya (gagal diam-diam bila role tak punya akses tier)
const tiers = ref([]);
onMounted(async () => {
  try {
    const res = await http.get('/tiers', { params: { limit: 100 }, silent: true });
    const rows = res.data?.items ?? res.data?.rows ?? res.data;
    tiers.value = Array.isArray(rows) ? [...rows].sort((a, b) => Number(a.minSpend) - Number(b.minSpend)) : [];
  } catch {
    tiers.value = [];
  }
});

// Teks & persentase progress, sama seperti member card di mobile: tier berikutnya = tier di atas tier member saat ini
// (bukan dari belanja 365 hari, karena tier member hasil migrasi bisa lebih tinggi dari belanjanya)
const tierProgress = computed(() => {
  const m = member.value;
  const spend = Number(m?.spend365 ?? 0);
  const upper = (t) => String(t.name).toUpperCase();
  if (!tiers.value.length) return { percent: 0, pre: 'Belanja 365 hari:', amount: rupiah(spend), post: '' };
  const tierId = m?.tier?.id ?? m?.tierId;
  const current = tiers.value.find((t) => t.id === tierId);
  const floor = Number(current?.minSpend ?? 0);
  const next = tiers.value.find((t) => Number(t.minSpend) > (current ? floor : -1));
  // Tier tertinggi: progress penuh (max / max)
  if (!next) {
    const max = Number(current?.minSpend ?? spend);
    return { percent: 100, pre: `Tier tertinggi ${upper(current ?? m.tier)} ·`, amount: `${rupiah(max)} / ${rupiah(max)}`, post: '' };
  }
  const span = Math.max(1, Number(next.minSpend) - floor);
  return {
    percent: Math.min(100, Math.max(0, ((spend - floor) / span) * 100)),
    pre: 'Belanja',
    amount: rupiah(Math.max(0, Number(next.minSpend) - spend)),
    post: `lagi untuk naik ke ${upper(next)}`,
  };
});
</script>

<template>
  <div v-loading="loading">
    <div class="page-header">
      <div>
        <el-button text :icon="'ArrowLeft'" @click="$router.push('/members')">Kembali</el-button>
        <h1>{{ member?.fullName ?? 'Member' }}</h1>
        <p v-if="member">{{ member.memberCode }} · Member sejak {{ date(member.createdAt) }}</p>
        <div v-if="member?.tags?.length || member?.groups?.length" class="member-tags">
          <el-tag v-for="t in member.tags" :key="`t${t.id}`" size="small" effect="plain" :style="t.color ? { color: t.color, borderColor: t.color } : null">{{ t.name }}</el-tag>
          <el-tag v-for="g in member.groups" :key="`g${g.id}`" size="small" type="info" effect="light"><el-icon style="vertical-align: -2px"><UserFilled /></el-icon> {{ g.name }}</el-tag>
        </div>
      </div>
      <el-button v-if="auth.can('members', 'update') && member" type="warning" :icon="'Coin'" @click="adjustOpen = true">Sesuaikan Poin</el-button>
    </div>

    <template v-if="member">
      <el-row :gutter="16">
        <el-col :xs="24" :lg="8" style="margin-bottom: 16px">
          <!-- Kartu saldo poin: meniru member card di aplikasi mobile -->
          <div class="card points" :class="`tier-${tierTheme}`">
            <div class="mc-head">
              <div class="mc-tier">
                <span class="mc-star" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" /></svg>
                </span>
                <span>{{ member.tier?.name ?? 'Tanpa Tier' }}</span>
              </div>
              <div class="mc-brand">
                <BrandLogo :height="26" />
                <span>MEMBER CARD</span>
              </div>
            </div>
            <div class="mc-points">
              <span>Saldo Poin</span>
              <strong>{{ num(member.points) }}</strong>
            </div>
            <div class="mc-bar"><i :style="{ width: `${tierProgress.percent}%` }" /></div>
            <span class="mc-text">{{ tierProgress.pre }} <b>{{ tierProgress.amount }}</b> {{ tierProgress.post }}</span>
            <span class="exp">{{ member.pointsExpiry ? `Poin terdekat hangus ${date(member.pointsExpiry)}` : 'Tidak ada poin aktif' }}</span>
          </div>
          <div class="card">
            <el-descriptions :column="1" size="small">
              <el-descriptions-item label="Panggilan">{{ member.nickname ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="No. Telepon">{{ toLocalPhone(member.phone) || "-" }}</el-descriptions-item>
              <el-descriptions-item label="Email">{{ member.email ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="Tgl Lahir">{{ date(member.birthDate) }}</el-descriptions-item>
              <el-descriptions-item label="Gender">{{ GENDER[member.gender] ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="Referral">{{ member.referralCode ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="Login Terakhir">{{ member.lastLoginAt ? datetime(member.lastLoginAt) : 'Belum pernah' }}</el-descriptions-item>
              <el-descriptions-item label="Update Password">{{ member.passwordChangedAt ? datetime(member.passwordChangedAt) : 'Belum diset' }}</el-descriptions-item>
              <el-descriptions-item label="QR Berlaku s/d">
                <template v-if="member.qrExpiresAt">
                  {{ datetime(member.qrExpiresAt) }}
                  <el-tag :type="new Date(member.qrExpiresAt) > new Date() ? 'success' : 'info'" size="small" style="margin-left: 6px">
                    {{ new Date(member.qrExpiresAt) > new Date() ? 'Berlaku' : 'Kedaluwarsa' }}
                  </el-tag>
                </template>
                <template v-else>Belum pernah dibuka</template>
              </el-descriptions-item>
              <el-descriptions-item label="Status">
                <el-tag :type="member.isActive ? 'success' : 'info'" size="small">{{ member.isActive ? 'Aktif' : 'Nonaktif' }}</el-tag>
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </el-col>

        <el-col :xs="24" :lg="16">
          <el-tabs type="border-card">
            <el-tab-pane :label="`Voucher (${counts.vouchers ?? 0})`">
              <el-table :data="member.vouchers" size="small">
                <el-table-column prop="code" label="Kode" width="160" />
                <el-table-column prop="title" label="Judul" min-width="180" show-overflow-tooltip />
                <el-table-column label="Outlet" min-width="140"><template #default="{ row }">{{ row.merchants?.length ? row.merchants.map((m) => m.name).join(', ') : 'Semua Outlet' }}</template></el-table-column>
                <el-table-column label="Berlaku s/d" width="120"><template #default="{ row }">{{ date(row.validUntil) }}</template></el-table-column>
                <el-table-column label="Status" width="110">
                  <template #default="{ row }"><el-tag :type="VSTATUS[row.status][1]" size="small">{{ VSTATUS[row.status][0] }}</el-tag></template>
                </el-table-column>
              </el-table>
            </el-tab-pane>
            <el-tab-pane :label="`Riwayat Poin (${counts.transactions ?? 0})`">
              <el-table :data="member.transactions" size="small">
                <el-table-column label="Waktu" width="150"><template #default="{ row }">{{ datetime(row.createdAt) }}</template></el-table-column>
                <el-table-column prop="type" label="Tipe" width="110" />
                <el-table-column prop="title" label="Keterangan" min-width="200" show-overflow-tooltip />
                <el-table-column label="Poin" width="90" align="right">
                  <template #default="{ row }">
                    <span :class="row.points > 0 ? 'pts-plus' : 'pts-minus'">{{ row.points > 0 ? '+' : '' }}{{ num(row.points) }}</span>
                  </template>
                </el-table-column>
                <!-- Sisa & kedaluwarsa hanya untuk poin masuk (lot): remaining = poin lot yang belum terpakai -->
                <el-table-column label="Sisa" width="90" align="right">
                  <template #default="{ row }">
                    <template v-if="row.remaining != null">{{ num(row.remaining) }}</template>
                    <span v-else class="muted">-</span>
                  </template>
                </el-table-column>
                <el-table-column label="Kedaluwarsa" width="130">
                  <template #default="{ row }">
                    <span v-if="!row.expiresAt" class="muted">-</span>
                    <el-tooltip v-else-if="row.remaining === 0" content="Poin sudah terpakai seluruhnya" placement="top">
                      <span class="muted">{{ date(row.expiresAt) }}</span>
                    </el-tooltip>
                    <el-tooltip v-else-if="isExpired(row)" content="Poin sudah hangus" placement="top">
                      <span class="pts-minus">{{ date(row.expiresAt) }}</span>
                    </el-tooltip>
                    <template v-else>{{ date(row.expiresAt) }}</template>
                  </template>
                </el-table-column>
              </el-table>
            </el-tab-pane>
            <!-- Histori transaksi belanja: E-Receipt member (20 terbaru) -->
            <el-tab-pane :label="`Histori Transaksi (${counts.receipts ?? 0})`">
              <el-table :data="member.receipts" size="small">
                <el-table-column label="Waktu" width="150"><template #default="{ row }">{{ datetime(row.transactedAt) }}</template></el-table-column>
                <el-table-column prop="invoice" label="Invoice" min-width="170" show-overflow-tooltip />
                <el-table-column label="Outlet" min-width="140" show-overflow-tooltip><template #default="{ row }">{{ row.merchant?.name ?? '-' }}</template></el-table-column>
                <el-table-column label="Total" width="120" align="right"><template #default="{ row }">{{ rupiah(row.total) }}</template></el-table-column>
                <el-table-column label="Poin" width="80" align="right">
                  <template #default="{ row }"><span :class="row.pointsEarned > 0 ? 'pts-plus' : 'muted'">{{ row.pointsEarned > 0 ? '+' : '' }}{{ num(row.pointsEarned) }}</span></template>
                </el-table-column>
                <el-table-column label="Status" width="110">
                  <template #default="{ row }">
                    <el-tag v-if="row.isVoid" type="danger" size="small">Void</el-tag>
                    <el-tag v-else-if="row.isSuspicious" type="warning" size="small">Mencurigakan</el-tag>
                    <el-tag v-else type="success" size="small">Selesai</el-tag>
                  </template>
                </el-table-column>
                <template #empty>Belum ada transaksi</template>
              </el-table>
              <p v-if="(counts.receipts ?? 0) > (member.receipts?.length ?? 0)" class="muted more">
                Menampilkan {{ member.receipts.length }} transaksi terbaru. Transaksi lainnya ada di menu E-Receipt.
              </p>
            </el-tab-pane>
          </el-tabs>
        </el-col>
      </el-row>
    </template>

    <AdjustPointsDialog v-model="adjustOpen" :member="member" @saved="load" />
  </div>
</template>

<style scoped lang="scss">
.member-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}
.points {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
  color: #1f2a37;
  border: 1px solid var(--tier-border);
  background: var(--tier-bg);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
  gap: 10px;
  border-radius: 14px;
  .exp { font-size: 12px; opacity: 0.7; }
  .mc-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  .mc-tier {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--tier-accent);
  }
  .mc-star {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    background: rgba(255, 255, 255, 0.7);
    border: 1px solid var(--tier-border);
    border-radius: 9px;
    box-shadow: inset 0 -2px 4px rgba(0, 0, 0, 0.08);
    svg { width: 18px; height: 18px; fill: var(--tier-star); stroke: rgba(0, 0, 0, 0.15); stroke-width: 0.6; }
  }
  .mc-brand {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    span:last-child { margin-top: 2px; font-size: 10px; font-weight: 600; letter-spacing: 0.08em; color: #1f2a37; }
  }
  .mc-points {
    display: flex;
    flex-direction: column;
    span { font-size: 12px; opacity: 0.75; }
    strong { font-size: 34px; line-height: 1.1; letter-spacing: -0.02em; }
  }
  .mc-bar {
    height: 8px;
    overflow: hidden;
    background: rgba(90, 100, 115, 0.35);
    border-radius: 999px;
    i { display: block; height: 100%; background: #fff; border-radius: inherit; box-shadow: 0 0 4px rgba(255, 255, 255, 0.8); }
  }
  .mc-text { font-size: 13px; b { font-weight: 700; } }
  // Gradien meniru member card di mobile: terang di atas, lebih pekat di bawah
  &.tier-blue {
    --tier-accent: #2b5aa8;
    --tier-star: #7f9cc7;
    --tier-border: #a9c2e6;
    --tier-bg: linear-gradient(170deg, #f4f8fe 0%, #dde8f8 55%, #8fb0de 100%);
  }
  &.tier-silver {
    --tier-accent: #6b7280;
    --tier-star: #8f9bb0;
    --tier-border: #c9cbd0;
    --tier-bg: linear-gradient(170deg, #fbfbfc 0%, #e4e5e8 55%, #a9acb2 100%);
  }
  &.tier-gold {
    --tier-accent: #9a6a12;
    --tier-star: #d39a26;
    --tier-border: #e6c07a;
    --tier-bg: linear-gradient(170deg, #fdf1dc 0%, #f4d49a 55%, #e3a64a 100%);
  }
}
h3 { margin: 0 0 12px; font-size: 16px; }
.more { margin: 8px 0 0; font-size: 12px; }
.page-header h1 { margin-top: 4px; }
</style>
