import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

// Helper format tampilan angka, uang & tanggal
export const num = (v) => (v == null ? '-' : Number(v).toLocaleString('id-ID'));
export const rupiah = (v) => (v == null ? '-' : `Rp ${num(v)}`);
export const date = (v) => (v ? dayjs(v).format('DD MMM YYYY') : '-');
export const datetime = (v) => (v ? dayjs(v).format('DD MMM YYYY, HH:mm') : '-');
// Angka ringkas untuk sumbu grafik & kartu: 1.250.000 → "1,3 jt", 45.000 → "45 rb"
export function compact(v) {
  const n = Number(v ?? 0);
  const abs = Math.abs(n);
  const fmt = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: x < 10 ? 1 : 0 });
  if (abs >= 1e9) return `${fmt(n / 1e9)} M`;
  if (abs >= 1e6) return `${fmt(n / 1e6)} jt`;
  if (abs >= 1e4) return `${fmt(n / 1e3)} rb`;
  return n.toLocaleString('id-ID');
}
export const rupiahCompact = (v) => `Rp ${compact(v)}`;
// No. telepon diseragamkan dengan aplikasi mobile: format lokal 08xxxxxxxx (hanya angka).
// "+62 812-3456-7890" / "62812..." / "812..." -> "08123456789"
export const toLocalPhone = (v) => {
  if (!v) return v ?? null;
  let d = String(v).replace(/\D/g, '');
  if (d.startsWith('62')) d = `0${d.slice(2)}`;
  else if (d.startsWith('8')) d = `0${d}`;
  return d;
};
export const isLocalPhone = (v) => /^08\d{8,11}$/.test(v ?? '');

export const toDateInput = (v) => (v ? dayjs(v).format('YYYY-MM-DD') : null);

// Ambil nilai nested via path "a.b.c"
export const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
