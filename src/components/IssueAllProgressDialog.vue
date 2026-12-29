<!-- Progres penerbitan voucher ke SEMUA member aktif: layar diredupkan, animasi loading + progress bar (polling status job ke server) -->
<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { voucherApi } from '@/api';

const model = defineModel({ type: Object, default: null }); // job awal dari respons POST /vouchers
const emit = defineEmits(['finished']);

const job = ref(null);
const lost = ref(false); // status tidak bisa diambil lagi (mis. server restart)
let timer = null;

const open = computed({ get: () => !!model.value, set: (v) => !v && close() });
const running = computed(() => job.value?.status === 'running' && !lost.value);
const percent = computed(() => {
  const j = job.value;
  if (!j?.total) return 0;
  if (j.status === 'done') return 100;
  return Math.min(99, Math.floor((j.issued / j.total) * 100));
});
const status = computed(() => (job.value?.status === 'done' ? 'success' : job.value?.status === 'failed' || lost.value ? 'exception' : ''));
const num = (n) => Number(n ?? 0).toLocaleString('id-ID');
const elapsed = ref(0);

async function poll() {
  try {
    job.value = (await voucherApi.allMembersStatus(job.value.id)).data;
    lost.value = false;
  } catch {
    lost.value = true;
  }
  if (job.value?.status !== 'running' || lost.value) stop();
}

function stop() {
  clearInterval(timer);
  timer = null;
}

function close() {
  stop();
  model.value = null;
  emit('finished');
}

watch(model, (v) => {
  stop();
  if (!v) return;
  job.value = { ...v };
  lost.value = false;
  const started = Date.now();
  elapsed.value = 0;
  timer = setInterval(() => {
    elapsed.value = Math.floor((Date.now() - started) / 1000);
    if (elapsed.value % 2 === 0) poll();
  }, 1000);
});

onBeforeUnmount(stop);
</script>

<template>
  <el-dialog
    v-model="open"
    title="Terbitkan Voucher ke Semua Member"
    width="520px"
    align-center
    modal-class="issue-all-overlay"
    :show-close="!running"
    :close-on-click-modal="false"
    :close-on-press-escape="!running"
  >
    <div v-if="job" class="body">
      <div class="head">
        <el-icon v-if="running" class="is-loading spin" :size="40"><Loading /></el-icon>
        <el-icon v-else-if="status === 'success'" class="ok" :size="40"><CircleCheckFilled /></el-icon>
        <el-icon v-else class="bad" :size="40"><CircleCloseFilled /></el-icon>
        <div>
          <div class="title">{{ job.title }}</div>
          <div class="sub">
            <template v-if="running">Sedang menerbitkan voucher… ({{ elapsed }} detik)</template>
            <template v-else-if="status === 'success'">Selesai</template>
            <template v-else-if="lost">Status tidak bisa dipantau lagi</template>
            <template v-else>Proses berhenti</template>
          </div>
        </div>
      </div>

      <el-progress :percentage="percent" :status="status" :stroke-width="18" text-inside :striped="running" :striped-flow="running" :duration="8" />

      <div class="stats">
        <span><b>{{ num(job.issued) }}</b> / {{ num(job.total) }} voucher terbit</span>
        <span>Push ke <b>{{ num(job.pushed) }}</b> member</span>
      </div>

      <el-alert v-if="running" type="info" :closable="false" show-icon title="Jangan tutup atau refresh halaman ini sampai selesai agar progres tetap terpantau. Proses tetap berjalan di server." />
      <el-alert v-else-if="job.status === 'failed'" type="error" :closable="false" show-icon :title="`Berhenti setelah ${num(job.issued)} voucher: ${job.error}`" description="Voucher yang sudah terbit tetap tersimpan. Detail ada di Audit Log." />
      <el-alert v-else-if="lost" type="warning" :closable="false" show-icon title="Koneksi ke status proses terputus (server mungkin restart). Cek jumlah voucher di tabel & Audit Log." />
    </div>
    <template #footer>
      <el-button type="primary" :disabled="running" @click="close">{{ running ? 'Memproses…' : 'Tutup' }}</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.body { display: flex; flex-direction: column; gap: 16px; }
.head { display: flex; align-items: center; gap: 14px; }
.title { font-weight: 600; font-size: 15px; }
.sub { color: var(--el-text-color-secondary); font-size: 13px; margin-top: 2px; }
.spin { color: var(--el-color-primary); }
.ok { color: var(--el-color-success); }
.bad { color: var(--el-color-danger); }
.stats { display: flex; justify-content: space-between; font-size: 13px; color: var(--el-text-color-regular); }
</style>

<style>
/* Layar belakang lebih gelap + blur selama proses */
.issue-all-overlay { background-color: rgba(0, 0, 0, 0.65) !important; backdrop-filter: blur(2px); }
</style>
