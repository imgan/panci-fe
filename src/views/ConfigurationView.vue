<!-- Konfigurasi aplikasi: konversi Rp → poin & minimal hari terdaftar untuk voucher ulang tahun -->
<script setup>
import { ElMessage } from 'element-plus';
import { computed, onMounted, reactive, ref } from 'vue';

import { configApi } from '@/api';
import CurrencyInput from '@/components/CurrencyInput.vue';
import { useAuthStore } from '@/stores/auth';
import { datetime, num, rupiah } from '@/utils/format';

const auth = useAuthStore();
const canUpdate = computed(() => auth.can('configuration', 'update'));
const loading = ref(true);
const saving = ref(false);
const saved = ref(null);
const form = reactive({ pointEarnRate: null, birthdayMinRegisteredDays: null });

const dirty = computed(() => saved.value && (form.pointEarnRate !== saved.value.pointEarnRate || form.birthdayMinRegisteredDays !== saved.value.birthdayMinRegisteredDays));
const invalid = computed(() => !(form.pointEarnRate >= 1) || form.birthdayMinRegisteredDays == null || form.birthdayMinRegisteredDays < 0);

// Contoh perhitungan untuk admin
const examplePoints = computed(() => (form.pointEarnRate >= 1 ? Math.floor(150000 / form.pointEarnRate) : 0));

function apply(data) {
  saved.value = data;
  form.pointEarnRate = data.pointEarnRate;
  form.birthdayMinRegisteredDays = data.birthdayMinRegisteredDays;
}

onMounted(async () => {
  try {
    apply((await configApi.get()).data);
  } finally {
    loading.value = false;
  }
});

async function save() {
  saving.value = true;
  try {
    const res = await configApi.update({ ...form });
    apply(res.data);
    ElMessage.success(res.message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h1>Konfigurasi</h1>
        <p>Pengaturan aturan loyalty yang berlaku untuk semua member</p>
      </div>
    </div>

    <div v-loading="loading" class="card config-card">
      <el-form label-position="top" :disabled="!canUpdate" @submit.prevent>
        <section class="config-section">
          <h3>Konversi Poin</h3>
          <p class="muted">Poin transaksi = nilai transaksi (sebelum pajak & service) ÷ nilai di bawah, dibulatkan ke bawah, lalu dikali multiplier outlet & tier.</p>
          <el-form-item label="Nilai transaksi untuk 1 poin">
            <div class="inline">
              <CurrencyInput v-model="form.pointEarnRate" placeholder="10.000" style="width: 220px" />
              <span class="muted">= 1 poin</span>
            </div>
          </el-form-item>
          <p v-if="form.pointEarnRate >= 1" class="example">
            Contoh: transaksi {{ rupiah(150000) }} → <strong>{{ num(examplePoints) }} poin</strong> (multiplier 1x)
          </p>
          <el-alert type="warning" :closable="false" show-icon title="Berlaku untuk transaksi berikutnya; poin transaksi yang sudah masuk tidak dihitung ulang." />
        </section>

        <el-divider />

        <section class="config-section">
          <h3>Voucher Ulang Tahun</h3>
          <p class="muted">Mencegah member daftar mendadak menjelang ulang tahun hanya demi voucher.</p>
          <el-form-item label="Minimal terdaftar sebelum hari ulang tahun">
            <div class="inline">
              <el-input-number v-model="form.birthdayMinRegisteredDays" :min="0" :max="365" :step="1" controls-position="right" style="width: 160px" />
              <span class="muted">hari</span>
            </div>
          </el-form-item>
          <p v-if="form.birthdayMinRegisteredDays != null" class="example">
            <template v-if="form.birthdayMinRegisteredDays > 0">
              Contoh: ulang tahun 24 Nov → member harus terdaftar paling lambat <strong>{{ form.birthdayMinRegisteredDays }} hari sebelumnya</strong>.
            </template>
            <template v-else>0 = semua member dapat voucher ulang tahun, kapan pun mendaftar.</template>
          </p>
        </section>
      </el-form>

      <div class="footer">
        <span v-if="saved?.updatedAt" class="muted">Terakhir diubah {{ datetime(saved.updatedAt) }}</span>
        <el-button v-if="canUpdate" type="primary" :loading="saving" :disabled="!dirty || invalid" @click="save">Simpan</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.config-card {
  max-width: 720px;
}
.config-section h3 {
  margin: 0 0 4px;
}
.config-section > .muted {
  margin: 0 0 14px;
}
.inline {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.example {
  margin: -6px 0 12px;
  font-size: 13px;
}
.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 20px;
}
.footer .el-button {
  margin-left: auto;
}
</style>
