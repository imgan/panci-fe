<!-- Logo resmi Pancious (PNG transparan: ikon goresan hitam + tulisan script merah).
     iconOnly (sidebar diciutkan) = hanya bagian ikon (±22% kiri gambar). -->
<script setup>
import logo from '@/assets/pancious-logo.png';

defineProps({
  height: { type: Number, default: 36 },
  iconOnly: Boolean,
});

// Rasio gambar 2735 x 843; ikon menempati ±605 px pertama
const RATIO = 2735 / 843;
const ICON_RATIO = 605 / 843;
</script>

<template>
  <div
    class="brand-logo"
    :style="{ height: `${height}px`, width: `${Math.round(height * (iconOnly ? ICON_RATIO : RATIO))}px` }"
    role="img"
    aria-label="Pancious"
  >
    <img :src="logo" alt="Pancious" :style="{ height: `${height}px`, width: `${Math.round(height * RATIO)}px` }" />
  </div>
</template>

<style scoped>
.brand-logo {
  display: inline-block;
  overflow: hidden;
  flex-shrink: 0;
  line-height: 0;
}
.brand-logo img {
  display: block;
  max-width: none;
}
</style>
