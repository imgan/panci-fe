import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

// Helper format tampilan angka, uang & tanggal
export const num = (v) => (v == null ? '-' : Number(v).toLocaleString('id-ID'));
export const rupiah = (v) => (v == null ? '-' : `Rp ${num(v)}`);
export const date = (v) => (v ? dayjs(v).format('DD MMM YYYY') : '-');
export const datetime = (v) => (v ? dayjs(v).format('DD MMM YYYY, HH:mm') : '-');
export const toDateInput = (v) => (v ? dayjs(v).format('YYYY-MM-DD') : null);

// Ambil nilai nested via path "a.b.c"
export const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
