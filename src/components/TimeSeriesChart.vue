<!-- Grafik deret waktu SVG (kolom bertumpuk atau garis) + tooltip hover + tampilan tabel.
     series: [{ key, label, color, values: number[] }], labels: string[] (label tiap titik) -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps({
  labels: { type: Array, required: true },
  tooltipLabels: { type: Array, default: null },
  series: { type: Array, required: true },
  type: { type: String, default: 'bar' }, // 'bar' (bertumpuk) | 'line'
  height: { type: Number, default: 260 },
  format: { type: Function, default: (v) => Number(v).toLocaleString('id-ID') },
  axisFormat: { type: Function, default: null },
  totalLabel: { type: String, default: '' }, // tampilkan baris total di tooltip (khusus bar bertumpuk)
});

const wrap = ref(null);
const width = ref(600);
const hover = ref(null);
const showTable = ref(false);
let ro;

onMounted(() => {
  ro = new ResizeObserver(([e]) => (width.value = Math.max(280, e.contentRect.width)));
  ro.observe(wrap.value);
});
onBeforeUnmount(() => ro?.disconnect());

const PAD = { top: 12, right: 12, bottom: 28, left: 56 };
const n = computed(() => props.labels.length);
const plotW = computed(() => width.value - PAD.left - PAD.right);
const plotH = computed(() => props.height - PAD.top - PAD.bottom);
const band = computed(() => plotW.value / Math.max(1, n.value));

const totals = computed(() => props.labels.map((_, i) => props.series.reduce((s, x) => s + (x.values[i] ?? 0), 0)));
const rawMax = computed(() => (props.type === 'bar' ? Math.max(0, ...totals.value) : Math.max(0, ...props.series.flatMap((s) => s.values))));

// Skala y "bulat": 4 interval dengan langkah 1/2/2.5/5 × 10^k
const ticks = computed(() => {
  const max = rawMax.value || 1;
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw);
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
});
const yMax = computed(() => ticks.value[ticks.value.length - 1] || 1);
const y = (v) => PAD.top + plotH.value - (v / yMax.value) * plotH.value;
const xCenter = (i) => PAD.left + band.value * (i + 0.5);
const axisFmt = computed(() => props.axisFormat ?? props.format);

// Label sumbu x: maksimal ~8 label agar tidak bertabrakan
const xLabelEvery = computed(() => Math.max(1, Math.ceil(n.value / Math.max(2, Math.floor(plotW.value / 70)))));

// Kolom bertumpuk: lebar ≤ 24px, celah 2px antar segmen, ujung atas membulat 4px
const barW = computed(() => Math.max(2, Math.min(24, band.value * 0.6)));
function roundedTop(x, yTop, w, h, r) {
  const rr = Math.min(r, w / 2, h);
  const b = yTop + h;
  return `M${x},${b}V${yTop + rr}Q${x},${yTop} ${x + rr},${yTop}H${x + w - rr}Q${x + w},${yTop} ${x + w},${yTop + rr}V${b}Z`;
}
const bars = computed(() => {
  if (props.type !== 'bar') return [];
  const out = [];
  props.labels.forEach((_, i) => {
    let acc = 0;
    const segs = props.series.map((s) => ({ s, v: s.values[i] ?? 0 })).filter((x) => x.v > 0);
    segs.forEach((seg, j) => {
      const isTop = j === segs.length - 1;
      const yTop = y(acc + seg.v);
      const yBottom = y(acc) - (j > 0 ? 2 : 0); // celah 2px di atas segmen bawahnya
      const h = Math.max(0, yBottom - yTop);
      acc += seg.v;
      if (h <= 0) return;
      const x = xCenter(i) - barW.value / 2;
      out.push({ key: `${i}-${seg.s.key}`, color: seg.s.color, d: isTop ? roundedTop(x, yTop, barW.value, h, 4) : `M${x},${yTop}h${barW.value}v${h}h${-barW.value}Z` });
    });
  });
  return out;
});

const lines = computed(() =>
  props.type !== 'line'
    ? []
    : props.series.map((s) => ({ ...s, d: s.values.map((v, i) => `${i ? 'L' : 'M'}${xCenter(i)},${y(v ?? 0)}`).join('') })),
);

function onMove(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  const i = Math.floor((e.clientX - rect.left - PAD.left) / band.value);
  hover.value = i >= 0 && i < n.value ? i : null;
}

const tip = computed(() => {
  const i = hover.value;
  if (i == null) return null;
  const left = xCenter(i);
  return {
    i,
    title: (props.tooltipLabels ?? props.labels)[i],
    rows: props.series.map((s) => ({ label: s.label, color: s.color, value: props.format(s.values[i] ?? 0) })),
    total: props.totalLabel ? props.format(totals.value[i]) : null,
    style: left > width.value / 2 ? { right: `${width.value - left + 12}px` } : { left: `${left + 12}px` },
  };
});
</script>

<template>
  <div class="ts-chart">
    <div class="ts-head">
      <div class="legend">
        <span v-for="s in series.length > 1 ? series : []" :key="s.key" class="key">
          <i :class="type" :style="{ background: s.color }" />{{ s.label }}
        </span>
      </div>
      <el-button link size="small" @click="showTable = !showTable">{{ showTable ? 'Lihat grafik' : 'Lihat tabel' }}</el-button>
    </div>

    <div v-show="!showTable" ref="wrap" class="plot" :style="{ height: `${height}px` }">
      <svg :width="width" :height="height" role="img" @mousemove="onMove" @mouseleave="hover = null">
        <g class="grid">
          <template v-for="t in ticks" :key="t">
            <line :x1="PAD.left" :x2="width - PAD.right" :y1="y(t)" :y2="y(t)" />
            <text :x="PAD.left - 8" :y="y(t)" text-anchor="end" dominant-baseline="middle">{{ axisFmt(t) }}</text>
          </template>
        </g>
        <g class="xaxis">
          <template v-for="(l, i) in labels" :key="i">
            <text v-if="i % xLabelEvery === 0" :x="xCenter(i)" :y="height - 8" text-anchor="middle">{{ l }}</text>
          </template>
        </g>
        <rect v-if="tip" class="hover-band" :x="PAD.left + band * tip.i" :y="PAD.top" :width="band" :height="plotH" />
        <path v-for="b in bars" :key="b.key" :d="b.d" :fill="b.color" />
        <template v-for="l in lines" :key="l.key">
          <path :d="l.d" :stroke="l.color" class="line" />
          <circle v-if="tip" :cx="xCenter(tip.i)" :cy="y(l.values[tip.i] ?? 0)" r="4.5" :fill="l.color" class="dot" />
        </template>
        <line v-if="tip && type === 'line'" class="crosshair" :x1="xCenter(tip.i)" :x2="xCenter(tip.i)" :y1="PAD.top" :y2="PAD.top + plotH" />
      </svg>
      <div v-if="tip" class="tooltip" :style="tip.style">
        <strong>{{ tip.title }}</strong>
        <div v-for="r in tip.rows" :key="r.label" class="row">
          <span><i :class="type" :style="{ background: r.color }" />{{ r.label }}</span><b>{{ r.value }}</b>
        </div>
        <div v-if="tip.total" class="row total"><span>{{ totalLabel }}</span><b>{{ tip.total }}</b></div>
      </div>
    </div>

    <el-table v-if="showTable" :data="labels.map((l, i) => ({ i, l }))" size="small" :max-height="height" border>
      <el-table-column label="Periode" min-width="120"><template #default="{ row }">{{ (tooltipLabels ?? labels)[row.i] }}</template></el-table-column>
      <el-table-column v-for="s in series" :key="s.key" :label="s.label" align="right" min-width="120">
        <template #default="{ row }">{{ format(s.values[row.i] ?? 0) }}</template>
      </el-table-column>
      <el-table-column v-if="totalLabel" :label="totalLabel" align="right" min-width="120">
        <template #default="{ row }">{{ format(totals[row.i]) }}</template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped>
.ts-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 24px;
  margin-bottom: 4px;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 12px;
  color: var(--pc-muted);
}
.key,
.row span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
i.bar {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}
i.line {
  width: 14px;
  height: 3px;
  border-radius: 2px;
}
.plot {
  position: relative;
  width: 100%;
}
svg {
  display: block;
  overflow: visible;
}
.grid line {
  stroke: #eceff5;
  stroke-width: 1;
}
text {
  fill: #6b6b75;
  font-size: 11px;
}
.hover-band {
  fill: rgba(17, 28, 45, 0.04);
}
.line {
  fill: none;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.dot {
  stroke: #fff;
  stroke-width: 2;
}
.crosshair {
  stroke: #c9ced8;
  stroke-width: 1;
}
.tooltip {
  position: absolute;
  top: 8px;
  min-width: 180px;
  padding: 10px 12px;
  background: #fff;
  border: 1px solid #e7eeff;
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(17, 28, 45, 0.12);
  font-size: 12px;
  pointer-events: none;
  z-index: 2;
}
.tooltip strong {
  display: block;
  margin-bottom: 6px;
}
.row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 2px 0;
  color: var(--pc-muted);
}
.row b {
  color: var(--pc-on-surface);
}
.row.total {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px solid #eceff5;
}
</style>
