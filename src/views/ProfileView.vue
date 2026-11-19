<!-- Profil admin & ganti password -->
<script setup>
import { ElMessage } from 'element-plus';
import { reactive, ref } from 'vue';

import { authApi } from '@/api';
import { useAuthStore } from '@/stores/auth';
import { datetime } from '@/utils/format';

const auth = useAuthStore();
const formRef = ref();
const saving = ref(false);
const form = reactive({ currentPassword: '', newPassword: '', confirm: '' });
const rules = {
  currentPassword: [{ required: true, message: 'Wajib Diisi', trigger: 'blur' }],
  newPassword: [
    { required: true, message: 'Wajib Diisi', trigger: 'blur' },
    { min: 8, message: 'Minimal 8 karakter', trigger: 'blur' },
  ],
  confirm: [
    { required: true, message: 'Wajib Diisi', trigger: 'blur' },
    { validator: (_r, v, cb) => (v === form.newPassword ? cb() : cb(new Error('Konfirmasi tidak sama'))), trigger: 'blur' },
  ],
};

async function submit() {
  await formRef.value.validate();
  saving.value = true;
  try {
    await authApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
    ElMessage.success('Password berhasil diubah');
    formRef.value.resetFields();
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div>
    <div class="page-header"><div><h1>Profil Admin</h1><p>Informasi akun & keamanan</p></div></div>
    <el-row :gutter="16">
      <el-col :xs="24" :md="10" style="margin-bottom: 16px">
        <div class="card">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="Nama">{{ auth.admin?.name }}</el-descriptions-item>
            <el-descriptions-item label="Email">{{ auth.admin?.email }}</el-descriptions-item>
            <el-descriptions-item label="Role"><el-tag>{{ auth.admin?.role?.name }}</el-tag></el-descriptions-item>
            <el-descriptions-item label="Login Terakhir">{{ datetime(auth.admin?.lastLoginAt) }}</el-descriptions-item>
          </el-descriptions>
        </div>
      </el-col>
      <el-col :xs="24" :md="14">
        <div class="card">
          <h3 style="margin-top: 0">Ganti Password</h3>
          <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
            <el-form-item label="Password Lama" prop="currentPassword"><el-input v-model="form.currentPassword" type="password" show-password placeholder="Masukkan password lama" /></el-form-item>
            <el-form-item label="Password Baru" prop="newPassword"><el-input v-model="form.newPassword" type="password" show-password placeholder="Min. 8 karakter" /></el-form-item>
            <el-form-item label="Konfirmasi Password Baru" prop="confirm"><el-input v-model="form.confirm" type="password" show-password placeholder="Ulangi password baru" /></el-form-item>
            <el-button type="primary" :loading="saving" @click="submit">Simpan Password</el-button>
          </el-form>
        </div>
      </el-col>
    </el-row>
  </div>
</template>
