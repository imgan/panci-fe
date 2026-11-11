<!-- Render nilai sel tabel/detail sesuai tipe kolom -->
<script setup>
import { computed } from 'vue';

import * as f from '@/utils/format';

const props = defineProps({ row: { type: Object, required: true }, col: { type: Object, required: true } });

const value = computed(() => f.getPath(props.row, props.col.key));
const option = computed(() => props.col.options?.find((o) => o.value === value.value));
</script>

<template>
  <template v-if="col.format">{{ col.format(value, row) }}</template>
  <el-tag v-else-if="col.type === 'bool'" :type="value ? 'success' : 'info'" size="small" effect="light">
    {{ value ? col.trueLabel ?? 'Aktif' : col.falseLabel ?? 'Nonaktif' }}
  </el-tag>
  <el-tag v-else-if="col.type === 'enum'" :type="option?.color ?? 'info'" size="small">{{ option?.label ?? value }}</el-tag>
  <el-tag v-else-if="col.type === 'tag' && value" size="small" effect="plain">{{ value }}</el-tag>
  <span v-else-if="col.type === 'points'" :class="value > 0 ? 'pts-plus' : 'pts-minus'">{{ value > 0 ? '+' : '' }}{{ f.num(value) }}</span>
  <template v-else-if="col.type === 'number'">{{ f.num(value) }}</template>
  <template v-else-if="col.type === 'currency'">{{ f.rupiah(value) }}</template>
  <template v-else-if="col.type === 'date'">{{ f.date(value) }}</template>
  <template v-else-if="col.type === 'datetime'">{{ f.datetime(value) }}</template>
  <span v-else-if="value == null || value === ''" class="muted">{{ col.empty ?? '-' }}</span>
  <template v-else>{{ value }}</template>
</template>
