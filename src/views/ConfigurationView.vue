<!-- Konfigurasi aplikasi: konversi Rp → poin, minimal hari terdaftar untuk voucher ulang tahun, Contact Us aplikasi mobile -->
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
const form = reactive({ pointEarnRate: null, birthdayMinRegisteredDays: null, voucherDailyUseLimit: null, memberQrTtlMinutes: null, memberQrPosGraceMinutes: null, esbRateLimitPerMinute: null, mobileRateLimitPerMinute: null, contactPhone: '', contactEmail: '', contactWebsite: '', contactSocials: [] });

const SOCIALS = [
  { value: 'instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/pancious' },
  { value: 'facebook', label: 'Facebook', placeholder: 'https://www.facebook.com/pancious' },
  { value: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/pancious' },
];
const socialPlaceholder = (type) => SOCIALS.find((o) => o.value === type)?.placeholder ?? 'https://';
const addSocial = () => form.contactSocials.push({ type: SOCIALS.find((o) => !form.contactSocials.some((s) => s.type === o.value))?.value ?? 'instagram', url: '' });
const moveSocial = (i, d) => form.contactSocials.splice(i + d, 0, ...form.contactSocials.splice(i, 1));

// Nilai yang dikirim ke API (string kosong = null / disembunyikan di aplikasi)
const payload = () => ({
  pointEarnRate: form.pointEarnRate,
  birthdayMinRegisteredDays: form.birthdayMinRegisteredDays,
  voucherDailyUseLimit: form.voucherDailyUseLimit,
  memberQrTtlMinutes: form.memberQrTtlMinutes,
  memberQrPosGraceMinutes: form.memberQrPosGraceMinutes,
  esbRateLimitPerMinute: form.esbRateLimitPerMinute,
  mobileRateLimitPerMinute: form.mobileRateLimitPerMinute,
  contactPhone: form.contactPhone.trim() || null,
  contactEmail: form.contactEmail.trim() || null,
  contactWebsite: form.contactWebsite.trim() || null,
  contactSocials: form.contactSocials.map((s) => ({ type: s.type, url: s.url.trim() })),
});
const snapshot = (d) =>
  JSON.stringify({
    pointEarnRate: d.pointEarnRate,
    birthdayMinRegisteredDays: d.birthdayMinRegisteredDays,
    voucherDailyUseLimit: d.voucherDailyUseLimit,
    memberQrTtlMinutes: d.memberQrTtlMinutes,
    memberQrPosGraceMinutes: d.memberQrPosGraceMinutes,
    esbRateLimitPerMinute: d.esbRateLimitPerMinute,
    mobileRateLimitPerMinute: d.mobileRateLimitPerMinute,
    contactPhone: d.contactPhone || null,
    contactEmail: d.contactEmail || null,
    contactWebsite: d.contactWebsite || null,
    contactSocials: d.contactSocials ?? [],
  });
const dirty = computed(() => saved.value && snapshot(payload()) !== snapshot(saved.value));
const urlOk = (u) => /^https?:\/\/\S+\.\S+/.test(u.trim());
const emailOk = computed(() => !form.contactEmail.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail.trim()));
const invalid = computed(
  () => !(form.pointEarnRate >= 1) || form.birthdayMinRegisteredDays == null || form.birthdayMinRegisteredDays < 0 || form.voucherDailyUseLimit == null || form.voucherDailyUseLimit < 0 || !(form.memberQrTtlMinutes >= 1) || form.memberQrPosGraceMinutes == null || form.memberQrPosGraceMinutes < 0 || form.esbRateLimitPerMinute == null || form.esbRateLimitPerMinute < 0 || form.mobileRateLimitPerMinute == null || form.mobileRateLimitPerMinute < 0 || !emailOk.value || form.contactSocials.some((s) => !urlOk(s.url)),
);

// Contoh perhitungan untuk admin
const examplePoints = computed(() => (form.pointEarnRate >= 1 ? Math.floor(150000 / form.pointEarnRate) : 0));

function apply(data) {
  saved.value = data;
  form.pointEarnRate = data.pointEarnRate;
  form.birthdayMinRegisteredDays = data.birthdayMinRegisteredDays;
  form.voucherDailyUseLimit = data.voucherDailyUseLimit ?? 2;
  form.memberQrTtlMinutes = data.memberQrTtlMinutes ?? 1;
  form.memberQrPosGraceMinutes = data.memberQrPosGraceMinutes ?? 1;
  form.esbRateLimitPerMinute = data.esbRateLimitPerMinute ?? 1000;
  form.mobileRateLimitPerMinute = data.mobileRateLimitPerMinute ?? 120;
  form.contactPhone = data.contactPhone ?? '';
  form.contactEmail = data.contactEmail ?? '';
  form.contactWebsite = data.contactWebsite ?? '';
  form.contactSocials = (data.contactSocials ?? []).map((s) => ({ ...s }));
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
    const res = await configApi.update(payload());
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
        <p>Pengaturan aturan loyalty & informasi kontak di aplikasi mobile</p>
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

        <el-divider />

        <section class="config-section">
          <h3>Batas Pemakaian Voucher</h3>
          <p class="muted">Jumlah maksimal voucher yang bisa dipakai satu member dalam sehari. Hitungan direset setiap pukul 00:00 WIB.</p>
          <el-form-item label="Maksimal voucher per member per hari">
            <div class="inline">
              <el-input-number v-model="form.voucherDailyUseLimit" :min="0" :max="100" :step="1" controls-position="right" style="width: 160px" />
              <span class="muted">voucher</span>
            </div>
          </el-form-item>
          <p v-if="form.voucherDailyUseLimit != null" class="example">
            <template v-if="form.voucherDailyUseLimit > 0">
              Setelah <strong>{{ form.voucherDailyUseLimit }} voucher</strong> terpakai hari ini, voucher lain di My Vouchers tampil abu-abu dan ditolak di POS sampai besok.
            </template>
            <template v-else>0 = tanpa batas.</template>
          </p>
        </section>

        <el-divider />

        <section class="config-section">
          <h3>QR Member</h3>
          <p class="muted">Keamanan QR member card di aplikasi: QR hanya berlaku sebentar sejak dibuka / di-refresh, agar screenshot QR lama tidak bisa dipakai orang lain di kasir.</p>
          <div class="inline-fields">
            <el-form-item label="Masa berlaku QR">
              <div class="inline">
                <el-input-number v-model="form.memberQrTtlMinutes" :min="1" :max="60" :step="1" controls-position="right" style="width: 160px" />
                <span class="muted">menit</span>
              </div>
            </el-form-item>
            <el-form-item label="Toleransi di POS setelah QR habis">
              <div class="inline">
                <el-input-number v-model="form.memberQrPosGraceMinutes" :min="0" :max="60" :step="1" controls-position="right" style="width: 160px" />
                <span class="muted">menit</span>
              </div>
            </el-form-item>
          </div>
          <p v-if="form.memberQrTtlMinutes >= 1 && form.memberQrPosGraceMinutes != null" class="example">
            QR di aplikasi berlaku <strong>{{ form.memberQrTtlMinutes }} menit</strong> sejak dibuka / di-refresh. Kasir masih bisa mencari member dari scan QR sampai
            <strong>{{ form.memberQrTtlMinutes + form.memberQrPosGraceMinutes }} menit</strong>; setelah itu POS menjawab "Member not found" dan member perlu refresh QR. Pencarian lewat No. HP tidak dibatasi.
          </p>
        </section>

        <el-divider />

        <section class="config-section">
          <h3>Batas Request API (Throttle)</h3>
          <p class="muted">Membatasi jumlah request per menit agar server tidak kebanjiran request. Request yang melewati batas ditolak dengan status 429 sampai menit berikutnya. 0 = tanpa batas.</p>
          <div class="inline-fields">
            <el-form-item label="API ESB (mid-client-key)">
              <div class="inline">
                <el-input-number v-model="form.esbRateLimitPerMinute" :min="0" :max="100000" :step="100" controls-position="right" style="width: 160px" />
                <span class="muted">request / menit / API key</span>
              </div>
            </el-form-item>
            <el-form-item label="API Mobile (aplikasi member)">
              <div class="inline">
                <el-input-number v-model="form.mobileRateLimitPerMinute" :min="0" :max="100000" :step="10" controls-position="right" style="width: 160px" />
                <span class="muted">request / menit / member</span>
              </div>
            </el-form-item>
          </div>
          <p class="example">
            API ESB dihitung per API key (semua outlet yang memakai key yang sama ikut dijumlah). API Mobile dihitung per member yang login; pengguna yang belum login (tamu, login, OTP) dihitung per alamat IP.
          </p>
          <el-alert type="warning" :closable="false" show-icon title="Batas terlalu kecil bisa membuat transaksi POS atau aplikasi gagal saat ramai. Perubahan berlaku paling lambat 30 detik setelah disimpan." />
        </section>

        <el-divider />

        <section class="config-section">
          <h3>Contact Us</h3>
          <p class="muted">Tampil di halaman Profile → Contact Us aplikasi mobile. Kolom kosong = baris tidak ditampilkan.</p>
          <div class="grid">
            <el-form-item label="Telepon">
              <el-input v-model="form.contactPhone" placeholder="+62 21 22512998" maxlength="40" clearable />
            </el-form-item>
            <el-form-item label="Email" :error="emailOk ? '' : 'Email tidak valid'">
              <el-input v-model="form.contactEmail" placeholder="cs@pancious.com" maxlength="120" clearable />
            </el-form-item>
            <el-form-item label="Website">
              <el-input v-model="form.contactWebsite" placeholder="pancious.com" maxlength="200" clearable />
            </el-form-item>
          </div>
          <el-form-item label="Media Sosial (urutan sesuai tampil)">
            <div class="socials">
              <div v-for="(s, i) in form.contactSocials" :key="i" class="social-row">
                <el-select v-model="s.type" style="width: 150px">
                  <el-option v-for="o in SOCIALS" :key="o.value" :label="o.label" :value="o.value" />
                </el-select>
                <el-input v-model="s.url" :placeholder="socialPlaceholder(s.type)" :class="{ 'is-invalid': s.url && !urlOk(s.url) }" />
                <el-button-group v-if="canUpdate">
                  <el-button :disabled="i === 0" icon="ArrowUp" @click="moveSocial(i, -1)" />
                  <el-button :disabled="i === form.contactSocials.length - 1" icon="ArrowDown" @click="moveSocial(i, 1)" />
                  <el-button type="danger" plain icon="Delete" @click="form.contactSocials.splice(i, 1)" />
                </el-button-group>
              </div>
              <p v-if="!form.contactSocials.length" class="muted">Belum ada; blok "Follow Our Socials" tidak ditampilkan.</p>
              <el-button v-if="canUpdate && form.contactSocials.length < 3" icon="Plus" @click="addSocial">Tambah</el-button>
            </div>
          </el-form-item>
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
.inline-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 0 32px;
}
.config-card {
  max-width: 760px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 0 16px;
}
.socials {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}
.social-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.social-row .el-input {
  flex: 1;
}
.socials .muted {
  margin: 0;
}
.is-invalid :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--el-color-danger) inset;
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
