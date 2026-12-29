// Definisi resource CMS: endpoint, kolom tabel, filter & field form (dipakai CrudView generik)
import dayjs from 'dayjs';

import { buildCurl } from '@/utils/curl';
import { date as fmtDate, num, rupiah, toLocalPhone } from '@/utils/format';

const BOOL_FILTER = [{ label: 'Aktif', value: 'true' }, { label: 'Nonaktif', value: 'false' }];

// ---- Challenge ----
const CHALLENGE_TYPES = [
  { label: 'Total belanja (Rp)', value: 'SPEND', color: 'primary' },
  { label: 'Jumlah transaksi', value: 'TRANSACTIONS', color: 'success' },
  { label: 'Jumlah outlet berbeda', value: 'OUTLETS', color: 'warning' },
  { label: 'Jumlah item menu / kategori', value: 'ITEM_QTY', color: 'danger' },
];
// Main = otomatis untuk semua member (bisa berantai); Side = member apply dari aplikasi
const CHALLENGE_KINDS = [
  { label: 'Main (otomatis)', value: 'MAIN', color: 'primary' },
  { label: 'Side (apply di aplikasi)', value: 'SIDE', color: 'warning' },
];
const isMain = (m) => m.kind !== 'SIDE';
const challengeTarget = (type, v) => (type === 'SPEND' ? rupiah(v) : `${num(v)} ${{ OUTLETS: 'outlet', ITEM_QTY: 'item' }[type] ?? 'transaksi'}`);
// Target lengkap: "Rp 1.000.000 · min. 2x datang" / "3 item · PNC01, kategori Pancake"
function challengeTargetFull(row) {
  const extra =
    row.type === 'ITEM_QTY'
      ? [...(row.itemCodes ?? []), ...(row.itemCategories ?? []).map((c) => `kategori ${c}`)].join(', ')
      : row.minVisits
        ? `min. ${row.minVisits}x datang`
        : '';
  const days = row.activeDays?.length ? usableDaysLabel(row.activeDays) : '';
  return [challengeTarget(row.type, row.target), extra, row.dineInOnly && 'Dine In', days].filter(Boolean).join(' · ');
}
const challengePeriod = (row) => `${fmtDate(row.startAt)} – ${fmtDate(row.endAt)}`;
function challengeStatus(row) {
  const now = Date.now();
  if (!row.isActive) return { label: 'Nonaktif', color: 'info' };
  if (new Date(row.startAt) > now) return { label: 'Belum mulai', color: 'warning' };
  if (new Date(row.endAt) < now) return { label: 'Berakhir', color: 'info' };
  return { label: 'Berjalan', color: 'success' };
}
const challengeReward = (row) =>
  [row.voucherTemplate?.title, row.rewardPoints > 0 && `+${num(row.rewardPoints)} poin`].filter(Boolean).join(' · ') || '-';
const REWARD_CATEGORIES = ['Makanan Gratis', 'Minuman', 'Kupon'].map((v) => ({ label: v, value: v }));
const VOUCHER_CATEGORIES = ['Makanan Gratis', 'Minuman', 'Diskon Makanan', 'Minuman & Kopi', 'Cashback', 'Kupon'].map((v) => ({ label: v, value: v }));
const VOUCHER_STATUS = [
  { label: 'Aktif', value: 'ACTIVE', color: 'success' },
  { label: 'Terpakai', value: 'USED', color: 'info' },
  { label: 'Kedaluwarsa', value: 'EXPIRED', color: 'danger' },
  { label: 'Direfund', value: 'REFUNDED', color: 'warning' },
];
const TX_TYPES = [
  { label: 'Earn', value: 'EARN', color: 'success' },
  { label: 'Tukar', value: 'REDEEM', color: 'danger' },
  { label: 'Bonus', value: 'BONUS', color: 'warning' },
  { label: 'Penyesuaian', value: 'ADJUSTMENT', color: 'primary' },
  { label: 'Kedaluwarsa', value: 'EXPIRED', color: 'info' },
  { label: 'Refund', value: 'REFUND', color: 'warning' },
];
const NOTIF_TYPES = [
  { label: 'Poin', value: 'POINTS', color: 'warning' },
  { label: 'Voucher', value: 'VOUCHER', color: 'primary' },
  { label: 'Promo', value: 'PROMO', color: 'danger' },
  { label: 'Reward', value: 'REWARD', color: 'success' },
  { label: 'Reward', value: 'REWARDS', color: 'success', hidden: true },
  { label: 'Keamanan', value: 'SECURITY', color: 'danger' },
  { label: 'Sistem', value: 'SYSTEM', color: 'info' },
];
// Opsi form & filter: REWARDS (duplikat REWARD dari data lama) disembunyikan
const NOTIF_TYPE_OPTIONS = NOTIF_TYPES.filter((t) => !t.hidden);
// Sistem POS pengirim transaksi (dipilih per API key)
const POS_SYSTEMS = [
  { label: 'ESB', value: 'ESB', color: 'primary' },
  { label: 'BPOS', value: 'BPOS', color: 'success' },
];
const ESB_VOUCHER_TYPES = [
  { label: 'Free Item', value: 'ITEM', color: 'success' },
  { label: 'Diskon %', value: 'DISCOUNT', color: 'warning' },
  { label: 'Payment (Rp)', value: 'PAYMENT', color: 'primary' },
  { label: 'Open Bill Diskon (Rp)', value: 'OPEN_BILL_DISCOUNT_RP', color: 'danger' },
];
const ESB_STATUS = [
  { label: 'Diproses', value: 'PROCESSED', color: 'success' },
  { label: 'Non-member', value: 'NON_MEMBER', color: 'info' },
  { label: 'Member tidak ada', value: 'MEMBER_NOT_FOUND', color: 'danger' },
  { label: 'Outlet tidak ada', value: 'OUTLET_NOT_FOUND', color: 'danger' },
  { label: 'Void (poin ditarik)', value: 'VOID_REVERSED', color: 'warning' },
  { label: 'Void (tanpa aksi)', value: 'VOID_NO_ACTION', color: 'info' },
  { label: 'Diabaikan', value: 'IGNORED', color: 'info' },
];
// Log API ESB: method, endpoint & warna status HTTP
const HTTP_METHODS = [{ label: 'GET', value: 'GET', color: 'success' }, { label: 'POST', value: 'POST', color: 'warning' }];
const ESB_ENDPOINTS = ['/api/esb/member', '/api/esb/member/voucher', '/api/esb/voucher', '/api/esb/voucher/burn', '/api/esb/transaction'].map((v) => ({ label: v.replace('/api/esb', ''), value: v }));
const HTTP_STATUS_FILTER = [200, 201, 400, 401, 404, 409, 422, 500].map((v) => ({ label: String(v), value: v }));
const httpStatusBadge = (v) => ({ label: String(v), color: v >= 500 ? 'danger' : v >= 400 ? 'warning' : 'success' });

// Laporan WhatsApp (Zenziva): status pesan & keperluan OTP
const WA_STATUS = [
  { label: 'Diterima Zenziva', value: 'ACCEPTED', color: 'info' },
  { label: 'Terkirim', value: 'SENT', color: 'primary' },
  { label: 'Sampai di HP', value: 'DELIVERED', color: 'success' },
  { label: 'Dibaca', value: 'READ', color: 'success' },
  { label: 'Gagal', value: 'FAILED', color: 'danger' },
];
const WA_PURPOSES = [
  { label: 'OTP Registrasi', value: 'REGISTER', color: 'primary' },
  { label: 'OTP Lupa Password', value: 'RESET_PASSWORD', color: 'warning' },
];
const ESB_TRX_STATUS =[{ label: 'Finished', value: 8, color: 'success' }, { label: 'Void', value: 24, color: 'danger' }];
const isType = (...types) => (m) => types.includes(m.voucherType);
// Master voucher: Masa Berlaku ↔ Mulai Berlaku / Batas Akhir saling mengisi (mis. 30 hari dari 1 Nov → 1 Des)
const syncUntilFromDays = (m) => {
  if (m.validFrom && m.validDays > 0) m.validUntil = dayjs(m.validFrom).add(m.validDays, 'day').format('YYYY-MM-DD');
};
const syncDaysFromRange = (m) => {
  if (!m.validFrom || !m.validUntil) return;
  const days = dayjs(m.validUntil).diff(dayjs(m.validFrom), 'day');
  if (days >= 1) m.validDays = days;
};
// Segmen master voucher otomatis: ikon I / C di tabel + tooltip aturan terbit
const VOUCHER_SEGMENTS = [
  { label: 'Initial', value: 'INITIAL', icon: 'I', color: 'success' },
  { label: 'Comeback', value: 'COMEBACK', icon: 'C', color: 'warning' },
];
const segmentInfo = (row) => {
  if (row.segment === 'INITIAL') return { ...VOUCHER_SEGMENTS[0], title: 'Initial Voucher', rule: 'Terbit otomatis sekali ke member baru saat registrasi (aplikasi mobile atau tambah member di CMS).' };
  if (row.segment === 'COMEBACK') {
    const days = row.segmentDays ?? '-';
    return {
      ...VOUCHER_SEGMENTS[1],
      icon: 'C',
      title: `Comeback Voucher · ≥ ${days} hari`,
      rule: `Terbit otomatis ke member aktif yang tidak bertransaksi ${days} hari atau lebih (dicek setiap hari 00:05 WIB), dihitung dari transaksi terakhir (atau tanggal registrasi bila belum pernah transaksi). Hanya sekali per periode: hitungan diulang setelah voucher terpakai; bila voucher expired tanpa terpakai, member harus bertransaksi dulu agar hitungan dimulai lagi.`,
    };
  }
  return null;
};
const templateRel = { type: 'relation', endpoint: 'voucher-templates', labelKey: 'title' };

// Ringkasan nilai voucher sesuai tipe ESB
function voucherValue(_v, row) {
  const rp = (n) => `Rp ${Number(n ?? 0).toLocaleString('id-ID')}`;
  if (row.voucherType === 'ITEM') return `Gratis ${row.itemName ?? '-'}`;
  if (row.voucherType === 'DISCOUNT') return `Diskon ${Number(row.discountPercent ?? 0)}%${row.maxDiscount ? ` s/d ${rp(row.maxDiscount)}` : ''}`;
  return row.amount != null ? rp(row.amount) : '-';
}

// Hari pakai voucher (ISO: 1 = Senin ... 7 = Minggu); kosong = setiap hari
const DAY_NAMES = { 1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu', 7: 'Minggu' };
const WEEK_DAYS = Object.entries(DAY_NAMES).map(([value, label]) => ({ label, value: Number(value) }));
function usableDaysLabel(days) {
  const list = [...new Set(days ?? [])].sort((a, b) => a - b);
  if (!list.length || list.length === 7) return 'Setiap hari';
  if (list.join() === '1,2,3,4,5') return 'Weekday';
  if (list.join() === '6,7') return 'Weekend';
  return list.map((d) => DAY_NAMES[d]?.slice(0, 3)).join(', ');
}
// Periode master voucher: "1 Nov 2026 – 30 Nov 2026" / "s/d 30 Nov 2026" / "-"
function voucherPeriod(row) {
  if (row.validFrom && row.validUntil) return `${fmtDate(row.validFrom)} – ${fmtDate(row.validUntil)}`;
  if (row.validFrom) return `Mulai ${fmtDate(row.validFrom)}`;
  if (row.validUntil) return `s/d ${fmtDate(row.validUntil)}`;
  return '-';
}
const GENDERS = [{ label: 'Pria', value: 'PRIA' }, { label: 'Wanita', value: 'WANITA' }, { label: 'Lainnya', value: 'LAINNYA' }];
const AUDIT_ACTIONS = [
  { label: 'Tambah', value: 'CREATE', color: 'success' },
  { label: 'Ubah', value: 'UPDATE', color: 'primary' },
  { label: 'Hapus', value: 'DELETE', color: 'danger' },
  { label: 'Login', value: 'LOGIN', color: 'info' },
  { label: 'Login Gagal', value: 'LOGIN_FAILED', color: 'danger' },
  { label: 'Ganti Password', value: 'CHANGE_PASSWORD', color: 'warning' },
  { label: 'Lupa Password', value: 'FORGOT_PASSWORD', color: 'info' },
  { label: 'Reset Password', value: 'RESET_PASSWORD', color: 'warning' },
  { label: 'Sesuaikan Poin', value: 'ADJUST_POINTS', color: 'warning' },
  { label: 'Tandai Terpakai', value: 'MARK_USED', color: 'success' },
  { label: 'Regenerate Key', value: 'REGENERATE_KEY', color: 'warning' },
  { label: 'Lihat Key', value: 'REVEAL_KEY', color: 'danger' },
  { label: 'Hitung Ulang', value: 'RECALCULATE', color: 'warning' },
  { label: 'Tetapkan Member', value: 'ASSIGN_MEMBER', color: 'primary' },
  { label: 'Import Excel', value: 'IMPORT', color: 'primary' },
  { label: 'Export Excel', value: 'EXPORT', color: 'warning' },
  { label: 'Jalankan Job', value: 'RUN_JOB', color: 'warning' },
  { label: 'Kirim Ulang Push', value: 'RESEND_PUSH', color: 'primary' },
];
const AUDIT_RESOURCES = [
  ['auth', 'Autentikasi'], ['members', 'Member'], ['member-groups', 'Group Member'], ['member-tags', 'Tag Member'], ['tiers', 'Tier'], ['merchants', 'Outlet'], ['rewards', 'Reward'], ['vouchers', 'Voucher'],
  ['challenges', 'Challenge'], ['promotions', 'Promosi'], ['notifications', 'Notifikasi'], ['api-keys', 'API Key'], ['admins', 'Admin'], ['roles', 'Role'], ['configuration', 'Konfigurasi'],
].map(([value, label]) => ({ value, label }));

// Ringkasan perubahan audit log untuk kolom tabel
function auditSummary(changes, row) {
  if (!changes) return '-';
  if (row.action === 'CREATE') return 'Data baru dibuat';
  if (row.action === 'DELETE') return 'Data dihapus';
  if (changes.reason) return changes.reason;
  const fields = Object.keys(changes);
  return fields.length ? `Field: ${fields.join(', ')}` : '-';
}

const merchantRel = { type: 'relation', endpoint: 'merchants', labelKey: 'name' };
// Outlet voucher (bisa lebih dari satu): daftar nama outlet; kosong = semua outlet
// Filter outlet bisa pilih banyak: dikirim ?merchantId=1,3 (berlaku / dihitung di salah satu outlet terpilih)
const outletFilter = { key: 'merchantId', label: 'Outlet', ...merchantRel, multiple: true };
const outletNames = (list) => (Array.isArray(list) && list.length ? list.map((m) => m.name).join(', ') : 'Semua Outlet');
const cityRel = { type: 'relation', endpoint: 'cities', labelKey: 'name' };
const brandRel = { type: 'relation', endpoint: 'brands', labelKey: 'name' };
const memberRel = { type: 'relation', endpoint: 'members', labelKey: 'fullName', subKey: 'memberCode' };
const memberTagRel = { type: 'relation', endpoint: 'member-tags', labelKey: 'name' };
const memberGroupRel = { type: 'relation', endpoint: 'member-groups', labelKey: 'name' };

export const resources = {
  members: {
    title: 'Member',
    subtitle: 'Kelola data member aplikasi Pancious',
    icon: 'User',
    endpoint: 'members',
    detailRoute: 'member-detail',
    importable: false, // tombol Import Excel disembunyikan sementara (endpoint import BE tetap ada); true = tampilkan lagi
    exportable: true, // tombol Export Excel (permission members.export)
    exportDialog: true, // popup jumlah data sebelum export; per 5.000 baris 1 file, lebih dari 1 file = 1 ZIP
    columns: [
      { key: 'phone', label: 'No. Telepon', width: 160, format: (v) => toLocalPhone(v) },
      { key: 'fullName', label: 'Nama', minWidth: 180, sortable: true },
      { key: 'email', label: 'Email', minWidth: 180 },
      { key: 'tier.name', label: 'Tier', width: 100, type: 'tag', sortable: true, sortKey: 'tier' },
      { key: 'tags', label: 'Tag', minWidth: 160, type: 'tags' },
      { key: 'groups', label: 'Group', minWidth: 160, type: 'tags' },
      { key: 'points', label: 'Poin', width: 100, type: 'number', sortable: true },
      { key: 'spend365', label: 'Belanja 365 Hari', width: 150, type: 'currency', sortable: true },
      { key: 'lastLoginAt', label: 'Login Terakhir', width: 170, type: 'datetime', sortable: true, empty: 'Belum pernah' },
      { key: 'passwordChangedAt', label: 'Update Password Terakhir', width: 200, type: 'datetime', empty: 'Belum diset' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool', sortable: true },
      { key: 'memberCode', label: 'Kode', width: 140, sortable: true },
    ],
    filters: [
      { key: 'tierId', label: 'Tier', type: 'relation', endpoint: 'tiers', labelKey: 'name' },
      { key: 'tagId', label: 'Tag', ...memberTagRel },
      { key: 'groupId', label: 'Group', ...memberGroupRel },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'fullName', label: 'Nama Lengkap', type: 'text', required: true },
      { key: 'nickname', label: 'Nama Panggilan', type: 'text' },
      { key: 'phone', label: 'No. Telepon', type: 'phone', required: true },
      { key: 'email', label: 'Email', type: 'text', placeholder: 'nama@email.com' },
      { key: 'birthDate', label: 'Tanggal Lahir', type: 'birthdate' },
      { key: 'gender', label: 'Jenis Kelamin', type: 'select', options: GENDERS },
      {
        key: 'tagIds',
        label: 'Tag',
        ...memberTagRel,
        multiple: true,
        optionsKey: 'tags',
        default: () => [],
        placeholder: 'Pilih tag (bisa lebih dari satu)',
        tooltip: 'Kelompok member, mis. VIP / Karyawan. Dipakai untuk memilih penerima notifikasi & voucher member. Kelola daftar tag di menu Tag Member.',
      },
      {
        key: 'groupIds',
        label: 'Group',
        ...memberGroupRel,
        multiple: true,
        optionsKey: 'groups',
        default: () => [],
        placeholder: 'Pilih group (bisa lebih dari satu)',
        tooltip: 'Daftar penerima yang bisa dipakai ulang untuk blast notifikasi & voucher (termasuk saat import Excel). Kelola daftar group di menu Group Member.',
      },
      { key: 'password', label: 'Password Aplikasi', type: 'password', requiredOnCreate: true, placeholder: 'Min. 8 karakter', tooltip: 'Wajib saat tambah member, minimal 8 karakter. Saat edit, kosongkan jika password tidak ingin diubah.' },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  'member-groups': {
    title: 'Group Member',
    subtitle: 'Daftar penerima yang bisa dipakai ulang untuk blast notifikasi & voucher. Klik ikon Anggota untuk melihat, menambah, mengeluarkan & import member',
    icon: 'UserFilled',
    endpoint: 'member-groups',
    columns: [
      { key: 'name', label: 'Nama Group', minWidth: 180, sortable: true },
      { key: 'description', label: 'Keterangan', minWidth: 260, empty: '-' },
      { key: '_count.members', label: 'Jumlah Member', width: 140, type: 'number' },
      { key: 'createdAt', label: 'Dibuat', width: 170, type: 'datetime', sortable: true },
    ],
    fields: [
      { key: 'name', label: 'Nama Group', type: 'text', required: true, placeholder: 'mis. Peserta Event Desember' },
      { key: 'description', label: 'Keterangan', type: 'textarea', full: true },
    ],
  },

  'member-tags': {
    title: 'Tag Member',
    subtitle: 'Kelompokkan member (mis. VIP, Karyawan) untuk target notifikasi & voucher. Klik ikon Anggota untuk mengelola member',
    icon: 'CollectionTag',
    endpoint: 'member-tags',
    columns: [
      { key: 'name', label: 'Nama Tag', minWidth: 160, sortable: true },
      { key: 'color', label: 'Warna', width: 130, type: 'color' },
      { key: 'description', label: 'Keterangan', minWidth: 240, empty: '-' },
      { key: '_count.members', label: 'Jumlah Member', width: 140, type: 'number' },
      { key: 'createdAt', label: 'Dibuat', width: 170, type: 'datetime', sortable: true },
    ],
    fields: [
      { key: 'name', label: 'Nama Tag', type: 'text', required: true, placeholder: 'mis. VIP' },
      { key: 'color', label: 'Warna', type: 'color', tooltip: 'Warna badge tag di daftar member (opsional)' },
      { key: 'description', label: 'Keterangan', type: 'textarea', full: true },
    ],
  },

  tiers: {
    title: 'Tier Member',
    subtitle: 'Tier otomatis naik / turun dari total belanja 365 hari terakhir',
    icon: 'Medal',
    endpoint: 'tiers',
    columns: [
      { key: 'name', label: 'Nama', width: 140 },
      { key: 'title', label: 'Judul', minWidth: 180 },
      { key: 'minSpend', label: 'Min. Belanja 365 Hari', width: 190, type: 'currency', sortable: true },
      { key: 'pointMultiplier', label: 'Multiplier Poin', width: 130, format: (v) => `${Number(v ?? 1).toLocaleString('id-ID')}x` },
      { key: 'birthdayVoucherTemplates', label: 'Voucher Ulang Tahun', minWidth: 220, format: (v) => (v?.length ? v.map((t) => t.title).join(', ') : '-') },
      { key: '_count.benefits', label: 'Benefit', width: 100, type: 'number' },
      { key: '_count.members', label: 'Member', width: 100, type: 'number' },
    ],
    fields: [
      { key: 'name', label: 'Nama', type: 'text', required: true, placeholder: 'Blue / Silver / Gold' },
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'minSpend', label: 'Minimal Belanja 365 Hari', type: 'currency', required: true, default: 0 },
      { key: 'pointMultiplier', label: 'Multiplier Poin', type: 'number', min: 0.1, max: 10, step: 0.5, precision: 2, default: 1, tooltip: 'Pengali poin transaksi member tier ini, mis. 1 / 1.5 / 2 (dikalikan juga dengan multiplier outlet)' },
      {
        key: 'birthdayVoucherTemplateIds',
        label: 'Voucher Ulang Tahun',
        type: 'relation',
        multiple: true,
        endpoint: 'voucher-templates',
        labelKey: 'title',
        optionsKey: 'birthdayVoucherTemplates',
        default: () => [],
        full: true,
        placeholder: 'Cari & pilih voucher (bisa lebih dari satu); kosong = tanpa voucher ulang tahun',
        tooltip: 'Setiap voucher terpilih terbit otomatis sekali per tahun di hari ulang tahun member (00:05 WIB). Hanya untuk member yang sudah terdaftar minimal 7 hari sebelum hari ulang tahunnya.',
      },
    ],
  },

  'tier-benefits': {
    title: 'Benefit Tier',
    subtitle: 'Benefit yang didapat member di tiap tier',
    icon: 'Present',
    endpoint: 'tier-benefits',
    columns: [
      { key: 'imageUrl', label: 'Gambar', width: 96, type: 'image' },
      { key: 'tier.name', label: 'Tier', width: 120, type: 'tag' },
      { key: 'title', label: 'Benefit', minWidth: 220 },
      { key: 'description', label: 'Deskripsi', minWidth: 260, empty: '-' },
      { key: 'sortOrder', label: 'Urutan', width: 90, sortable: true },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [
      { key: 'tierId', label: 'Tier', type: 'relation', endpoint: 'tiers', labelKey: 'name' },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'tierId', label: 'Tier', type: 'relation', endpoint: 'tiers', labelKey: 'name', required: true },
      { key: 'title', label: 'Judul Benefit', type: 'text', required: true, placeholder: 'Birthday Voucher 10%', tooltip: 'Teks chip benefit di aplikasi' },
      { key: 'sortOrder', label: 'Urutan Tampil', type: 'number', min: 1, default: 1 },
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true, tooltip: 'Tab DESCRIPTION di halaman detail benefit' },
      { key: 'name', label: 'Judul Halaman Detail', type: 'text', placeholder: 'Birthday Voucher', hint: 'Kosong = pakai Judul Benefit' },
      { key: 'headline', label: 'Headline', type: 'text', placeholder: 'Birthday Voucher: 10% up to 100K', hint: 'Di bawah gambar; kosong = pakai Judul Benefit' },
      { key: 'terms', label: 'Syarat & Ketentuan', type: 'textarea', full: true, tooltip: 'Tab T & C di halaman detail benefit' },
      { key: 'imageUrl', label: 'Gambar', type: 'image', folder: 'benefits', hint: 'PNG / JPG / WEBP, maks. 2 MB, rasio 16:9.' },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  merchants: {
    title: 'Outlet',
    subtitle: 'Daftar outlet Pancious',
    icon: 'Shop',
    endpoint: 'merchants',
    columns: [
      { key: 'imageUrl', label: 'Foto', width: 96, type: 'image' },
      { key: 'code', label: 'Kode', width: 90 },
      { key: 'name', label: 'Nama', minWidth: 200 },
      { key: 'brand.name', label: 'Brand', width: 130, empty: '-' },
      { key: 'city.name', label: 'Kota', width: 130, empty: '-' },
      { key: 'mapsUrl', label: 'Google Maps', width: 120, format: (v) => (v ? 'Ada' : '-') },
      { key: 'whatsapp', label: 'WhatsApp', width: 150, format: (v) => (v ? toLocalPhone(v) : '-') },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [
      { key: 'brandId', label: 'Brand', ...brandRel },
      { key: 'cityId', label: 'Kota', ...cityRel },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'code', label: 'Kode', type: 'text', required: true, placeholder: 'Sama dengan kode outlet di POS ESB' },
      { key: 'name', label: 'Nama', type: 'text', required: true },
      { key: 'displayName', label: 'Nama Tampil di Aplikasi', type: 'text', placeholder: 'Pancious - Central Park Mall', tooltip: 'Nama lengkap di kartu Dine aplikasi; kosong = pakai Nama' },
      { key: 'brandId', label: 'Brand', ...brandRel, required: true },
      { key: 'cityId', label: 'Kota', ...cityRel, tooltip: 'Tab kota di halaman Dine aplikasi' },
      { key: 'imageUrl', label: 'Foto Outlet', type: 'image', folder: 'merchants', required: true, hint: 'PNG / JPG / WEBP, maks. 2 MB, landscape ±370×150', tooltip: 'Foto pertama carousel di halaman Dine' },
      { key: 'images', label: 'Foto Tambahan (carousel)', type: 'images', folder: 'merchants', max: 8, tooltip: 'Tampil setelah Foto Outlet, urut dari atas; idealnya total 3–5 foto' },
      { key: 'address', label: 'Alamat', type: 'textarea', required: true, full: true },
      { key: 'openHours', label: 'Jam Buka', type: 'text', placeholder: '10:00 - 22:00' },
      { key: 'phone', label: 'Telepon', type: 'text', placeholder: '021-1234567' },
      { key: 'whatsapp', label: 'No. WhatsApp', type: 'text', placeholder: '081234567890', tooltip: 'Nomor HP WhatsApp outlet (08xx / 62xx / +62). Di aplikasi jadi tombol chat WhatsApp; kosong = tidak ditampilkan' },
      {
        key: 'mapsUrl',
        label: 'Link Google Maps',
        type: 'text',
        full: true,
        placeholder: 'https://maps.app.goo.gl/... atau https://www.google.com/maps/place/...',
        tooltip: 'Buka outlet di Google Maps → Bagikan → Salin link. Koordinat untuk jarak outlet di aplikasi diambil otomatis dari link ini',
      },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  cities: {
    title: 'Kota & Menu',
    subtitle: 'Urutan tab kota di halaman Dine aplikasi & link menu per kota (tombol Menu)',
    icon: 'Location',
    endpoint: 'cities',
    columns: [
      { key: 'sortOrder', label: 'Urutan', width: 90, sortable: true },
      { key: 'name', label: 'Kota', minWidth: 160, sortable: true },
      { key: 'menuUrl', label: 'Link Menu', minWidth: 260, empty: 'Belum diisi (tidak tampil di daftar menu)' },
      { key: '_count.merchants', label: 'Outlet', width: 90, type: 'number' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [{ key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER }],
    fields: [
      { key: 'name', label: 'Nama Kota', type: 'text', required: true, placeholder: 'Jakarta' },
      { key: 'sortOrder', label: 'Urutan Tampil', type: 'number', min: 1, default: 1 },
      { key: 'menuUrl', label: 'Link Menu (https)', type: 'text', full: true, placeholder: 'https://pancious.com/menu/jakarta.pdf', tooltip: 'PDF atau halaman web menu kota ini; kosong = kota tidak tampil di daftar Menu aplikasi' },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  rewards: {
    title: 'Katalog Reward',
    subtitle: 'Item yang bisa ditukar poin; saat ditukar member mendapat voucher dari master voucher',
    icon: 'Present',
    endpoint: 'rewards',
    columns: [
      { key: 'imageUrl', label: 'Gambar', width: 96, type: 'image' },
      { key: 'title', label: 'Judul', minWidth: 200 },
      { key: 'voucherTemplate.title', label: 'Master Voucher', minWidth: 200, empty: '-' },
      { key: 'voucherTemplate.merchants', label: 'Outlet', minWidth: 150, format: outletNames },
      { key: 'category', label: 'Kategori', width: 140 },
      { key: 'cost', label: 'Biaya Poin', width: 110, type: 'number', sortable: true },
      { key: 'stock', label: 'Stok', width: 120, sortable: true, format: (v) => (v === 0 ? 'Tidak terbatas' : Number(v).toLocaleString('id-ID')) },
      { key: 'featured', label: 'Featured', width: 100, type: 'bool', trueLabel: 'Ya', falseLabel: '-' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [
      { key: 'voucherTemplateId', label: 'Master Voucher', ...templateRel },
      { key: 'category', label: 'Kategori', type: 'select', options: REWARD_CATEGORIES },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'voucherTemplateId', label: 'Master Voucher (didapat saat ditukar)', ...templateRel, required: true },
      { key: 'badge', label: 'Badge', type: 'text', placeholder: 'Populer, Hemat 50%, ...' },
      { key: 'category', label: 'Kategori', type: 'select', options: REWARD_CATEGORIES, required: true },
      { key: 'imageUrl', label: 'Gambar Reward', type: 'image', folder: 'rewards', required: true, hint: 'PNG / JPG / WEBP, maks. 2 MB, rasio 16:9', tooltip: 'Tampil di katalog reward aplikasi' },
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true },
      { key: 'cost', label: 'Biaya Poin', type: 'number', required: true, min: 0 },
      { key: 'originalCost', label: 'Harga Coret (Poin)', type: 'number', min: 0 },
      { key: 'stock', label: 'Stok (0 = tidak terbatas)', type: 'number', min: 0, default: 0 },
      { key: 'featured', label: 'Featured', type: 'switch', default: false },
      { key: 'limited', label: 'Promo Terbatas', type: 'switch', default: false },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  'voucher-templates': {
    title: 'Master Voucher',
    subtitle: 'Template voucher (tipe ESB, nilai, masa berlaku, outlet) yang diterbitkan ke member',
    icon: 'Tickets',
    endpoint: 'voucher-templates',
    importable: true,
    columns: [
      { key: 'imageUrl', label: 'Gambar', width: 96, type: 'image' },
      { key: 'title', label: 'Judul', minWidth: 220 },
      { key: 'voucherType', label: 'Tipe ESB', width: 170, type: 'enum', options: ESB_VOUCHER_TYPES },
      { key: 'segment', label: 'Segmen', width: 120, type: 'segment', segment: segmentInfo, empty: 'Reguler' },
      { key: 'amount', label: 'Nilai', minWidth: 160, format: voucherValue },
      { key: 'minSpend', label: 'Min. Belanja', width: 130, type: 'currency' },
      { key: 'merchants', label: 'Outlet', minWidth: 150, format: outletNames },
      { key: 'validDays', label: 'Masa Berlaku', width: 120, format: (v) => `${v} hari` },
      { key: 'validFrom', label: 'Periode', width: 200, format: (_v, row) => voucherPeriod(row) },
      { key: 'usableDays', label: 'Hari Pakai', width: 140, format: usableDaysLabel },
      { key: '_count.rewards', label: 'Reward', width: 90, type: 'number' },
      { key: '_count.vouchers', label: 'Terbit', width: 90, type: 'number' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [
      { key: 'voucherType', label: 'Tipe ESB', type: 'select', options: ESB_VOUCHER_TYPES },
      { key: 'segment', label: 'Segmen', type: 'select', options: VOUCHER_SEGMENTS },
      outletFilter,
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true, full: true },
      { key: 'voucherType', label: 'Tipe Voucher ESB', type: 'select', options: ESB_VOUCHER_TYPES, required: true },
      { key: 'category', label: 'Kategori', type: 'select', options: VOUCHER_CATEGORIES, required: true },
      {
        key: 'segment',
        label: 'Segmen',
        type: 'select',
        options: VOUCHER_SEGMENTS,
        placeholder: 'Reguler',
        tooltip: 'Kosong = Reguler (diterbitkan manual / lewat reward). Initial = terbit otomatis saat member registrasi. Comeback = terbit otomatis bila member tidak bertransaksi lebih dari N hari',
      },
      {
        key: 'segmentDays',
        label: 'Tidak Transaksi Lebih Dari (hari)',
        type: 'number',
        min: 1,
        max: 3650,
        required: true,
        placeholder: '90 / 180',
        showIf: (m) => m.segment === 'COMEBACK',
        presets: [{ label: '90 hari', value: 90 }, { label: '180 hari', value: 180 }],
        tooltip: 'Comeback voucher terbit ke member yang transaksi terakhirnya lebih lama dari jumlah hari ini',
      },
      { key: 'imageUrl', label: 'Gambar Voucher', type: 'image', folder: 'vouchers', required: true, hint: 'PNG / JPG / WEBP, maks. 2 MB, rasio 16:9' },
      { key: 'itemName', label: 'Nama Item', type: 'text', showIf: isType('ITEM') },
      { key: 'itemCode', label: 'Item Code (menuCode ESB)', type: 'text', showIf: isType('ITEM') },
      { key: 'discountPercent', label: 'Diskon (%)', type: 'number', min: 0, max: 100, precision: 2, showIf: isType('DISCOUNT') },
      { key: 'maxDiscount', label: 'Maksimal Potongan (opsional)', type: 'currency', showIf: isType('DISCOUNT'), tooltip: 'Mis. 10% s/d Rp100.000; kosong = tanpa batas. Atur juga batas yang sama di promotion code ESB' },
      { key: 'amount', label: 'Nominal', type: 'currency', showIf: isType('PAYMENT', 'OPEN_BILL_DISCOUNT_RP') },
      { key: 'promotionCode', label: 'Promotion Code ESB', type: 'text', showIf: isType('ITEM', 'DISCOUNT', 'PAYMENT', 'OPEN_BILL_DISCOUNT_RP') },
      { key: 'minSpend', label: 'Min. Belanja', type: 'currency', default: 0 },
      {
        key: 'merchantIds',
        label: 'Outlet',
        ...merchantRel,
        multiple: true,
        optionsKey: 'merchants',
        default: () => [],
        placeholder: 'Kosong = berlaku di semua outlet',
        tooltip: 'Bisa pilih lebih dari satu outlet. Voucher hanya bisa dipakai di outlet yang dipilih; kosong = semua outlet',
      },
      { key: 'validDays', label: 'Masa Berlaku (hari sejak terbit)', type: 'number', min: 1, default: 30, required: true, onChange: syncUntilFromDays, tooltip: 'Bila Mulai Berlaku diisi, Batas Akhir otomatis = Mulai Berlaku + masa berlaku' },
      { key: 'validFrom', label: 'Mulai Berlaku (opsional)', type: 'date', placeholder: 'Voucher belum bisa dipakai sebelum tanggal ini', onChange: syncUntilFromDays },
      { key: 'validUntil', label: 'Batas Akhir (opsional)', type: 'date', placeholder: 'Voucher tidak berlaku melewati tanggal ini', onChange: syncDaysFromRange, tooltip: 'Bila Mulai Berlaku diisi, Masa Berlaku otomatis = selisih hari Mulai Berlaku s/d Batas Akhir' },
      {
        key: 'usableDays',
        label: 'Hari Pakai',
        type: 'select',
        multiple: true,
        options: WEEK_DAYS,
        default: () => [],
        placeholder: 'Kosong = setiap hari',
        presets: [{ label: 'Weekday', value: [1, 2, 3, 4, 5] }, { label: 'Weekend', value: [6, 7] }, { label: 'Setiap hari', value: [] }],
        tooltip: 'Di luar hari ini voucher tampil abu-abu di aplikasi & ditolak di POS',
      },
      { key: 'tag', label: 'Tag', type: 'tag-list', placeholder: 'Ketik tag lalu tekan Enter' },
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true, rows: 4 },
      { key: 'howToUse', label: 'Cara Pakai', type: 'textarea', full: true, rows: 4, placeholder: 'Kosong = teks cara pakai standar (tunjukkan QR / kode voucher ke kasir)' },
      { key: 'terms', label: 'Syarat & Ketentuan', type: 'textarea', full: true, rows: 4 },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  vouchers: {
    title: 'Voucher Member',
    subtitle: 'Daftar member dan voucher yang dimiliki (terbit dari master voucher)',
    icon: 'Ticket',
    endpoint: 'vouchers',
    exportable: true, // tombol Export Excel (permission export)
    exportDialog: true, // popup jumlah data sebelum export; per 5.000 baris 1 file, lebih dari 1 file = 1 ZIP
    importable: true,
    columns: [
      { key: 'code', label: 'Kode', width: 140 },
      { key: 'member.fullName', label: 'Member', minWidth: 160 },
      { key: 'member.memberCode', label: 'Kode Member', width: 130 },
      { key: 'title', label: 'Voucher', minWidth: 200 },
      { key: 'voucherType', label: 'Tipe ESB', width: 170, type: 'enum', options: ESB_VOUCHER_TYPES },
      { key: 'reward.title', label: 'Dari Reward', minWidth: 150, empty: 'Diterbitkan admin' },
      { key: 'merchants', label: 'Outlet', minWidth: 140, format: outletNames },
      { key: 'validUntil', label: 'Berlaku s/d', width: 130, type: 'date', sortable: true },
      { key: 'usableDays', label: 'Hari Pakai', width: 140, format: usableDaysLabel },
      { key: 'status', label: 'Status', width: 120, type: 'enum', options: VOUCHER_STATUS },
      { key: 'usedAt', label: 'Dipakai Pada', width: 170, type: 'datetime', empty: '-' },
      { key: 'usedMerchant.name', label: 'Dipakai di', minWidth: 140, empty: '-' },
    ],
    filters: [
      { key: 'memberId', label: 'Member', ...memberRel, preload: false },
      { key: 'status', label: 'Status', type: 'select', options: VOUCHER_STATUS },
      { key: 'templateId', label: 'Master Voucher', ...templateRel },
      { key: 'voucherType', label: 'Tipe ESB', type: 'select', options: ESB_VOUCHER_TYPES },
      outletFilter,
    ],
    fields: [
      {
        key: 'memberIds',
        label: 'Member',
        ...memberRel,
        multiple: true,
        createOnly: true,
        default: () => [],
        placeholder: 'Kosong = semua member aktif',
        tooltip: 'Pilih satu / beberapa member, Tag Member dan/atau Group Member (maks. 2.000 member per penerbitan). Kosongkan Member, Tag Member & Group Member untuk menerbitkan voucher ke SEMUA member aktif (diproses di latar belakang).',
      },
      {
        key: 'tagIds',
        label: 'Tag Member',
        ...memberTagRel,
        multiple: true,
        createOnly: true,
        default: () => [],
        placeholder: 'Opsional, semua member aktif dengan tag ini',
        tooltip: 'Voucher terbit untuk semua member aktif yang punya salah satu tag terpilih (digabung dengan Member di atas, tanpa duplikat).',
      },
      {
        key: 'groupIds',
        label: 'Group Member',
        ...memberGroupRel,
        multiple: true,
        createOnly: true,
        default: () => [],
        placeholder: 'Opsional, semua member aktif di group ini',
        tooltip: 'Voucher terbit untuk semua member aktif anggota salah satu group terpilih (digabung dengan Member & Tag Member, tanpa duplikat).',
      },
      { key: 'templateId', label: 'Master Voucher', ...templateRel, required: true, createOnly: true },
      { key: 'validUntil', label: 'Berlaku s/d', type: 'date', placeholder: 'Kosong = sesuai masa berlaku master' },
      { key: 'status', label: 'Status', type: 'select', options: VOUCHER_STATUS, editOnly: true },
    ],
  },

  challenges: {
    title: 'Challenge',
    subtitle: 'Tantangan member (mis. belanja Rp5 jt sebelum 31 Des) dengan hadiah voucher & poin otomatis saat target tercapai',
    icon: 'Trophy',
    endpoint: 'challenges',
    columns: [
      { key: 'title', label: 'Judul', minWidth: 240 },
      { key: 'kind', label: 'Jenis', width: 190, type: 'enum', options: CHALLENGE_KINDS },
      { key: 'type', label: 'Jenis Target', width: 200, type: 'enum', options: CHALLENGE_TYPES },
      { key: 'target', label: 'Target', minWidth: 200, format: (_v, row) => challengeTargetFull(row) },
      { key: 'prerequisite.title', label: 'Terbuka Setelah', minWidth: 180, empty: '-' },
      { key: 'endAt', label: 'Periode', width: 220, format: (_v, row) => challengePeriod(row) },
      { key: 'rewardPoints', label: 'Hadiah', minWidth: 200, format: (_v, row) => challengeReward(row) },
      { key: 'merchants', label: 'Outlet', width: 160, format: outletNames },
      { key: 'participants', label: 'Peserta', width: 90, type: 'number' },
      { key: 'completed', label: 'Selesai', width: 90, type: 'number' },
      { key: 'isActive', label: 'Status', width: 120, type: 'badge', badge: (_v, row) => challengeStatus(row) },
    ],
    filters: [
      { key: 'kind', label: 'Jenis', type: 'select', options: CHALLENGE_KINDS },
      { key: 'type', label: 'Jenis Target', type: 'select', options: CHALLENGE_TYPES },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
      outletFilter,
    ],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true, full: true, placeholder: 'Pancious Explorer: Spend Rp5M' },
      { key: 'kind', label: 'Jenis Challenge', type: 'select', options: CHALLENGE_KINDS, required: true, default: 'MAIN', tooltip: 'Main otomatis diikuti semua member; Side harus di-apply member dari aplikasi' },
      // Main: target nilai / jumlah transaksi / outlet; Side: jumlah item menu / kategori
      { key: 'type', label: 'Jenis Target', type: 'select', options: (m) => CHALLENGE_TYPES.filter((t) => (t.value === 'ITEM_QTY') === !isMain(m)), required: true, default: 'SPEND' },
      {
        key: 'target',
        label: (m) => ({ SPEND: 'Target belanja sebelum pajak', OUTLETS: 'Target jumlah outlet berbeda', ITEM_QTY: 'Target jumlah item (qty)' })[m.type] ?? 'Target jumlah transaksi',
        type: 'number',
        // Target SPEND berupa nominal Rupiah
        currencyIf: (m) => m.type === 'SPEND',
        min: 1,
        step: 1,
        required: true,
      },
      { key: 'minVisits', label: 'Minimal Kunjungan (opsional)', type: 'number', min: 1, step: 1, placeholder: 'mis. 2 = harus datang 2x', showIf: (m) => isMain(m) && m.type !== 'TRANSACTIONS' },
      {
        key: 'prerequisiteId',
        label: 'Terbuka Setelah Challenge (opsional)',
        type: 'relation',
        endpoint: 'challenges',
        labelKey: 'title',
        placeholder: 'Kosong = langsung berlaku untuk semua member',
        tooltip: 'Challenge berantai: terbuka setelah member menyelesaikan Main challenge ini, menghitung transaksi sesudahnya',
        showIf: isMain,
      },
      { key: 'itemCodes', label: 'Menu yang Dihitung', type: 'tags', showIf: (m) => m.type === 'ITEM_QTY', tooltip: 'Kode menu ESB (itemCode) atau nama menu persis, mis. PNC01 / Pancake Original' },
      { key: 'itemCategories', label: 'Kategori Menu yang Dihitung', type: 'tags', showIf: (m) => m.type === 'ITEM_QTY', tooltip: 'Nama kategori menu di ESB, mis. Pancake. Item dihitung bila menu ATAU kategorinya cocok' },
      {
        key: 'activeDays',
        label: 'Hari Transaksi Dihitung',
        type: 'select',
        multiple: true,
        options: WEEK_DAYS,
        default: () => [],
        placeholder: 'Kosong = setiap hari',
        presets: [{ label: 'Weekday', value: [1, 2, 3, 4, 5] }, { label: 'Weekend', value: [6, 7] }, { label: 'Setiap hari', value: [] }],
        tooltip: 'Hanya transaksi di hari ini (WIB) yang dihitung, mis. Dine In di Weekend',
      },
      { key: 'dineInOnly', label: 'Hanya Dine In', type: 'switch', default: false, tooltip: 'Hanya transaksi dengan mode Dine In di POS ESB yang dihitung' },
      { key: 'startAt', label: 'Mulai', type: 'date', required: true },
      { key: 'endAt', label: 'Berakhir (selesaikan sebelum)', type: 'date', required: true },
      { key: 'voucherTemplateId', label: 'Hadiah Voucher', type: 'relation', endpoint: 'voucher-templates', labelKey: 'title', placeholder: 'Pilih master voucher (opsional)' },
      { key: 'rewardPoints', label: 'Hadiah Poin', type: 'number', min: 0, step: 10, default: 0 },
      {
        key: 'merchantIds',
        label: 'Outlet',
        ...merchantRel,
        multiple: true,
        optionsKey: 'merchants',
        default: () => [],
        placeholder: 'Kosong = transaksi di semua outlet dihitung',
        tooltip: 'Bisa pilih lebih dari satu outlet. Hanya transaksi di outlet terpilih yang dihitung; kosong = semua outlet',
      },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
      // Tiga tab detail challenge di aplikasi mobile
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true, rows: 5, placeholder: 'Every brunch, dinner, and after-work drink adds up...' },
      { key: 'rules', label: 'Aturan', type: 'textarea', full: true, rows: 5, placeholder: 'Cara menyelesaikan challenge, mis. scan QR member setiap transaksi; akumulasi belanja sebelum pajak...' },
      { key: 'terms', label: 'Syarat & Ketentuan', type: 'textarea', full: true, rows: 5 },
    ],
  },

  'challenge-progress': {
    title: 'Progress Challenge',
    subtitle: 'Progress tiap member, dihitung otomatis dari transaksi (E-Receipt) dalam periode challenge',
    icon: 'DataLine',
    endpoint: 'challenge-progress',
    readOnly: true,
    columns: [
      { key: 'member.fullName', label: 'Member', minWidth: 160 },
      { key: 'member.memberCode', label: 'Kode', width: 130 },
      { key: 'challenge.title', label: 'Challenge', minWidth: 220 },
      { key: 'challenge.kind', label: 'Jenis', width: 190, type: 'enum', options: CHALLENGE_KINDS },
      { key: 'joinedAt', label: 'Ikut / Terbuka', width: 170, type: 'datetime', empty: 'Otomatis', sortable: true },
      {
        key: 'progress',
        label: 'Progress',
        minWidth: 260,
        type: 'progress',
        sortable: true,
        progress: (row) => ({
          percent: row.challenge?.target ? Math.min(100, Math.floor((row.progress / row.challenge.target) * 100)) : 0,
          text: `${challengeTarget(row.challenge?.type, row.progress)} / ${challengeTarget(row.challenge?.type, row.challenge?.target)}${row.challenge?.minVisits ? ` · ${row.visits}/${row.challenge.minVisits}x datang` : ''}`,
        }),
      },
      {
        key: 'completedAt',
        label: 'Status',
        width: 140,
        type: 'badge',
        badge: (v, row) => (v ? { label: 'Selesai', color: 'success' } : new Date(row.challenge?.endAt) < Date.now() ? { label: 'Tidak tercapai', color: 'info' } : { label: 'Berjalan', color: 'warning' }),
      },
      { key: 'completedAt', label: 'Selesai Pada', width: 170, type: 'datetime', empty: '-', sortable: true },
      { key: 'pointsAwarded', label: 'Hadiah', minWidth: 190, format: (_v, row) => [row.voucher?.code && `Voucher ${row.voucher.code}`, row.pointsAwarded > 0 && `+${num(row.pointsAwarded)} poin`].filter(Boolean).join(' · ') || '-' },
      { key: 'updatedAt', label: 'Update Terakhir', width: 170, type: 'datetime', sortable: true },
    ],
    filters: [
      { key: 'challengeId', label: 'Challenge', type: 'relation', endpoint: 'challenges', labelKey: 'title' },
      { key: 'memberId', label: 'Member', ...memberRel, preload: false },
      { key: 'completedAt', label: 'Status', type: 'select', options: [{ label: 'Selesai', value: 'true' }, { label: 'Belum selesai', value: 'false' }] },
    ],
  },

  promotions: {
    title: 'Promosi',
    subtitle: 'Banner promosi di halaman Promotions aplikasi mobile (tampil saat aktif & dalam periode tayang)',
    icon: 'Picture',
    endpoint: 'promotions',
    columns: [
      { key: 'imageUrl', label: 'Banner', width: 96, type: 'image' },
      { key: 'title', label: 'Judul', minWidth: 240 },
      { key: 'sortOrder', label: 'Urutan', width: 90, type: 'number', sortable: true },
      { key: 'startAt', label: 'Mulai', width: 130, type: 'date', empty: 'Langsung', sortable: true },
      { key: 'endAt', label: 'Berakhir', width: 130, type: 'date', empty: 'Tanpa batas', sortable: true },
      {
        key: 'isActive',
        label: 'Status',
        width: 130,
        type: 'badge',
        badge: (_v, row) => {
          const now = Date.now();
          if (!row.isActive) return { label: 'Nonaktif', color: 'info' };
          if (row.startAt && new Date(row.startAt) > now) return { label: 'Terjadwal', color: 'warning' };
          if (row.endAt && new Date(row.endAt) < now) return { label: 'Berakhir', color: 'info' };
          return { label: 'Tayang', color: 'success' };
        },
      },
    ],
    filters: [{ key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER }],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true, full: true },
      { key: 'imageUrl', label: 'Banner', type: 'image', folder: 'promotions', required: true, hint: 'PNG / JPG / WEBP, maks. 2 MB, rasio 16:9' },
      { key: 'startAt', label: 'Mulai Tayang', type: 'date', placeholder: 'Kosong = langsung tayang' },
      { key: 'endAt', label: 'Berakhir', type: 'date', placeholder: 'Kosong = tanpa batas' },
      { key: 'sortOrder', label: 'Urutan (mulai dari 1)', type: 'number', min: 1, default: 1, step: 1 },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true, rows: 6 },
    ],
  },

  notifications: {
    title: 'Notifikasi',
    subtitle: 'Kirim notifikasi ke member atau broadcast',
    icon: 'Bell',
    endpoint: 'notifications',
    // Import Excel blast notifikasi (penerima per baris)
    importable: true,
    // Notifikasi yang sudah terkirim (push) tidak bisa diedit; hapus lalu kirim ulang bila perlu
    noEdit: true,
    columns: [
      { key: 'imageUrl', label: 'Gambar', width: 96, type: 'image' },
      { key: 'title', label: 'Judul', minWidth: 200 },
      { key: 'body', label: 'Isi', minWidth: 260 },
      { key: 'ctaText', label: 'CTA', minWidth: 180 },
      { key: 'footer', label: 'Footer', minWidth: 160 },
      { key: 'type', label: 'Tipe', width: 110, type: 'enum', options: NOTIF_TYPES },
      { key: 'member.fullName', label: 'Penerima', width: 170, empty: 'Broadcast' },
      { key: 'isRead', label: 'Dibaca', width: 90, type: 'bool', trueLabel: 'Ya', falseLabel: 'Belum' },
      { key: 'createdAt', label: 'Dikirim', width: 170, type: 'datetime', sortable: true },
    ],
    filters: [{ key: 'type', label: 'Tipe', type: 'select', options: NOTIF_TYPE_OPTIONS }, { key: 'memberId', label: 'Member', ...memberRel, preload: false }],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true, full: true },
      {
        key: 'imageUrl',
        label: 'Gambar',
        type: 'image',
        folder: 'notifications',
        aspectRatio: '1 / 1',
        full: true,
        hint: 'Opsional. PNG / JPG / WEBP, maks. 2 MB, rasio 1:1 (persegi)',
        tooltip: 'Tampil sebagai gambar besar di push notification (Firebase) dan di daftar notifikasi aplikasi',
      },
      { key: 'body', label: 'Isi Pesan', type: 'textarea', required: true, full: true },
      // CTA & footer opsional: muncul setelah gambar berhasil diupload
      {
        key: 'ctaText',
        label: 'CTA',
        type: 'text',
        full: true,
        maxlength: 100,
        showIf: (m) => !!m.imageUrl,
        placeholder: 'Opsional, mis. Daftar sekarang di website kami',
        tooltip: 'Baris ajakan di akhir isi pesan (push & daftar notifikasi aplikasi)',
      },
      {
        key: 'footer',
        label: 'Footer',
        type: 'text',
        full: true,
        maxlength: 60,
        showIf: (m) => !!m.imageUrl,
        placeholder: 'Opsional, mis. Pancious · Pesan otomatis',
        tooltip: 'Teks kecil di bawah isi pesan, maks. 60 karakter',
      },
      { key: 'type', label: 'Tipe', type: 'select', options: NOTIF_TYPE_OPTIONS, default: 'SYSTEM' },
      // Boleh pilih banyak member (satu notifikasi per member)
      {
        key: 'memberIds',
        label: 'Penerima',
        ...memberRel,
        multiple: true,
        createOnly: true,
        placeholder: 'Kosong = broadcast ke semua member',
        tooltip: 'Pilih satu atau beberapa member (maks. 500). Kosongkan Penerima, Tag Member & Group Member untuk broadcast ke semua member.',
      },
      {
        key: 'tagIds',
        label: 'Tag Member',
        ...memberTagRel,
        multiple: true,
        createOnly: true,
        default: () => [],
        placeholder: 'Kirim ke semua member dengan tag ini',
        tooltip: 'Notifikasi dikirim ke semua member aktif yang punya salah satu tag terpilih (digabung dengan Penerima, tanpa duplikat; maks. 20.000 member).',
      },
      {
        key: 'groupIds',
        label: 'Group Member',
        ...memberGroupRel,
        multiple: true,
        createOnly: true,
        default: () => [],
        placeholder: 'Kirim ke semua anggota group ini',
        tooltip: 'Notifikasi dikirim ke semua member aktif anggota salah satu group terpilih (digabung dengan Penerima & Tag Member, tanpa duplikat; maks. 20.000 member).',
      },
    ],
  },

  transactions: {
    title: 'Riwayat Poin',
    subtitle: 'Mutasi poin seluruh member (read-only)',
    icon: 'Coin',
    endpoint: 'transactions',
    exportable: true, // tombol Export Excel (permission export)
    exportDialog: true, // popup jumlah data sebelum export; per 5.000 baris 1 file, lebih dari 1 file = 1 ZIP
    readOnly: true,
    columns: [
      { key: 'createdAt', label: 'Waktu', width: 170, type: 'datetime', sortable: true },
      // Nama member bisa diklik → halaman Detail Member (tabel & drawer detail)
      { key: 'member.fullName', label: 'Member', minWidth: 160, link: { to: (r) => (r.memberId ? `/members/${r.memberId}` : null), resource: 'members' } },
      { key: 'type', label: 'Tipe', width: 130, type: 'enum', options: TX_TYPES },
      { key: 'title', label: 'Keterangan', minWidth: 240 },
      { key: 'info', label: 'Info', minWidth: 160 },
      { key: 'points', label: 'Poin', width: 100, type: 'points', sortable: true },
    ],
    filters: [
      { key: 'date', label: 'Tanggal', type: 'daterange', maxDays: 90, required: true },
      { key: 'type', label: 'Tipe', type: 'select', options: TX_TYPES },
      { key: 'memberId', label: 'Member', ...memberRel, preload: false },
    ],
  },

  receipts: {
    title: 'E-Receipt',
    subtitle: 'Struk transaksi kasir dari POS (read-only)',
    icon: 'Tickets',
    endpoint: 'receipts',
    exportable: true, // tombol Export Excel (permission export)
    exportDialog: true, // popup jumlah data sebelum export; per 5.000 baris 1 file, lebih dari 1 file = 1 ZIP
    readOnly: true,
    columns: [
      { key: 'invoice', label: 'Invoice', width: 190 },
      { key: 'transactedAt', label: 'Waktu', width: 170, type: 'datetime', sortable: true },
      // Nama member bisa diklik → halaman Detail Member (tabel & drawer detail)
      { key: 'member.fullName', label: 'Member', minWidth: 160, link: { to: (r) => (r.memberId ? `/members/${r.memberId}` : null), resource: 'members' } },
      { key: 'merchant.name', label: 'Outlet', minWidth: 160 },
      { key: 'total', label: 'Total', width: 130, type: 'currency', sortable: true },
      { key: 'pointsEarned', label: 'Poin', width: 90, type: 'number' },
      { key: 'paymentMethod', label: 'Pembayaran', minWidth: 160 },
      { key: 'isSuspicious', label: 'Mencurigakan', width: 130, type: 'bool', trueLabel: 'Mencurigakan', falseLabel: '-', trueType: 'danger' },
    ],
    filters: [
      { key: 'date', label: 'Tanggal', type: 'daterange', maxDays: 90, required: true },
      { key: 'merchantId', label: 'Outlet', ...merchantRel },
      { key: 'memberId', label: 'Member', ...memberRel, preload: false },
      { key: 'isSuspicious', label: 'Mencurigakan', type: 'select', options: [{ label: 'Mencurigakan', value: 'true' }, { label: 'Normal', value: 'false' }] },
    ],
  },

  // Voucher yang sudah dipakai member + transaksi (E-Receipt) tempat voucher dipakai & item yang dibeli
  'voucher-usages': {
    title: 'Riwayat Pemakaian Voucher',
    subtitle: 'Voucher yang sudah dipakai member, beserta transaksi & item yang dibeli (read-only)',
    icon: 'Discount',
    endpoint: 'voucher-usages',
    readOnly: true,
    columns: [
      { key: 'usedAt', label: 'Waktu Pakai', width: 170, type: 'datetime', sortable: true, empty: '-' },
      { key: 'member.phone', label: 'No. HP', width: 140, format: (v) => toLocalPhone(v) || '-' },
      // Nama member bisa diklik → halaman Detail Member (tabel & drawer detail)
      { key: 'member.fullName', label: 'Member', minWidth: 160, link: { to: (r) => (r.memberId ? `/members/${r.memberId}` : null), resource: 'members' } },
      { key: 'member.memberCode', label: 'Kode Member', width: 130 },
      { key: 'code', label: 'Kode Voucher', width: 140 },
      { key: 'title', label: 'Voucher', minWidth: 200 },
      { key: 'voucherType', label: 'Tipe ESB', width: 170, type: 'enum', options: ESB_VOUCHER_TYPES },
      { key: 'usedMerchant.name', label: 'Outlet', minWidth: 150, empty: '-' },
      { key: 'usedReceipt.invoice', label: 'Invoice', width: 190, empty: 'Tanpa transaksi' },
      { key: 'usedReceipt.items', label: 'Item Dibeli', minWidth: 260, format: (items) => (items?.length ? items.map((i) => `${i.qty}x ${i.name}`).join(', ') : '-') },
      { key: 'usedReceipt.voucherDiscount', label: 'Diskon Voucher', width: 140, type: 'currency', empty: '-' },
      { key: 'usedReceipt.total', label: 'Total Transaksi', width: 140, type: 'currency', empty: '-' },
      { key: 'usedReceipt.isVoid', label: 'Void', width: 100, type: 'bool', trueLabel: 'Void', falseLabel: '-', trueType: 'danger' },
    ],
    filters: [
      { key: 'date', label: 'Tanggal Pakai', type: 'daterange', maxDays: 90, required: true },
      { key: 'memberId', label: 'Member', ...memberRel, preload: false },
      { key: 'usedMerchantId', label: 'Outlet', ...merchantRel },
      { key: 'templateId', label: 'Master Voucher', ...templateRel },
      { key: 'voucherType', label: 'Tipe ESB', type: 'select', options: ESB_VOUCHER_TYPES },
    ],
  },

  'esb-transactions': {
    title: 'Transaksi POS',
    subtitle: 'Log transaksi masuk dari POS ESB & BPOS (Post Transaction) & hasil proses poin',
    icon: 'Connection',
    endpoint: 'esb-transactions',
    readOnly: true,
    columns: [
      { key: 'createdAt', label: 'Diterima', width: 170, type: 'datetime', sortable: true },
      { key: 'apiKey.name', label: 'API Key', width: 150, empty: '-' },
      { key: 'salesNo', label: 'Sales No', width: 180 },
      { key: 'transNo', label: 'Bill No', width: 170 },
      { key: 'statusId', label: 'Status POS', width: 110, type: 'enum', options: ESB_TRX_STATUS },
      { key: 'outletCode', label: 'Outlet', width: 120 },
      { key: 'member.fullName', label: 'Member', minWidth: 160, empty: '-' },
      { key: 'grandTotal', label: 'Grand Total', width: 130, type: 'currency', sortable: true },
      { key: 'pointsEarned', label: 'Poin', width: 90, type: 'points', sortable: true },
      { key: 'processStatus', label: 'Hasil', width: 170, type: 'enum', options: ESB_STATUS },
      { key: 'note', label: 'Catatan', minWidth: 220, empty: '-' },
      { key: 'referenceNumber', label: 'Reference Number', minWidth: 300 },
    ],
    filters: [
      { key: 'apiKeyId', label: 'API Key', type: 'relation', endpoint: 'api-keys', labelKey: 'name' },
      { key: 'processStatus', label: 'Hasil', type: 'select', options: ESB_STATUS },
      { key: 'statusId', label: 'Status POS', type: 'select', options: ESB_TRX_STATUS },
      { key: 'merchantId', label: 'Outlet', ...merchantRel, preload: false },
    ],
  },

  'esb-logs': {
    title: 'Log API ESB',
    subtitle: 'Request & response mentah setiap panggilan API ESB (klik ikon mata untuk raw JSON)',
    icon: 'Tickets',
    endpoint: 'esb-logs',
    readOnly: true,
    drawerSize: '760px',
    // Ditampilkan sebagai raw JSON di drawer detail; Request Body paling bawah (hanya tampil bila ada, mis. POST burn / transaction)
    jsonFields: [
      { key: 'responseBody', label: 'Response Body' },
      { key: 'query', label: 'Query Params' },
      { key: 'requestHeaders', label: 'Request Headers' },
      { key: 'requestBody', label: 'Request Body' },
    ],
    // Tombol "Copy as cURL" di drawer detail (API key diganti placeholder <API_KEY>)
    curl: buildCurl,
    columns: [
      { key: 'createdAt', label: 'Waktu', width: 170, type: 'datetime', sortable: true },
      { key: 'method', label: 'Method', width: 90, type: 'enum', options: HTTP_METHODS },
      { key: 'path', label: 'Endpoint', minWidth: 220 },
      { key: 'statusCode', label: 'Status', width: 90, type: 'badge', badge: httpStatusBadge, sortable: true },
      { key: 'durationMs', label: 'Durasi', width: 100, format: (v) => `${num(v)} ms`, sortable: true },
      { key: 'apiKeyName', label: 'API Key', minWidth: 140, empty: '-' },
      { key: 'ip', label: 'IP', width: 140, empty: '-' },
    ],
    filters: [
      { key: 'path', label: 'Endpoint', type: 'select', options: ESB_ENDPOINTS },
      { key: 'method', label: 'Method', type: 'select', options: HTTP_METHODS },
      { key: 'statusCode', label: 'Status', type: 'select', options: HTTP_STATUS_FILTER },
      { key: 'apiKeyId', label: 'API Key', type: 'relation', endpoint: 'api-keys', labelKey: 'name' },
    ],
  },

  'whatsapp-logs': {
    title: 'Laporan WhatsApp',
    subtitle: 'Status pesan WhatsApp OTP via Zenziva (terkirim, diterima, dibaca, gagal) — status diperbarui otomatis dari webhook Zenziva',
    icon: 'ChatDotRound',
    endpoint: 'whatsapp-logs',
    exportable: true, // Export Excel format report outbound Zenziva (permission whatsapp-logs.export)
    readOnly: true,
    drawerSize: '760px',
    jsonFields: [
      { key: 'events', label: 'Riwayat Status (webhook)' },
      { key: 'response', label: 'Respons Zenziva saat kirim' },
    ],
    columns: [
      { key: 'createdAt', label: 'Waktu Kirim', width: 170, type: 'datetime', sortable: true },
      { key: 'phone', label: 'No. HP', width: 150, format: (v) => toLocalPhone(v) || '-' },
      { key: 'purpose', label: 'Keperluan', width: 150, type: 'enum', options: WA_PURPOSES },
      { key: 'status', label: 'Status', width: 120, type: 'enum', options: WA_STATUS },
      { key: 'deliveredAt', label: 'Diterima', width: 170, type: 'datetime', empty: '-' },
      { key: 'readAt', label: 'Dibaca', width: 170, type: 'datetime', empty: '-' },
      { key: 'errorMessage', label: 'Keterangan Gagal', minWidth: 220, empty: '-' },
      { key: 'wamid', label: 'Message ID', minWidth: 200, empty: '-' },
    ],
    filters: [
      { key: 'status', label: 'Status', type: 'select', options: WA_STATUS },
      { key: 'purpose', label: 'Keperluan', type: 'select', options: WA_PURPOSES },
    ],
  },

  reports: {
    title: 'Laporan',
    subtitle: 'Penjualan per outlet & menu, voucher terpakai per member, progres challenge & voucher di-claim',
    icon: 'Histogram',
    view: () => import('@/views/ReportsView.vue'),
  },

  // Semua export Excel CMS di satu halaman; tampil bila admin punya salah satu permission export di bawah
  exports: {
    title: 'Export Data',
    subtitle: 'Semua export Excel CMS di satu tempat',
    icon: 'Download',
    view: () => import('@/views/ExportsView.vue'),
    access: [['members', 'export'], ['receipts', 'export'], ['transactions', 'export'], ['vouchers', 'export'], ['whatsapp-logs', 'export'], ['reports', 'export']],
  },

  configuration: {
    title: 'Konfigurasi',
    subtitle: 'Konversi poin & aturan voucher ulang tahun',
    icon: 'Setting',
    view: () => import('@/views/ConfigurationView.vue'),
  },

  'api-docs': {
    title: 'Dokumentasi API',
    subtitle: 'Swagger API ESB & CMS',
    icon: 'Reading',
    view: () => import('@/views/ApiDocsView.vue'),
  },

  'api-keys': {
    title: 'API Key',
    subtitle: 'Key untuk sistem POS eksternal (ESB / BPOS), dikirim di header mid-client-key',
    icon: 'Key',
    endpoint: 'api-keys',
    columns: [
      { key: 'name', label: 'Nama', minWidth: 200 },
      { key: 'keyPrefix', label: 'Key', width: 160, format: (v) => v + '••••••••' },
      { key: 'posSystem', label: 'Sistem POS', width: 120, type: 'enum', options: POS_SYSTEMS },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
      { key: 'lastUsedAt', label: 'Terakhir Dipakai', width: 170, type: 'datetime', sortable: true },
      { key: 'regeneratedAt', label: 'Regenerate Terakhir', width: 170, type: 'datetime' },
      { key: 'createdAt', label: 'Dibuat', width: 170, type: 'datetime', sortable: true },
    ],
    filters: [{ key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER }],
    fields: [
      { key: 'name', label: 'Nama', type: 'text', required: true, full: true, placeholder: 'mis. ESB POS Production' },
      { key: 'posSystem', label: 'Sistem POS', type: 'select', options: POS_SYSTEMS, default: 'ESB', required: true, tooltip: 'Transaksi yang masuk dengan key ini tercatat sebagai ESB atau BPOS di menu Transaksi POS' },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  admins: {
    title: 'Admin CMS',
    subtitle: 'Pengguna dashboard CMS',
    icon: 'UserFilled',
    endpoint: 'admins',
    columns: [
      { key: 'name', label: 'Nama', minWidth: 180 },
      { key: 'email', label: 'Email', minWidth: 200 },
      { key: 'role.name', label: 'Role', width: 150, type: 'tag' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
      { key: 'lastLoginAt', label: 'Login Terakhir', width: 170, type: 'datetime' },
    ],
    filters: [{ key: 'roleId', label: 'Role', type: 'relation', endpoint: 'roles', labelKey: 'name' }],
    fields: [
      { key: 'name', label: 'Nama', type: 'text', required: true },
      { key: 'email', label: 'Email', type: 'text', required: true, placeholder: 'nama@pancious.id' },
      { key: 'password', label: 'Password', type: 'password', requiredOnCreate: true, placeholder: 'Min. 8 karakter', tooltip: 'Minimal 8 karakter. Saat edit, kosongkan jika password tidak ingin diubah.' },
      { key: 'roleId', label: 'Role', type: 'relation', endpoint: 'roles', labelKey: 'name', required: true },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  roles: {
    title: 'Role & Hak Akses',
    subtitle: 'Atur role admin dan menu/aksi yang boleh diakses',
    icon: 'Lock',
    endpoint: 'roles',
    columns: [
      { key: 'name', label: 'Nama Role', minWidth: 160 },
      { key: 'description', label: 'Deskripsi', minWidth: 260, empty: '-' },
      { key: 'permissions', label: 'Akses Menu', width: 130, format: (v, row) => (row.isSystem ? 'Semua (penuh)' : `${Object.keys(v ?? {}).length} menu`) },
      { key: '_count.admins', label: 'Admin', width: 90, type: 'number' },
      { key: 'isSystem', label: 'Tipe', width: 110, type: 'bool', trueLabel: 'Sistem', falseLabel: 'Kustom' },
    ],
    fields: [
      { key: 'name', label: 'Nama Role', type: 'text', required: true },
      { key: 'description', label: 'Deskripsi', type: 'text' },
      { key: 'permissions', label: 'Hak Akses', type: 'permissions', full: true, default: () => ({}) },
    ],
  },

  'audit-logs': {
    title: 'Audit Log',
    subtitle: 'Jejak aktivitas admin CMS (read-only)',
    icon: 'Document',
    endpoint: 'audit-logs',
    readOnly: true,
    columns: [
      { key: 'createdAt', label: 'Waktu', width: 170, type: 'datetime', sortable: true },
      { key: 'adminName', label: 'Admin', minWidth: 150 },
      { key: 'action', label: 'Aksi', width: 150, type: 'enum', options: AUDIT_ACTIONS },
      { key: 'resource', label: 'Menu', width: 130, type: 'enum', options: AUDIT_RESOURCES },
      { key: 'recordLabel', label: 'Data', minWidth: 200, empty: '-' },
      { key: 'changes', label: 'Perubahan', minWidth: 240, format: auditSummary },
      { key: 'ip', label: 'IP', width: 140, empty: '-' },
    ],
    filters: [
      { key: 'action', label: 'Aksi', type: 'select', options: AUDIT_ACTIONS },
      { key: 'resource', label: 'Menu', type: 'select', options: AUDIT_RESOURCES },
      { key: 'adminId', label: 'Admin', type: 'relation', endpoint: 'admins', labelKey: 'name' },
    ],
  },
};

// Boleh buka menu / halaman: resource dengan access = salah satu [resource, action] terpenuhi, selain itu permission view
export const canOpen = (auth, key) => {
  const access = resources[key]?.access;
  return access ? access.some(([r, a]) => auth.can(r, a)) : auth.can(key);
};

// Urutan & grup menu sidebar
export const menuGroups = [
  { title: 'Member', items: ['members', 'member-groups', 'member-tags', 'tiers', 'tier-benefits', 'transactions', 'receipts', 'voucher-usages'] },
  { title: 'Katalog', items: ['merchants', 'cities', 'voucher-templates', 'rewards', 'vouchers'] },
  { title: 'Engagement', items: ['promotions', 'challenges', 'challenge-progress', 'notifications'] },
  { title: 'Laporan', items: ['reports', 'exports', 'whatsapp-logs'] },
  { title: 'Integrasi POS', items: ['esb-transactions', 'esb-logs', 'api-docs', 'api-keys'] },
  { title: 'Sistem', items: ['configuration', 'admins', 'roles', 'audit-logs'] },
];
