<!-- Logo Pancious: ikon goresan hitam + tulisan script merah.
     Bila file logo resmi (SVG/PNG) tersedia, ganti isi template dengan <img> agar 100% sama. -->
<script setup>
defineProps({
  height: { type: Number, default: 36 },
  iconOnly: Boolean,
});
</script>

<template>
  <div class="brand-logo" :style="{ height: `${height}px` }" aria-label="Pancious">
    <svg class="mark" viewBox="0 0 32 40" :height="height" :width="height * 0.8" aria-hidden="true">
      <path
        d="M9.6 39.2C10.24 30.4 11.52 18.4 12.8 8.8C14.08 0.8 30.72 0.8 29.76 12.8C28.8 24.8 5.76 27.2 2.24 16.8C-0.64 8 14.72 2.4 20.48 11.2C24.32 17.6 18.56 22.4 14.72 19.2"
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
    <span v-if="!iconOnly" class="word" :style="{ fontSize: `${height * 0.9}px` }">Pancious</span>
  </div>
</template>

<style scoped>
.brand-logo {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.mark {
  flex-shrink: 0;
  color: #111;
}
.word {
  font-family: 'Mr Dafoe', 'Brush Script MT', cursive;
  color: #c8102e;
  line-height: 1;
  padding-right: 4px;
}
</style>
