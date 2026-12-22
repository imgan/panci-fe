<!-- Render nilai sel tabel/detail sesuai tipe kolom -->
<script setup>
import { computed, ref } from 'vue';

import { assetUrl } from '@/api/http';
import noImage from '@/assets/no-image.svg';
import { useAuthStore } from '@/stores/auth';
import * as f from '@/utils/format';

// preview: gambar bisa diklik (ikon mata) untuk dibuka fullscreen — dipakai di drawer detail
const props = defineProps({ row: { type: Object, required: true }, col: { type: Object, required: true }, preview: Boolean });

const value = computed(() => f.getPath(props.row, props.col.key));
const viewer = ref(false);
const broken = ref(false);
const option = computed(() => props.col.options?.find((o) => o.value === value.value));
// col.link = { to: (row) => path | null, resource }: nilai jadi link (mis. nama member → detail member) bila admin punya akses view ke resource tujuan
const auth = useAuthStore();
const linkTo = computed(() => {
  const l = props.col.link;
  if (!l || value.value == null || value.value === '' || (l.resource && !auth.can(l.resource))) return null;
  return l.to(props.row) || null;
});
</script>

<template>
  <router-link v-if="linkTo" :to="linkTo" class="cell-link" @click.stop>{{ col.format ? col.format(value, row) : value }}</router-link>
  <template v-else-if="col.format">{{ col.format(value, row) }}</template>
  <template v-else-if="col.type === 'image' && preview && value && !broken">
    <button type="button" class="thumb-preview" title="Lihat gambar" @click="viewer = true">
      <img :src="assetUrl(value)" alt="" class="thumb lg" @error="broken = true" />
      <span class="thumb-eye"><el-icon :size="20"><View /></el-icon></span>
    </button>
    <el-image-viewer v-if="viewer" :url-list="[assetUrl(value)]" teleported hide-on-click-modal @close="viewer = false" />
  </template>
  <img
    v-else-if="col.type === 'image'"
    :src="value ? assetUrl(value) : noImage"
    :alt="value ? '' : 'No Image'"
    class="thumb"
    loading="lazy"
    @error="(e) => { if (!e.target.dataset.fallback) { e.target.dataset.fallback = '1'; e.target.src = noImage; } }"
  />
  <span v-else-if="col.type === 'color' && value" class="color-cell"><i :style="{ background: value }" />{{ value }}</span>
  <span v-else-if="col.type === 'color'" class="muted">{{ col.empty ?? '-' }}</span>
  <template v-else-if="col.type === 'segment'">
    <el-tooltip v-if="col.segment(row)" placement="top" :show-after="150" popper-class="segment-tip">
      <template #content>
        <strong>{{ col.segment(row).title }}</strong>
        <div style="max-width: 280px; margin-top: 4px; line-height: 1.45">{{ col.segment(row).rule }}</div>
      </template>
      <span class="segment-cell">
        <span class="segment-icon" :class="`is-${col.segment(row).color}`">{{ col.segment(row).icon }}</span>
        <span v-if="row.segment === 'COMEBACK' && row.segmentDays" class="segment-days">≥{{ row.segmentDays }} hari</span>
      </span>
    </el-tooltip>
    <span v-else class="muted">{{ col.empty ?? '-' }}</span>
  </template>
  <el-tag v-else-if="col.type === 'badge'" :type="col.badge(value, row).color" size="small">{{ col.badge(value, row).label }}</el-tag>
  <div v-else-if="col.type === 'progress'" class="progress-cell">
    <el-progress :percentage="col.progress(row).percent" :stroke-width="8" :show-text="false" color="#2a78d6" />
    <span>{{ col.progress(row).percent }}% · {{ col.progress(row).text }}</span>
  </div>
  <el-tag v-else-if="col.type === 'bool'" :type="value ? col.trueType ?? 'success' : 'info'" size="small" effect="light">
    {{ value ? col.trueLabel ?? 'Aktif' : col.falseLabel ?? 'Nonaktif' }}
  </el-tag>
  <el-tag v-else-if="col.type === 'enum'" :type="option?.color ?? 'info'" size="small">{{ option?.label ?? value }}</el-tag>
  <el-tag v-else-if="col.type === 'tag' && value" size="small" effect="plain">{{ value }}</el-tag>
  <!-- Daftar tag [{ id, name, color }] (mis. tag member) -->
  <span v-else-if="col.type === 'tags' && value?.length" class="tag-list">
    <el-tag v-for="t in value" :key="t.id" size="small" effect="plain" :style="t.color ? { color: t.color, borderColor: t.color } : null">{{ t.name }}</el-tag>
  </span>
  <span v-else-if="col.type === 'tags'" class="muted">{{ col.empty ?? '-' }}</span>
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
.cell-link {
  color: var(--el-color-primary);
  font-weight: 600;
  text-decoration: none;
}
.cell-link:hover {
  text-decoration: underline;
}
.tag-list {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}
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
.thumb.lg {
  width: 120px;
  height: 68px;
}
.thumb-preview {
  position: relative;
  display: inline-block;
  padding: 0;
  border: 0;
  background: none;
  border-radius: 6px;
  overflow: hidden;
  cursor: zoom-in;
}
.thumb-eye {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #fff;
  background: rgba(0, 0, 0, 0.35);
  transition: background 0.15s;
}
.thumb-preview:hover .thumb-eye,
.thumb-preview:focus-visible .thumb-eye {
  background: rgba(0, 0, 0, 0.55);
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
.segment-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: help;
}
.segment-icon {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
}
.segment-icon.is-success {
  background: var(--el-color-success);
}
.segment-icon.is-warning {
  background: var(--el-color-warning);
}
.segment-days {
  font-size: 12px;
  color: var(--pc-muted);
}
.progress-cell span {
  color: var(--pc-muted);
}
</style>
