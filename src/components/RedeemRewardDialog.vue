<!-- Dialog tukar reward untuk member: poin dipotong & voucher dari master voucher masuk ke member -->
<script setup>
import { ElMessage } from 'element-plus';
import { computed, ref, watch } from 'vue';

import { memberApi, rewardApi } from '@/api';
import { num } from '@/utils/format';
import RelationSelect from './RelationSelect.vue';

const model = defineModel({ type: Object, default: null });
const emit = defineEmits(['saved']);
const open = computed({ get: () => !!model.value, set: (v) => !v && (model.value = null) });
const memberId = ref(null);
const member = ref(null);
const saving = ref(false);

watch(model, () => ((memberId.value = null), (member.value = null)));
watch(memberId, async (id) => (member.value = id ? (await memberApi.get(id)).data : null));

const enough = computed(() => !member.value || member.value.points >= (model.value?.cost ?? 0));

async function submit() {
  saving.value = true;
  try {
    const res = await rewardApi.redeem(model.value.id, memberId.value);
    ElMessage.success(res.message);
    open.value = false;
    emit('saved');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-dialog v-model="open" title="Tukarkan Reward untuk Member" width="520px" destroy-on-close :close-on-click-modal="false">
    <template v-if="model">
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="Reward">{{ model.title }}</el-descriptions-item>
        <el-descriptions-item label="Master Voucher">{{ model.voucherTemplate?.title ?? '-' }}</el-descriptions-item>
        <el-descriptions-item label="Biaya">{{ num(model.cost) }} poin</el-descriptions-item>
        <el-descriptions-item label="Stok">{{ model.stock === 0 ? 'Tidak terbatas' : num(model.stock) }}</el-descriptions-item>
      </el-descriptions>
      <el-form label-position="top" style="margin-top: 16px">
        <el-form-item label="Member" required>
          <RelationSelect v-model="memberId" endpoint="members" label-key="fullName" sub-key="memberCode" placeholder="Cari member..." />
        </el-form-item>
      </el-form>
      <el-alert
        v-if="member"
        :type="enough ? 'success' : 'error'"
        :closable="false"
        show-icon
        :title="enough ? `Saldo ${num(member.points)} poin → sisa ${num(member.points - model.cost)} poin` : `Saldo tidak cukup (${num(member.points)} poin)`"
      />
    </template>
    <template #footer>
      <el-button @click="open = false">Batal</el-button>
      <el-button type="primary" :loading="saving" :disabled="!memberId || !enough" @click="submit">Tukarkan</el-button>
    </template>
  </el-dialog>
</template>
