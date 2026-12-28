// Pilihan filter menu Laporan (dipakai halaman Laporan & Export Data)
export const REPORT_SOURCES = [
  { value: 'REWARD', label: 'Tukar Poin (Katalog Reward)' },
  { value: 'CHALLENGE', label: 'Hadiah Challenge' },
  { value: 'BIRTHDAY', label: 'Ulang Tahun' },
  { value: 'INITIAL', label: 'Welcome (Initial)' },
  { value: 'COMEBACK', label: 'Comeback' },
  { value: 'CMS', label: 'CMS / Import' },
];
// status → [label, tipe tag]
export const REPORT_VOUCHER_STATUS = { ACTIVE: ['Aktif', 'success'], USED: ['Terpakai', 'primary'], EXPIRED: ['Kedaluwarsa', 'info'], REFUNDED: ['Direfund', 'warning'] };
export const PROGRESS_STATUS = [
  { value: 'ONGOING', label: 'Berjalan' },
  { value: 'COMPLETED', label: 'Selesai (belum diklaim)' },
  { value: 'CLAIMED', label: 'Selesai & diklaim' },
];
