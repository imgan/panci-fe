<!-- Drawer detail record (read-only) + tabel item untuk receipt -->
<script setup>
import { computed } from 'vue';

import * as f from '@/utils/format';
import CellValue from './CellValue.vue';

const props = defineProps({
  modelValue: Boolean,
  title: { type: String, default: 'Detail' },
  record: { type: Object, default: null },
  columns: { type: Array, default: () => [] },
});
const emit = defineEmits(['update:modelValue']);

// Field tambahan yang tidak ada di kolom tabel
const extra = computed(() => {
  if (!props.record) return [];
  const shown = new Set(props.columns.map((c) => c.key.split('.')[0]));
  return Object.entries(props.record).filter(([k, v]) => !shown.has(k) && !['items', '_count'].includes(k) && (v == null || typeof v !== 'object' || v instanceof Array));
});

const fmtExtra = (k, v) => {
  if (v == null || v === '') return '-';
  if (Array.isArray(v)) return v.length ? (typeof v[0] === 'object' ? JSON.stringify(v) : v.join(', ')) : '-';
  if (/At$|Date$|Until$|Expiry$/.test(k)) return f.datetime(v);
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
  return String(v);
};
</script>

<template>
  <el-drawer :model-value="modelValue" :title="title" size="520px" @update:model-value="emit('update:modelValue', $event)">
    <template v-if="record">
      <el-descriptions :column="1" border>
        <el-descriptions-item v-for="c in columns" :key="c.key" :label="c.label">
          <CellValue :row="record" :col="c" />
        </el-descriptions-item>
        <el-descriptions-item v-for="[k, v] in extra" :key="k" :label="k">{{ fmtExtra(k, v) }}</el-descriptions-item>
      </el-descriptions>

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
    </template>
  </el-drawer>
</template>
