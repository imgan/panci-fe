<!-- Atur password baru admin CMS dari link reset di email (?token=...) -->
<script setup>
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { authApi } from '@/api';
import BrandLogo from '@/components/BrandLogo.vue';
import { useFormValidity } from '@/composables/useFormValidity';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const token = typeof route.query.token === 'string' ? route.query.token : '';

// checking → form → done | invalid
const state = ref('checking');
const account = ref(null);
const formRef = ref();
const saving = ref(false);
const error = ref('');
const form = reactive({ newPassword: '', confirmPassword: '' });
const T = ['blur', 'change'];
const rules = {
  newPassword: [
    { required: true, message: 'Wajib Diisi', trigger: T },
    { min: 8, message: 'Minimal 8 karakter', trigger: T },
    { max: 72, message: 'Maksimal 72 karakter', trigger: T },
  ],
  confirmPassword: [
    { required: true, message: 'Wajib Diisi', trigger: T },
    { validator: (_r, v, cb) => (v === form.newPassword ? cb() : cb(new Error('Konfirmasi tidak sama'))), trigger: T },
  ],
};
const { invalid } = useFormValidity(form, rules);

const isLinkError = (e) => /reset link/i.test(e?.message ?? '');
// Token tidak ikut tersimpan di riwayat browser setelah dicek / dipakai
const dropToken = () => router.replace({ name: 'reset-password' });

onMounted(async () => {
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) {
    state.value = 'invalid';
    return;
  }
  try {
    account.value = (await authApi.resetInfo(token)).data;
    state.value = 'form';
  } catch (e) {
    state.value = isLinkError(e) ? 'invalid' : 'error';
    if (state.value === 'invalid') dropToken();
  }
});

async function submit() {
  await formRef.value.validate();
  saving.value = true;
  error.value = '';
  try {
    await authApi.resetPassword({ token, ...form });
    // Sesi lama (termasuk di browser ini) tidak berlaku lagi setelah reset
    auth.logout();
    state.value = 'done';
    dropToken();
  } catch (e) {
    if (isLinkError(e)) {
      state.value = 'invalid';
      dropToken();
    } else {
      error.value = e?.errors?.[0]?.message === "Passwords don't match" ? 'Konfirmasi tidak sama' : 'Gagal menyimpan password. Coba lagi.';
    }
  } finally {
    saving.value = false;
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

      <template v-if="state === 'checking'">
        <h1>Atur Password Baru</h1>
        <p class="muted">Memeriksa link reset…</p>
      </template>

      <template v-else-if="state === 'form'">
        <h1>Atur Password Baru</h1>
        <p class="muted">
          Untuk akun <b>{{ account?.email }}</b>. Setelah disimpan, semua sesi login CMS akun ini akan keluar.
        </p>
        <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" style="margin-bottom: 16px" />
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large" @submit.prevent="submit">
          <el-form-item label="Password Baru" prop="newPassword">
            <el-input v-model="form.newPassword" type="password" show-password placeholder="Min. 8 karakter" :prefix-icon="'Lock'" autocomplete="new-password" />
          </el-form-item>
          <el-form-item label="Konfirmasi Password Baru" prop="confirmPassword">
            <el-input v-model="form.confirmPassword" type="password" show-password placeholder="Ulangi password baru" :prefix-icon="'Lock'" autocomplete="new-password" />
          </el-form-item>
          <el-button type="primary" native-type="submit" :loading="saving" :disabled="invalid" style="width: 100%">Simpan Password</el-button>
        </el-form>
      </template>

      <template v-else-if="state === 'done'">
        <h1>Password Berhasil Diubah</h1>
        <el-alert title="Silakan login dengan password baru kamu." type="success" show-icon :closable="false" style="margin-bottom: 16px" />
        <el-button type="primary" style="width: 100%" @click="router.push({ name: 'login' })">Ke Halaman Login</el-button>
      </template>

      <template v-else-if="state === 'invalid'">
        <h1>Link Tidak Berlaku</h1>
        <el-alert title="Link reset password tidak valid, sudah dipakai, atau sudah kedaluwarsa." type="error" show-icon :closable="false" style="margin-bottom: 16px" />
        <el-button type="primary" style="width: 100%" @click="router.push({ name: 'forgot-password' })">Minta Link Baru</el-button>
      </template>

      <template v-else>
        <h1>Atur Password Baru</h1>
        <el-alert title="Tidak dapat terhubung ke server. Periksa koneksi lalu buka link dari email lagi." type="error" show-icon :closable="false" />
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
