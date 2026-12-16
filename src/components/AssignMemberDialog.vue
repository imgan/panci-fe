<!-- Dialog tetapkan member untuk transaksi POS tanpa member (kasir sudah close bill sebelum member diinput) -->
<script setup>
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, ref, watch } from 'vue';

import { esbTransactionApi, memberApi } from '@/api';
import { datetime, num, rupiah } from '@/utils/format';
import RelationSelect from './RelationSelect.vue';

const model = defineModel({ type: Object, default: null });
const emit = defineEmits(['saved']);
const open = computed({ get: () => !!model.value, set: (v) => !v && (model.value = null) });
const memberId = ref(null);
const member = ref(null);
const saving = ref(false);

watch(model, () => ((memberId.value = null), (member.value = null)));
watch(memberId, async (id) => (member.value = id ? (await memberApi.get(id)).data : null));

async function submit() {
  await ElMessageBox.confirm(
    `Transaksi ${model.value.transNo || model.value.salesNo} akan menjadi milik ${member.value.fullName} (${member.value.memberCode}). Poin, E-Receipt, tier dan progres challenge langsung dihitung, dan tidak bisa dibatalkan dari CMS.`,
    'Tetapkan Member',
    { type: 'warning', confirmButtonText: 'Tetapkan', cancelButtonText: 'Batal' },
  );
  saving.value = true;
  try {
    const res = await esbTransactionApi.assignMember(model.value.id, memberId.value);
    ElMessage.success(res.message);
    open.value = false;
    emit('saved');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-dialog v-model="open" title="Tetapkan Member" width="540px" destroy-on-close :close-on-click-modal="false">
    <template v-if="model">
      <p class="muted" style="margin-top: 0">Untuk transaksi yang sudah close bill sebelum member diinput di kasir. Transaksi diproses seperti transaksi member biasa.</p>
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="Bill No">{{ model.transNo || '-' }}</el-descriptions-item>
        <el-descriptions-item label="Sales No">{{ model.salesNo }}</el-descriptions-item>
        <el-descriptions-item label="Outlet">{{ model.outletCode }}</el-descriptions-item>
        <el-descriptions-item label="Waktu Transaksi">{{ datetime(model.transDate ?? model.createdAt) }}</el-descriptions-item>
        <el-descriptions-item label="Grand Total">{{ rupiah(model.grandTotal) }}</el-descriptions-item>
        <el-descriptions-item v-if="model.memberCode" label="Kode dari Kasir">{{ model.memberCode }} (tidak terdaftar)</el-descriptions-item>
      </el-descriptions>
      <el-form label-position="top" style="margin-top: 16px">
        <el-form-item label="Member" required>
          <RelationSelect v-model="memberId" endpoint="members" label-key="fullName" sub-key="memberCode" placeholder="Cari nama / kode member..." />
        </el-form-item>
      </el-form>
      <el-alert v-if="member" type="info" :closable="false" show-icon :title="`${member.fullName} · ${member.memberCode} · tier ${member.tier?.name ?? '-'} · saldo ${num(member.points)} poin`" />
    </template>
    <template #footer>
      <el-button @click="open = false">Batal</el-button>
      <el-button type="primary" :loading="saving" :disabled="!member" @click="submit">Tetapkan</el-button>
    </template>
  </el-dialog>
</template>
