<!-- Drawer detail record (read-only): kolom tabel, field tambahan berlabel Indonesia, perubahan audit, item struk & riwayat -->
<script setup>
import { computed } from 'vue';

import * as f from '@/utils/format';
import CellValue from './CellValue.vue';
import PermissionMatrix from './PermissionMatrix.vue';

const props = defineProps({
  modelValue: Boolean,
  title: { type: String, default: 'Detail' },
  record: { type: Object, default: null },
  columns: { type: Array, default: () => [] },
});
const emit = defineEmits(['update:modelValue']);

// Label Indonesia untuk field yang tidak ada di kolom tabel
const LABELS = {
  description: 'Deskripsi',
  terms: 'Syarat & Ketentuan',
  rules: 'Aturan',
  howToUse: 'Cara Pakai',
  imageUrl: 'Gambar Banner',
  tag: 'Tag',
  badge: 'Badge',
  category: 'Kategori',
  iconKey: 'Ikon',
  isActive: 'Aktif',
  isRead: 'Dibaca',
  isVoid: 'Void',
  isSystem: 'Role Sistem',
  featured: 'Featured',
  limited: 'Promo Terbatas',
  nickname: 'Nama Panggilan',
  birthDate: 'Tanggal Lahir',
  gender: 'Jenis Kelamin',
  referralCode: 'Kode Referral',
  foodPreferences: 'Preferensi Makanan',
  pointsExpiry: 'Poin Terdekat Hangus',
  tierEvaluatedAt: 'Tier Dievaluasi',
  address: 'Alamat',
  area: 'Area',
  rating: 'Rating',
  openHours: 'Jam Buka',
  phone: 'Telepon',
  latitude: 'Latitude',
  longitude: 'Longitude',
  originalCost: 'Harga Coret (Poin)',
  cost: 'Poin',
  validDays: 'Masa Berlaku (hari)',
  validUntil: 'Berlaku s/d',
  usedAt: 'Dipakai Pada',
  minSpend: 'Min. Belanja',
  promotionCode: 'Promotion Code ESB',
  itemCode: 'Item Code ESB',
  itemName: 'Nama Item',
  discountPercent: 'Diskon (%)',
  amount: 'Nominal',
  body: 'Isi Pesan',
  info: 'Info',
  remaining: 'Sisa Poin Lot',
  expiresAt: 'Poin Hangus Pada',
  branch: 'Cabang',
  cashier: 'Kasir',
  tableNo: 'No. Meja',
  subtotal: 'Subtotal',
  voucherDiscount: 'Diskon Voucher',
  total: 'Grand Total',
  netAmount: 'Nilai Sebelum Pajak',
  rrn: 'RRN / Sales No',
  splitNo: 'Split No',
  transDate: 'Tanggal Transaksi',
  keyPrefix: 'Prefix Key',
  lastUsedAt: 'Terakhir Dipakai',
  regeneratedAt: 'Regenerate Terakhir',
  lastLoginAt: 'Login Terakhir',
  passwordChangedAt: 'Update Password Terakhir',
  email: 'Email',
  userAgent: 'Browser / Perangkat',
  recordId: 'ID Data',
};
const MONEY = new Set(['minSpend', 'amount', 'subtotal', 'voucherDiscount', 'total', 'netAmount', 'spend365']);
const HIDDEN = new Set(['id', 'items', 'changes', 'payload', 'permissions', 'createdAt', 'updatedAt', 'passwordHash', 'keyHash']);

// Label fallback: camelCase -> kata terpisah
const humanize = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
const label = (k) => LABELS[k] ?? humanize(k);

// Field tambahan: sembunyikan id, id relasi, field internal & yang sudah tampil di kolom
const extra = computed(() => {
  if (!props.record) return [];
  const shown = new Set(props.columns.map((c) => c.key.split('.')[0]));
  return Object.entries(props.record).filter(
    ([k, v]) => !shown.has(k) && !HIDDEN.has(k) && !k.startsWith('_') && !/Id$/.test(k) && (v == null || typeof v !== 'object' || Array.isArray(v)),
  );
});

const fmtExtra = (k, v) => {
  if (v == null || v === '') return '-';
  if (Array.isArray(v)) return v.length ? (typeof v[0] === 'object' ? JSON.stringify(v) : v.join(', ')) : '-';
  if (MONEY.has(k)) return f.rupiah(v);
  if (k === 'birthDate') return f.date(v);
  if (/At$|Date$|Until$|Expiry$/.test(k)) return f.datetime(v);
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
  return String(v);
};

// Riwayat: tanggal dari record, nama admin dari audit log (_history)
const history = computed(() => {
  const r = props.record;
  if (!r?.createdAt) return [];
  const by = (name) => (name ? ` oleh ${name}` : '');
  const rows = [{ label: 'Dibuat pada', value: `${f.datetime(r.createdAt)}${by(r._history?.createdBy)}` }];
  if (r.updatedAt) rows.push({ label: 'Terakhir diupdate', value: `${f.datetime(r.updatedAt)}${by(r._history?.updatedBy)}` });
  return rows;
});

// Baris detail perubahan audit log: UPDATE = field/dari/ke, CREATE/DELETE = snapshot data
const show = (v) => (v == null || v === '' ? '-' : typeof v === 'object' ? JSON.stringify(v) : String(v));
const changeRows = computed(() => {
  const c = props.record?.changes;
  if (!c || typeof c !== 'object') return null;
  const snap = c.after ?? c.before;
  if (snap) return { mode: c.after ? 'Data baru' : 'Data sebelum dihapus', rows: Object.entries(snap).map(([field, v]) => ({ field: label(field), to: show(v) })) };
  return {
    mode: 'diff',
    rows: Object.entries(c).map(([field, v]) => (v && typeof v === 'object' && 'to' in v ? { field: label(field), from: show(v.from), to: show(v.to) } : { field: label(field), from: '', to: show(v) })),
  };
});
</script>

<template>
  <el-drawer :model-value="modelValue" :title="title" size="520px" @update:model-value="emit('update:modelValue', $event)">
    <template v-if="record">
      <el-descriptions :column="1" border>
        <el-descriptions-item v-for="c in columns" :key="c.key" :label="c.label">
          <CellValue :row="record" :col="c" />
        </el-descriptions-item>
        <el-descriptions-item v-for="[k, v] in extra" :key="k" :label="label(k)">{{ fmtExtra(k, v) }}</el-descriptions-item>
      </el-descriptions>

      <template v-if="changeRows">
        <h4>Detail Perubahan</h4>
        <el-table :data="changeRows.rows" size="small" border>
          <el-table-column prop="field" label="Field" width="150" />
          <template v-if="changeRows.mode === 'diff'">
            <el-table-column prop="from" label="Sebelum" min-width="140" />
            <el-table-column prop="to" label="Sesudah" min-width="140" />
          </template>
          <el-table-column v-else prop="to" :label="changeRows.mode" min-width="260" />
        </el-table>
      </template>

      <template v-if="record.permissions && typeof record.permissions === 'object'">
        <h4>Hak Akses</h4>
        <PermissionMatrix :model-value="record.permissions" :full="!!record.isSystem" readonly />
      </template>

      <template v-if="Array.isArray(record.items)">
        <h4>Rincian Item</h4>
        <el-table :data="record.items" size="small" border>
          <el-table-column prop="name" label="Menu" min-width="160" />
          <el-table-column prop="note" label="Catatan" min-width="120" />
          <el-table-column prop="qty" label="Qty" width="60" />
          <el-table-column label="Harga" width="110"><template #default="{ row }">{{ f.rupiah(row.price) }}</template></el-table-column>
        </el-table>
        <p><strong>Subtotal:</strong> {{ f.rupiah(record.subtotal) }} · <strong>Diskon:</strong> {{ f.rupiah(record.voucherDiscount) }} · <strong>Total:</strong> {{ f.rupiah(record.total) }}</p>
      </template>

      <template v-if="history.length">
        <h4>Riwayat</h4>
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item v-for="h in history" :key="h.label" :label="h.label">{{ h.value }}</el-descriptions-item>
        </el-descriptions>
        <p class="muted">Nama admin diambil dari audit log; data dari seed / sistem tidak memiliki nama pengubah.</p>
      </template>
    </template>
  </el-drawer>
</template>

<style scoped>
.muted {
  margin-top: 6px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>
