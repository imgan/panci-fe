import { ElMessage, ElMessageBox } from 'element-plus';
import { reactive, ref } from 'vue';

import { resourceApi } from '@/api';

// Filter → query param API; nilai rentang [dari, sampai] (filter daterange key "date") → dateFrom & dateTo
export function applyFilterParams(params, filters) {
  for (const [k, v] of Object.entries(filters)) {
    if (v === null || v === undefined || v === '') continue;
    // Array angka = beberapa id relasi (?merchantId=1,3); array tanggal = rentang {key}From & {key}To
    if (Array.isArray(v) && v.length && v.every((x) => typeof x === 'number')) params[k] = v.join(',');
    else if (Array.isArray(v)) {
      if (v[0]) params[`${k}From`] = v[0];
      if (v[1]) params[`${k}To`] = v[1];
    } else params[k] = v;
  }
  return params;
}

// State & aksi list/create/update/delete untuk satu resource
export function useCrud(endpoint) {
  const api = resourceApi(endpoint);
  const rows = ref([]);
  const loading = ref(false);
  const saving = ref(false);
  const serverErrors = ref([]);
  const query = reactive({ page: 1, limit: 10, search: '', sort: undefined, order: undefined, filters: {} });
  const meta = reactive({ total: 0, totalPages: 1 });

  async function fetch() {
    loading.value = true;
    try {
      const params = { page: query.page, limit: query.limit, search: query.search || undefined, sort: query.sort, order: query.order };
      applyFilterParams(params, query.filters);
      const res = await api.list(params);
      rows.value = res.data;
      Object.assign(meta, res.meta);
    } finally {
      loading.value = false;
    }
  }

  // Simpan data (create bila id null) — kembalikan response jika sukses, false jika gagal
  async function save(id, payload) {
    saving.value = true;
    serverErrors.value = [];
    try {
      const res = id ? await api.update(id, payload) : await api.create(payload);
      // Status push Firebase: tambah notifikasi & terbitkan voucher member (push dengan gambar master voucher)
      const delivery = ['notifications', 'vouchers'].includes(endpoint) && !id ? res.data?.pushDelivery : null;
      const saved = endpoint === 'vouchers' ? 'Voucher terbit & notifikasi in-app tersimpan' : 'Notifikasi in-app tersimpan';
      if (endpoint === 'vouchers' && res.data?.allMembers) {
        // Semua member: progres ditampilkan dialog progress bar (IssueAllProgressDialog)
      } else if (delivery?.status === 'queued') {
        // Penerima banyak (tag member): data tersimpan, push dikirim server di latar belakang
        const what = endpoint === 'vouchers' ? 'Voucher terbit' : 'Notifikasi tersimpan';
        ElMessage.success({ duration: 6000, message: `${what} untuk ${res.data.count} member, push notification sedang dikirim` });
      } else if (endpoint === 'vouchers' && delivery?.status === 'accepted') {
        ElMessage.success('Voucher terbit, push notification terkirim ke member');
      } else if (delivery?.total != null) {
        // Banyak penerima: ringkasan push per member
        const names = (delivery.failures ?? []).slice(0, 5).map((f) => f.name ?? `#${f.memberId}`).join(', ');
        const more = delivery.failures?.length > 5 ? ` +${delivery.failures.length - 5} lainnya` : '';
        const text = `Notifikasi tersimpan untuk ${delivery.total} member. Push terkirim ke ${delivery.accepted} member`;
        if (delivery.status === 'accepted') ElMessage.success(text);
        else ElMessage({ type: 'warning', duration: 8000, message: `${text}, tidak terkirim ke ${delivery.total - delivery.accepted} member (${names}${more})` });
      } else if (delivery?.status === 'failed') {
        ElMessage.warning(`${saved}, tetapi push gagal: ${delivery.reason}`);
      } else if (delivery?.status === 'skipped') {
        ElMessage.warning(`${saved}, push tidak dikirim: ${delivery.reason}`);
      } else {
        ElMessage.success(id ? 'Data berhasil diperbarui' : 'Data berhasil ditambahkan');
      }
      await fetch();
      return res;
    } catch (e) {
      serverErrors.value = e.errors ?? [];
      return false;
    } finally {
      saving.value = false;
    }
  }

  async function remove(row, label) {
    await ElMessageBox.confirm(`Hapus "${label}"? Tindakan ini tidak bisa dibatalkan.`, 'Konfirmasi Hapus', {
      type: 'warning',
      confirmButtonText: 'Hapus',
      cancelButtonText: 'Batal',
      confirmButtonClass: 'el-button--danger',
    });
    await api.remove(row.id);
    ElMessage.success('Data berhasil dihapus');
    if (rows.value.length === 1 && query.page > 1) query.page--;
    await fetch();
  }

  const getOne = async (id) => (await api.get(id)).data;

  return { rows, loading, saving, serverErrors, query, meta, fetch, save, remove, getOne };
}
