<!-- Halaman login admin CMS -->
<script setup>
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const formRef = ref();
const loading = ref(false);
const error = ref('');
const form = reactive({ email: '', password: '' });
const rules = {
  email: [{ required: true, type: 'email', message: 'Email tidak valid', trigger: 'blur' }],
  password: [{ required: true, message: 'Password wajib diisi', trigger: 'blur' }],
};

async function submit() {
  await formRef.value.validate();
  loading.value = true;
  error.value = '';
  try {
    await auth.login(form.email, form.password);
    router.replace(route.query.redirect || '/');
  } catch (e) {
    error.value = e.message ?? 'Login gagal';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="login">
    <div class="panel">
      <div class="brand">
        <div class="logo"><el-icon><Food /></el-icon></div>
        <div>
          <h2>Pancious CMS</h2>
          <span>BitePoints · RasaClub Culinary Rewards</span>
        </div>
      </div>
      <h1>Selamat Datang Kembali!</h1>
      <p class="muted">Masuk untuk mengelola member, reward, voucher & promo.</p>
      <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" style="margin-bottom: 16px" />
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="submit">
        <el-form-item label="Email" prop="email">
          <el-input v-model="form.email" placeholder="admin@pancious.id" :prefix-icon="'Message'" autocomplete="username" />
        </el-form-item>
        <el-form-item label="Password" prop="password">
          <el-input v-model="form.password" type="password" show-password placeholder="••••••••" :prefix-icon="'Lock'" autocomplete="current-password" />
        </el-form-item>
        <el-button type="primary" native-type="submit" :loading="loading" style="width: 100%">Masuk</el-button>
      </el-form>
    </div>
  </div>
</template>

<style scoped lang="scss">
.login {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 16px;
  background: radial-gradient(circle at 10% 10%, #ffe9dc, transparent 40%), radial-gradient(circle at 90% 90%, #fff1e6, transparent 40%), var(--pc-surface);
}
.panel {
  width: 100%;
  max-width: 420px;
  background: #fff;
  border: 1px solid #e7eeff;
  border-radius: 24px;
  padding: 32px;
  box-shadow: 0 20px 40px rgba(163, 57, 0, 0.08);
  h1 { margin: 24px 0 4px; font-size: 24px; letter-spacing: -0.02em; }
  p { margin: 0 0 20px; }
}
.brand {
  display: flex;
  gap: 12px;
  align-items: center;
  h2 { margin: 0; color: var(--el-color-primary); font-size: 18px; }
  span { font-size: 12px; color: var(--pc-muted); }
}
.logo {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #fff;
  font-size: 22px;
  background: linear-gradient(135deg, #a33900, #cc4900);
}
</style>
