<!-- Halaman 404 -->
<template>
  <div style="min-height: 100vh; display: grid; place-items: center">
    <el-result icon="warning" title="404" sub-title="Halaman tidak ditemukan">
      <template #extra><el-button type="primary" @click="$router.push('/')">Kembali ke Dashboard</el-button></template>
    </el-result>
  </div>
</template>
