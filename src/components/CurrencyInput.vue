<!-- Input nominal Rupiah: tampil "Rp 1.500.000", hanya angka, tanpa nol di depan; v-model berupa Number (atau null bila kosong) -->
<script setup>
import { nextTick, ref, watch } from 'vue';

const props = defineProps({
  placeholder: { type: String, default: '0' },
  max: { type: Number, default: Number.MAX_SAFE_INTEGER },
});
const model = defineModel({ type: Number, default: null });

const format = (n) => (n == null || Number.isNaN(n) ? '' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: 0 }));
const text = ref(format(model.value));
const input = ref();

// Sinkron bila nilai diubah dari luar (mis. form dibuka untuk edit)
watch(model, (v) => {
  if (toNumber(text.value) !== v) text.value = format(v);
});

// Ambil digit saja & buang nol di depan ("007" → 7); kosong → null
function toNumber(str) {
  const digits = String(str ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return digits ? Math.min(Number(digits), props.max) : null;
}

async function onInput(raw) {
  const el = input.value?.input;
  // Posisi kursor dihitung dari jumlah digit di kanan kursor agar tidak lompat saat titik ribuan ditambah
  const caret = el?.selectionStart ?? raw.length;
  const digitsRight = raw.slice(caret).replace(/\D/g, '').length;

  const n = toNumber(raw);
  model.value = n;
  text.value = format(n);

  await nextTick();
  if (!el || document.activeElement !== el) return;
  let pos = text.value.length;
  for (let seen = 0; pos > 0 && seen < digitsRight; pos--) if (/\d/.test(text.value[pos - 1])) seen++;
  el.setSelectionRange(pos, pos);
}

// Tolak tombol non-angka (kecuali navigasi / shortcut)
function onKeydown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
  if (!/\d/.test(e.key)) e.preventDefault();
}
</script>

<template>
  <el-input ref="input" :model-value="text" inputmode="numeric" :placeholder="placeholder" clearable @update:model-value="onInput" @keydown="onKeydown">
    <template #prefix><span class="rp">Rp</span></template>
  </el-input>
</template>

<style scoped>
.rp {
  color: var(--el-text-color-regular);
  font-weight: 500;
}
</style>
