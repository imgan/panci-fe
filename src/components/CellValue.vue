<!-- Render nilai sel tabel/detail sesuai tipe kolom -->
<script setup>
import { computed } from 'vue';

import { assetUrl } from '@/api/http';
import * as f from '@/utils/format';

const props = defineProps({ row: { type: Object, required: true }, col: { type: Object, required: true } });

const value = computed(() => f.getPath(props.row, props.col.key));
const option = computed(() => props.col.options?.find((o) => o.value === value.value));
</script>

<template>
  <template v-if="col.format">{{ col.format(value, row) }}</template>
  <img v-else-if="col.type === 'image' && value" :src="assetUrl(value)" alt="" class="thumb" loading="lazy" />
  <span v-else-if="col.type === 'image'" class="muted">-</span>
  <span v-else-if="col.type === 'color' && value" class="color-cell"><i :style="{ background: value }" />{{ value }}</span>
  <span v-else-if="col.type === 'color'" class="muted">{{ col.empty ?? '-' }}</span>
  <el-tag v-else-if="col.type === 'badge'" :type="col.badge(value, row).color" size="small">{{ col.badge(value, row).label }}</el-tag>
  <div v-else-if="col.type === 'progress'" class="progress-cell">
    <el-progress :percentage="col.progress(row).percent" :stroke-width="8" :show-text="false" color="#2a78d6" />
    <span>{{ col.progress(row).percent }}% · {{ col.progress(row).text }}</span>
  </div>
  <el-tag v-else-if="col.type === 'bool'" :type="value ? 'success' : 'info'" size="small" effect="light">
    {{ value ? col.trueLabel ?? 'Aktif' : col.falseLabel ?? 'Nonaktif' }}
  </el-tag>
  <el-tag v-else-if="col.type === 'enum'" :type="option?.color ?? 'info'" size="small">{{ option?.label ?? value }}</el-tag>
  <el-tag v-else-if="col.type === 'tag' && value" size="small" effect="plain">{{ value }}</el-tag>
  <span v-else-if="col.type === 'points'" :class="value > 0 ? 'pts-plus' : 'pts-minus'">{{ value > 0 ? '+' : '' }}{{ f.num(value) }}</span>
  <template v-else-if="col.type === 'number'">{{ f.num(value) }}</template>
  <template v-else-if="col.type === 'currency'">{{ f.rupiah(value) }}</template>
  <span v-else-if="col.empty && (value == null || value === '')" class="muted">{{ col.empty }}</span>
  <template v-else-if="col.type === 'date'">{{ f.date(value) }}</template>
  <template v-else-if="col.type === 'datetime'">{{ f.datetime(value) }}</template>
  <span v-else-if="value == null || value === ''" class="muted">{{ col.empty ?? '-' }}</span>
  <template v-else>{{ value }}</template>
</template>

<style scoped>
.progress-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
}
.thumb {
  width: 64px;
  height: 36px;
  object-fit: cover;
  border-radius: 6px;
  display: block;
}
.color-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12px;
}
.color-cell i {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 1px solid var(--el-border-color);
}
.progress-cell span {
  color: var(--pc-muted);
}
</style>
