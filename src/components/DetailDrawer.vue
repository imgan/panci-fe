<!-- Drawer detail record (read-only): kolom tabel, field tambahan berlabel Indonesia, raw JSON, perubahan audit, item struk & riwayat -->
<script setup>
import { ElMessage } from 'element-plus';
import { computed } from 'vue';

import * as f from '@/utils/format';
import CellValue from './CellValue.vue';
import PermissionMatrix from './PermissionMatrix.vue';

const props = defineProps({
  modelValue: Boolean,
  title: { type: String, default: 'Detail' },
  record: { type: Object, default: null },
  columns: { type: Array, default: () => [] },
  // Field yang ditampilkan sebagai raw JSON (mis. request/response API): [{ key, label }]
  jsonFields: { type: Array, default: () => [] },
  // (record) => string perintah cURL; diisi = tombol "Copy as cURL" di samping tombol Salin (mis. Log API ESB)
  curl: { type: Function, default: null },
  size: { type: String, default: '520px' },
});
const emit = defineEmits(['update:modelValue']);

// Blok raw JSON: field kosong (null/undefined) tidak ditampilkan
const jsonBlocks = computed(() =>
  props.jsonFields
    .filter((j) => props.record && props.record[j.key] != null)
    .map((j) => ({ ...j, text: typeof props.record[j.key] === 'string' ? props.record[j.key] : JSON.stringify(props.record[j.key], null, 2) })),
);
const curlText = computed(() => (props.curl && props.record ? props.curl(props.record) : null));
async function copyCurl() {
  try {
    await navigator.clipboard.writeText(curlText.value);
    ElMessage.success('cURL disalin. Ganti <API_KEY> dengan API key sebelum dijalankan');
  } catch {
    ElMessage.warning('Gagal menyalin, salin manual');
  }
}
async function copyJson(text) {
  try {
    await navigator.clipboard.writeText(text);
    ElMessage.success('JSON disalin');
  } catch {
    ElMessage.warning('Gagal menyalin');
  }
}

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
  isSuspicious: 'Mencurigakan',
  isSystem: 'Role Sistem',
  featured: 'Featured',
  limited: 'Promo Terbatas',
  nickname: 'Nama Panggilan',
  birthDate: 'Tanggal Lahir',
  gender: 'Jenis Kelamin',
  referralCode: 'Kode Referral',
  pointsExpiry: 'Poin Terdekat Hangus',
  tierEvaluatedAt: 'Tier Dievaluasi',
  address: 'Alamat',
  area: 'Area',
  rating: 'Rating',
  openHours: 'Jam Buka',
  phone: 'No. Telepon',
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
  printFrontKitchen: 'Printer Front Kitchen',
  printBackKitchen: 'Printer Back Kitchen',
  printBar: 'Printer Bar',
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
const HIDDEN = new Set(['id', 'items', 'changes', 'payload', 'permissions', 'createdAt', 'updatedAt', 'passwordHash', 'keyHash', 'foodPreferences', 'printFrontKitchen', 'printBackKitchen', 'printBar', 'merchantIds']);

// Label fallback: camelCase -> kata terpisah
const humanize = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
const label = (k) => LABELS[k] ?? humanize(k);

// Field tambahan: sembunyikan id, id relasi, field internal & yang sudah tampil di kolom
const extra = computed(() => {
  if (!props.record) return [];
  const shown = new Set([...props.columns.map((c) => c.key.split('.')[0]), ...props.jsonFields.map((j) => j.key)]);
  return Object.entries(props.record).filter(
    ([k, v]) => !shown.has(k) && !HIDDEN.has(k) && !k.startsWith('_') && !/Id$/.test(k) && (v == null || typeof v !== 'object' || Array.isArray(v)),
  );
});

const fmtExtra = (k, v) => {
  if (v == null || v === '') return '-';
  if (Array.isArray(v)) return v.length ? (typeof v[0] === 'object' ? JSON.stringify(v) : v.join(', ')) : '-';
  if (MONEY.has(k)) return f.rupiah(v);
  if (k === 'birthDate') return f.date(v);
  if (/phone$|^whatsapp$/i.test(k) && typeof v === 'string') return f.toLocalPhone(v) || '-';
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
  <el-drawer :model-value="modelValue" :title="title" :size="size" @update:model-value="emit('update:modelValue', $event)">
    <template v-if="record">
      <el-descriptions :column="1" border>
        <el-descriptions-item v-for="c in columns" :key="c.key" :label="c.label">
          <CellValue :row="record" :col="c" preview />
        </el-descriptions-item>
        <el-descriptions-item v-for="[k, v] in extra" :key="k" :label="label(k)">{{ fmtExtra(k, v) }}</el-descriptions-item>
      </el-descriptions>

      <div v-for="j in jsonBlocks" :key="j.key" class="json-block">
        <div class="json-head">
          <h4>{{ j.label }}</h4>
          <div class="json-actions">
            <el-button v-if="curlText" size="small" :icon="'Promotion'" @click="copyCurl">Copy as cURL</el-button>
            <el-button size="small" :icon="'DocumentCopy'" @click="copyJson(j.text)">Salin</el-button>
          </div>
        </div>
        <pre class="json">{{ j.text }}</pre>
      </div>
      <p v-if="jsonFields.length && !jsonBlocks.length" class="muted">Tidak ada data JSON.</p>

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
.json-block {
  margin-top: 16px;
}
.json-actions {
  display: flex;
  gap: 6px;
}
.json-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.json-head h4 {
  margin: 0;
}
.json {
  margin: 8px 0 0;
  padding: 12px;
  max-height: 420px;
  overflow: auto;
  border-radius: 8px;
  border: 1px solid var(--el-border-color);
  background: var(--el-fill-color-lighter);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  white-space: pre;
  user-select: text;
}
.muted {
  margin-top: 6px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>
