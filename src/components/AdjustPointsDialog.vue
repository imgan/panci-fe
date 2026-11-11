<!-- Dialog penyesuaian poin member (tambah/kurangi) -->
<script setup>
import { ElMessage } from 'element-plus';
import { reactive, ref, watch } from 'vue';

import { memberApi } from '@/api';
import { num } from '@/utils/format';

const props = defineProps({ modelValue: Boolean, member: { type: Object, default: null } });
const emit = defineEmits(['update:modelValue', 'saved']);

const form = reactive({ mode: 'add', points: 100, reason: '' });
const saving = ref(false);

watch(() => props.modelValue, (open) => open && Object.assign(form, { mode: 'add', points: 100, reason: '' }));

async function save() {
  if (!form.reason.trim()) return ElMessage.warning('Alasan wajib diisi');
  saving.value = true;
  try {
    const delta = form.mode === 'add' ? form.points : -form.points;
    const res = await memberApi.adjustPoints(props.member.id, delta, form.reason.trim());
    ElMessage.success(`Saldo baru: ${num(res.data.points)} poin`);
    emit('saved', res.data);
    emit('update:modelValue', false);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-dialog :model-value="modelValue" title="Penyesuaian Poin" width="440px" @update:model-value="emit('update:modelValue', $event)">
    <p v-if="member" class="muted">{{ member.fullName }} · saldo saat ini <strong>{{ num(member.points) }}</strong> poin</p>
    <el-form label-position="top">
      <el-form-item label="Jenis">
        <el-radio-group v-model="form.mode">
          <el-radio-button value="add">Tambah</el-radio-button>
          <el-radio-button value="sub">Kurangi</el-radio-button>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="Jumlah Poin">
        <el-input-number v-model="form.points" :min="1" :step="50" style="width: 100%" />
      </el-form-item>
      <el-form-item label="Alasan">
        <el-input v-model="form.reason" type="textarea" :rows="2" placeholder="Mis. kompensasi keluhan, koreksi transaksi" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">Batal</el-button>
      <el-button type="primary" :loading="saving" @click="save">Simpan</el-button>
    </template>
  </el-dialog>
</template>
