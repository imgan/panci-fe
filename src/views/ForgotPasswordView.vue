<!-- Lupa password admin CMS: kirim link reset ke email admin -->
<script setup>
import { reactive, ref } from 'vue';
import { useRoute } from 'vue-router';

import { authApi } from '@/api';
import BrandLogo from '@/components/BrandLogo.vue';
import { useFormValidity } from '@/composables/useFormValidity';

const route = useRoute();
const formRef = ref();
const loading = ref(false);
const sent = ref(false);
const error = ref('');
const form = reactive({ email: typeof route.query.email === 'string' ? route.query.email : '' });
const rules = {
  email: [
    { required: true, message: 'Wajib Diisi', trigger: ['blur', 'change'] },
    { type: 'email', message: 'Email tidak valid', trigger: ['blur', 'change'] },
  ],
};
const { invalid } = useFormValidity(form, rules);

async function submit() {
  await formRef.value.validate();
  loading.value = true;
  error.value = '';
  try {
    await authApi.forgotPassword(form.email.trim());
    sent.value = true;
  } catch (e) {
    error.value = /too many/i.test(e?.message ?? '') ? 'Terlalu banyak permintaan reset. Coba lagi dalam 1 jam.' : 'Gagal mengirim link reset. Coba lagi beberapa saat lagi.';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="panel">
      <div class="brand">
        <BrandLogo :height="44" />
        <span>CMS Loyalty Member</span>
      </div>

      <template v-if="!sent">
        <h1>Lupa Password</h1>
        <p class="muted">Masukkan email akun CMS kamu. Kami akan mengirim link untuk membuat password baru.</p>
        <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" style="margin-bottom: 16px" />
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="submit">
          <el-form-item label="Email" prop="email">
            <el-input v-model="form.email" placeholder="admin@pancious.id" :prefix-icon="'Message'" autocomplete="username" />
          </el-form-item>
          <el-button type="primary" native-type="submit" :loading="loading" :disabled="invalid" style="width: 100%">Kirim Link Reset</el-button>
        </el-form>
      </template>

      <template v-else>
        <h1>Cek Email Kamu</h1>
        <el-alert type="success" show-icon :closable="false" style="margin-bottom: 16px">
          <template #title>Kalau <b>{{ form.email }}</b> terdaftar sebagai admin aktif, link reset password sudah dikirim ke email tersebut.</template>
        </el-alert>
        <p class="muted">Link berlaku 60 menit dan hanya bisa dipakai sekali. Tidak menerima email? Cek folder spam, atau hubungi Super Admin untuk mengganti password lewat menu Admin CMS.</p>
        <el-button style="width: 100%" @click="sent = false">Kirim Ulang</el-button>
      </template>

      <div class="back"><router-link :to="{ name: 'login' }">← Kembali ke halaman login</router-link></div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.auth-page {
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
  p { margin: 0 0 20px; line-height: 1.5; }
}
.brand {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  span { font-size: 12px; color: var(--pc-muted); }
}
.back {
  margin-top: 20px;
  text-align: center;
  font-size: 13px;
  a { color: var(--el-color-primary); text-decoration: none; font-weight: 600; }
  a:hover { text-decoration: underline; }
}
</style>
