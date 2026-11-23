// Definisi resource CMS: endpoint, kolom tabel, filter & field form (dipakai CrudView generik)
import { date as fmtDate, num, rupiah } from '@/utils/format';

const ICONS = ['bun', 'tart', 'drink', 'restaurant', 'coffee', 'tea', 'ramen', 'rice', 'chicken', 'burger', 'dessert', 'grill', 'coupon', 'cash', 'gift', 'qr'].map((v) => ({ label: v, value: v }));
const BOOL_FILTER = [{ label: 'Aktif', value: 'true' }, { label: 'Nonaktif', value: 'false' }];

// ---- Challenge ----
const CHALLENGE_TYPES = [
  { label: 'Total belanja (Rp)', value: 'SPEND', color: 'primary' },
  { label: 'Jumlah transaksi', value: 'TRANSACTIONS', color: 'success' },
  { label: 'Jumlah outlet berbeda', value: 'OUTLETS', color: 'warning' },
];
const challengeTarget = (type, v) => (type === 'SPEND' ? rupiah(v) : `${num(v)} ${type === 'OUTLETS' ? 'outlet' : 'transaksi'}`);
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
  { label: 'Redeem', value: 'REDEEM', color: 'danger' },
  { label: 'Bonus', value: 'BONUS', color: 'warning' },
  { label: 'Penyesuaian', value: 'ADJUSTMENT', color: 'primary' },
  { label: 'Kedaluwarsa', value: 'EXPIRED', color: 'info' },
  { label: 'Refund', value: 'REFUND', color: 'warning' },
];
const NOTIF_TYPES = [
  { label: 'Poin', value: 'POINTS', color: 'warning' },
  { label: 'Voucher', value: 'VOUCHER', color: 'primary' },
  { label: 'Promo', value: 'PROMO', color: 'danger' },
  { label: 'Keamanan', value: 'SECURITY', color: 'danger' },
  { label: 'Sistem', value: 'SYSTEM', color: 'info' },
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

const ESB_TRX_STATUS = [{ label: 'Finished', value: 8, color: 'success' }, { label: 'Void', value: 24, color: 'danger' }];
const isType = (...types) => (m) => types.includes(m.voucherType);
const templateRel = { type: 'relation', endpoint: 'voucher-templates', labelKey: 'title' };

// Ringkasan nilai voucher sesuai tipe ESB
function voucherValue(_v, row) {
  const rp = (n) => `Rp ${Number(n ?? 0).toLocaleString('id-ID')}`;
  if (row.voucherType === 'ITEM') return `Gratis ${row.itemName ?? '-'}`;
  if (row.voucherType === 'DISCOUNT') return `Diskon ${Number(row.discountPercent ?? 0)}%`;
  return row.amount != null ? rp(row.amount) : '-';
}
const GENDERS = [{ label: 'Pria', value: 'PRIA' }, { label: 'Wanita', value: 'WANITA' }, { label: 'Lainnya', value: 'LAINNYA' }];
const AUDIT_ACTIONS = [
  { label: 'Tambah', value: 'CREATE', color: 'success' },
  { label: 'Ubah', value: 'UPDATE', color: 'primary' },
  { label: 'Hapus', value: 'DELETE', color: 'danger' },
  { label: 'Login', value: 'LOGIN', color: 'info' },
  { label: 'Login Gagal', value: 'LOGIN_FAILED', color: 'danger' },
  { label: 'Ganti Password', value: 'CHANGE_PASSWORD', color: 'warning' },
  { label: 'Sesuaikan Poin', value: 'ADJUST_POINTS', color: 'warning' },
  { label: 'Tandai Terpakai', value: 'MARK_USED', color: 'success' },
  { label: 'Regenerate Key', value: 'REGENERATE_KEY', color: 'warning' },
  { label: 'Lihat Key', value: 'REVEAL_KEY', color: 'danger' },
  { label: 'Hitung Ulang', value: 'RECALCULATE', color: 'warning' },
];
const AUDIT_RESOURCES = [
  ['auth', 'Autentikasi'], ['members', 'Member'], ['tiers', 'Tier'], ['merchants', 'Outlet'], ['rewards', 'Reward'], ['vouchers', 'Voucher'],
  ['challenges', 'Challenge'], ['promotions', 'Promosi'], ['notifications', 'Notifikasi'], ['api-keys', 'API Key'], ['admins', 'Admin'], ['roles', 'Role'],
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
const memberRel = { type: 'relation', endpoint: 'members', labelKey: 'fullName', subKey: 'memberCode' };

export const resources = {
  members: {
    title: 'Member',
    subtitle: 'Kelola data member aplikasi Pancious',
    icon: 'User',
    endpoint: 'members',
    detailRoute: 'member-detail',
    columns: [
      { key: 'memberCode', label: 'Kode', width: 140, sortable: true },
      { key: 'fullName', label: 'Nama', minWidth: 180, sortable: true },
      { key: 'phone', label: 'No. Telepon', width: 160 },
      { key: 'email', label: 'Email', minWidth: 180 },
      { key: 'tier.name', label: 'Tier', width: 100, type: 'tag', sortable: true, sortKey: 'tier' },
      { key: 'points', label: 'Poin', width: 100, type: 'number', sortable: true },
      { key: 'spend365', label: 'Belanja 365 Hari', width: 150, type: 'currency', sortable: true },
      { key: 'lastLoginAt', label: 'Login Terakhir', width: 170, type: 'datetime', sortable: true, empty: 'Belum pernah' },
      { key: 'passwordChangedAt', label: 'Update Password Terakhir', width: 200, type: 'datetime', empty: 'Belum diset' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool', sortable: true },
    ],
    filters: [
      { key: 'tierId', label: 'Tier', type: 'relation', endpoint: 'tiers', labelKey: 'name' },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'fullName', label: 'Nama Lengkap', type: 'text', required: true },
      { key: 'nickname', label: 'Nama Panggilan', type: 'text' },
      { key: 'phone', label: 'No. Telepon', type: 'phone', required: true },
      { key: 'email', label: 'Email', type: 'text', placeholder: 'nama@email.com' },
      { key: 'birthDate', label: 'Tanggal Lahir', type: 'birthdate' },
      { key: 'gender', label: 'Jenis Kelamin', type: 'select', options: GENDERS },
      { key: 'foodPreferences', label: 'Preferensi Makanan', type: 'tags', full: true, tooltip: 'Contoh: Pedas, Vegetarian. Ketik satu preferensi lalu tekan Enter untuk menambahkannya.' },
      { key: 'password', label: 'Password Aplikasi', type: 'password', placeholder: 'Opsional, min. 8 karakter', tooltip: 'Opsional, minimal 8 karakter. Saat edit, kosongkan jika password tidak ingin diubah.' },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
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
      { key: '_count.benefits', label: 'Benefit', width: 100, type: 'number' },
      { key: '_count.members', label: 'Member', width: 100, type: 'number' },
    ],
    fields: [
      { key: 'name', label: 'Nama', type: 'text', required: true, placeholder: 'Blue / Silver / Gold' },
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'minSpend', label: 'Minimal Belanja 365 Hari', type: 'currency', required: true, default: 0 },
    ],
  },

  'tier-benefits': {
    title: 'Benefit Tier',
    subtitle: 'Benefit yang didapat member di tiap tier',
    icon: 'Present',
    endpoint: 'tier-benefits',
    columns: [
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
      { key: 'title', label: 'Judul Benefit', type: 'text', required: true, placeholder: 'Complimentary Mineral Water' },
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true },
      { key: 'iconKey', label: 'Ikon', type: 'select', options: ICONS, default: 'gift' },
      { key: 'sortOrder', label: 'Urutan Tampil', type: 'number', min: 0, default: 0 },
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
      { key: 'category', label: 'Kategori', minWidth: 180 },
      { key: 'area', label: 'Area', width: 140 },
      { key: 'rating', label: 'Rating', width: 90, sortable: true },
      { key: 'pointMultiplier', label: 'Multiplier', width: 100, format: (v) => `${v}x` },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [{ key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER }],
    fields: [
      { key: 'code', label: 'Kode', type: 'text', required: true, placeholder: 'Sama dengan kode outlet di POS ESB' },
      { key: 'name', label: 'Nama', type: 'text', required: true },
      { key: 'area', label: 'Area', type: 'text', required: true },
      { key: 'category', label: 'Kategori', type: 'text', required: true },
      { key: 'imageUrl', label: 'Foto Outlet', type: 'image', folder: 'merchants', required: true, hint: 'PNG / JPG / WEBP, maks. 2 MB, rasio 16:9', tooltip: 'Tampil di halaman Locations' },
      { key: 'address', label: 'Alamat', type: 'textarea', required: true, full: true },
      { key: 'openHours', label: 'Jam Buka', type: 'text', placeholder: '10:00 - 22:00' },
      { key: 'phone', label: 'Telepon', type: 'text', placeholder: '021-1234567' },
      { key: 'latitude', label: 'Latitude', type: 'number', min: -90, max: 90, step: 0.000001, precision: 6, placeholder: 'Mis. -6.200000' },
      { key: 'longitude', label: 'Longitude', type: 'number', min: -180, max: 180, step: 0.000001, precision: 6, placeholder: 'Mis. 106.816666' },
      { key: 'rating', label: 'Rating', type: 'number', min: 0, max: 5, step: 0.1, precision: 1, placeholder: '0.0', emptyValue: 0 },
      { key: 'pointMultiplier', label: 'Multiplier Poin', type: 'number', min: 1, max: 10, placeholder: '1', emptyValue: 1 },
      { key: 'iconKey', label: 'Ikon', type: 'select', options: ICONS, default: 'restaurant' },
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
      { key: 'voucherTemplate.merchant.name', label: 'Outlet', minWidth: 150, empty: 'Semua Outlet' },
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
      { key: 'iconKey', label: 'Ikon', type: 'select', options: ICONS, default: 'gift' },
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
    columns: [
      { key: 'imageUrl', label: 'Gambar', width: 96, type: 'image' },
      { key: 'title', label: 'Judul', minWidth: 220 },
      { key: 'voucherType', label: 'Tipe ESB', width: 170, type: 'enum', options: ESB_VOUCHER_TYPES },
      { key: 'amount', label: 'Nilai', minWidth: 160, format: voucherValue },
      { key: 'minSpend', label: 'Min. Belanja', width: 130, type: 'currency' },
      { key: 'merchant.name', label: 'Outlet', minWidth: 150, empty: 'Semua Outlet' },
      { key: 'validDays', label: 'Masa Berlaku', width: 120, format: (v) => `${v} hari` },
      { key: '_count.rewards', label: 'Reward', width: 90, type: 'number' },
      { key: '_count.vouchers', label: 'Terbit', width: 90, type: 'number' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [
      { key: 'voucherType', label: 'Tipe ESB', type: 'select', options: ESB_VOUCHER_TYPES },
      { key: 'merchantId', label: 'Outlet', ...merchantRel },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true, full: true },
      { key: 'voucherType', label: 'Tipe Voucher ESB', type: 'select', options: ESB_VOUCHER_TYPES, required: true },
      { key: 'category', label: 'Kategori', type: 'select', options: VOUCHER_CATEGORIES, required: true },
      { key: 'imageUrl', label: 'Gambar Voucher', type: 'image', folder: 'vouchers', required: true, hint: 'PNG / JPG / WEBP, maks. 2 MB, rasio 16:9' },
      { key: 'itemName', label: 'Nama Item', type: 'text', showIf: isType('ITEM') },
      { key: 'itemCode', label: 'Item Code (menuCode ESB)', type: 'text', showIf: isType('ITEM') },
      { key: 'discountPercent', label: 'Diskon (%)', type: 'number', min: 0, max: 100, precision: 2, showIf: isType('DISCOUNT') },
      { key: 'amount', label: 'Nominal', type: 'currency', showIf: isType('PAYMENT', 'OPEN_BILL_DISCOUNT_RP') },
      { key: 'promotionCode', label: 'Promotion Code ESB', type: 'text', showIf: isType('ITEM', 'DISCOUNT', 'OPEN_BILL_DISCOUNT_RP') },
      { key: 'minSpend', label: 'Min. Belanja', type: 'currency', default: 0 },
      { key: 'merchantId', label: 'Outlet', ...merchantRel, placeholder: 'Kosong = berlaku di semua outlet' },
      { key: 'validDays', label: 'Masa Berlaku (hari sejak terbit)', type: 'number', min: 1, default: 30, required: true },
      { key: 'validUntil', label: 'Batas Akhir (opsional)', type: 'date', placeholder: 'Voucher tidak berlaku melewati tanggal ini' },
      { key: 'tag', label: 'Tag', type: 'tag-list', placeholder: 'Ketik tag lalu tekan Enter' },
      { key: 'iconKey', label: 'Ikon', type: 'select', options: ICONS, default: 'coupon' },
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
    columns: [
      { key: 'code', label: 'Kode', width: 140 },
      { key: 'member.fullName', label: 'Member', minWidth: 160 },
      { key: 'member.memberCode', label: 'Kode Member', width: 130 },
      { key: 'title', label: 'Voucher', minWidth: 200 },
      { key: 'voucherType', label: 'Tipe ESB', width: 170, type: 'enum', options: ESB_VOUCHER_TYPES },
      { key: 'reward.title', label: 'Dari Reward', minWidth: 150, empty: 'Diterbitkan admin' },
      { key: 'merchant.name', label: 'Outlet', minWidth: 140, empty: 'Semua Outlet' },
      { key: 'validUntil', label: 'Berlaku s/d', width: 130, type: 'date', sortable: true },
      { key: 'status', label: 'Status', width: 120, type: 'enum', options: VOUCHER_STATUS },
      { key: 'usedAt', label: 'Dipakai Pada', width: 170, type: 'datetime', empty: '-' },
      { key: 'usedMerchant.name', label: 'Dipakai di', minWidth: 140, empty: '-' },
    ],
    filters: [
      { key: 'memberId', label: 'Member', ...memberRel },
      { key: 'status', label: 'Status', type: 'select', options: VOUCHER_STATUS },
      { key: 'templateId', label: 'Master Voucher', ...templateRel },
      { key: 'voucherType', label: 'Tipe ESB', type: 'select', options: ESB_VOUCHER_TYPES },
    ],
    fields: [
      { key: 'memberId', label: 'Member', ...memberRel, required: true, createOnly: true },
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
      { key: 'type', label: 'Jenis Target', width: 170, type: 'enum', options: CHALLENGE_TYPES },
      { key: 'target', label: 'Target', width: 150, format: (v, row) => challengeTarget(row.type, v) },
      { key: 'endAt', label: 'Periode', width: 220, format: (_v, row) => challengePeriod(row) },
      { key: 'rewardPoints', label: 'Hadiah', minWidth: 200, format: (_v, row) => challengeReward(row) },
      { key: 'merchant.name', label: 'Outlet', width: 140, empty: 'Semua Outlet' },
      { key: 'participants', label: 'Peserta', width: 90, type: 'number' },
      { key: 'completed', label: 'Selesai', width: 90, type: 'number' },
      { key: 'isActive', label: 'Status', width: 120, type: 'badge', badge: (_v, row) => challengeStatus(row) },
    ],
    filters: [
      { key: 'type', label: 'Jenis Target', type: 'select', options: CHALLENGE_TYPES },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true, full: true, placeholder: 'Pancious Explorer: Spend Rp5M' },
      { key: 'type', label: 'Jenis Target', type: 'select', options: CHALLENGE_TYPES, required: true, default: 'SPEND' },
      {
        key: 'target',
        label: (m) => (m.type === 'SPEND' ? 'Target belanja sebelum pajak' : m.type === 'OUTLETS' ? 'Target jumlah outlet berbeda' : 'Target jumlah transaksi'),
        type: 'number',
        // Target SPEND berupa nominal Rupiah
        currencyIf: (m) => m.type === 'SPEND',
        min: 1,
        step: 1,
        required: true,
      },
      { key: 'startAt', label: 'Mulai', type: 'date', required: true },
      { key: 'endAt', label: 'Berakhir (selesaikan sebelum)', type: 'date', required: true },
      { key: 'voucherTemplateId', label: 'Hadiah Voucher', type: 'relation', endpoint: 'voucher-templates', labelKey: 'title', placeholder: 'Pilih master voucher (opsional)' },
      { key: 'rewardPoints', label: 'Hadiah Poin', type: 'number', min: 0, step: 10, default: 0 },
      { key: 'merchantId', label: 'Outlet', ...merchantRel, placeholder: 'Kosong = transaksi di semua outlet dihitung' },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
      // Tiga tab detail challenge di aplikasi mobile
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true, rows: 5, placeholder: 'Every brunch, dinner, and after-work drink adds up...' },
      { key: 'rules', label: 'Aturan', type: 'textarea', full: true, rows: 5, placeholder: 'Cara menyelesaikan challenge, mis. scan QR member setiap transaksi; akumulasi belanja sebelum pajak...' },
      { key: 'terms', label: 'Syarat & Ketentuan', type: 'textarea', full: true, rows: 5 },
    ],
  },

  'challenge-progress': {
    title: 'Progres Challenge',
    subtitle: 'Progres tiap member, dihitung otomatis dari transaksi (E-Receipt) dalam periode challenge',
    icon: 'DataLine',
    endpoint: 'challenge-progress',
    readOnly: true,
    columns: [
      { key: 'member.fullName', label: 'Member', minWidth: 160 },
      { key: 'member.memberCode', label: 'Kode', width: 130 },
      { key: 'challenge.title', label: 'Challenge', minWidth: 220 },
      {
        key: 'progress',
        label: 'Progres',
        minWidth: 260,
        type: 'progress',
        sortable: true,
        progress: (row) => ({
          percent: row.challenge?.target ? Math.min(100, Math.floor((row.progress / row.challenge.target) * 100)) : 0,
          text: `${challengeTarget(row.challenge?.type, row.progress)} / ${challengeTarget(row.challenge?.type, row.challenge?.target)}`,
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
      { key: 'memberId', label: 'Member', ...memberRel },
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
      { key: 'backgroundColor', label: 'Warna', width: 110, type: 'color', empty: 'Default' },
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
      { key: 'backgroundColor', label: 'Warna Latar Kartu', type: 'color', hint: 'Warna kartu promosi di aplikasi; kosong = warna default' },
      { key: 'startAt', label: 'Mulai Tayang', type: 'date', placeholder: 'Kosong = langsung tayang' },
      { key: 'endAt', label: 'Berakhir', type: 'date', placeholder: 'Kosong = tanpa batas' },
      { key: 'sortOrder', label: 'Urutan (kecil tampil di atas)', type: 'number', default: 0, step: 1 },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true, rows: 6 },
    ],
  },

  notifications: {
    title: 'Notifikasi',
    subtitle: 'Kirim notifikasi ke member atau broadcast',
    icon: 'Bell',
    endpoint: 'notifications',
    columns: [
      { key: 'title', label: 'Judul', minWidth: 200 },
      { key: 'body', label: 'Isi', minWidth: 260 },
      { key: 'type', label: 'Tipe', width: 110, type: 'enum', options: NOTIF_TYPES },
      { key: 'member.fullName', label: 'Penerima', width: 170, empty: 'Broadcast' },
      { key: 'isRead', label: 'Dibaca', width: 90, type: 'bool', trueLabel: 'Ya', falseLabel: 'Belum' },
      { key: 'createdAt', label: 'Dikirim', width: 170, type: 'datetime', sortable: true },
    ],
    filters: [{ key: 'type', label: 'Tipe', type: 'select', options: NOTIF_TYPES }, { key: 'memberId', label: 'Member', ...memberRel }],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true, full: true },
      { key: 'body', label: 'Isi Pesan', type: 'textarea', required: true, full: true },
      { key: 'type', label: 'Tipe', type: 'select', options: NOTIF_TYPES, default: 'SYSTEM' },
      { key: 'memberId', label: 'Penerima', ...memberRel, placeholder: 'Kosong = broadcast ke semua member' },
    ],
  },

  transactions: {
    title: 'Riwayat Poin',
    subtitle: 'Mutasi poin seluruh member (read-only)',
    icon: 'Coin',
    endpoint: 'transactions',
    readOnly: true,
    columns: [
      { key: 'createdAt', label: 'Waktu', width: 170, type: 'datetime', sortable: true },
      { key: 'member.fullName', label: 'Member', minWidth: 160 },
      { key: 'type', label: 'Tipe', width: 130, type: 'enum', options: TX_TYPES },
      { key: 'title', label: 'Keterangan', minWidth: 240 },
      { key: 'info', label: 'Info', minWidth: 160 },
      { key: 'points', label: 'Poin', width: 100, type: 'points', sortable: true },
    ],
    filters: [{ key: 'type', label: 'Tipe', type: 'select', options: TX_TYPES }, { key: 'memberId', label: 'Member', ...memberRel }],
  },

  receipts: {
    title: 'E-Receipt',
    subtitle: 'Struk transaksi kasir dari POS (read-only)',
    icon: 'Tickets',
    endpoint: 'receipts',
    readOnly: true,
    columns: [
      { key: 'invoice', label: 'Invoice', width: 190 },
      { key: 'transactedAt', label: 'Waktu', width: 170, type: 'datetime', sortable: true },
      { key: 'member.fullName', label: 'Member', minWidth: 160 },
      { key: 'merchant.name', label: 'Outlet', minWidth: 160 },
      { key: 'total', label: 'Total', width: 130, type: 'currency', sortable: true },
      { key: 'pointsEarned', label: 'Poin', width: 90, type: 'number' },
      { key: 'paymentMethod', label: 'Pembayaran', minWidth: 160 },
    ],
    filters: [{ key: 'merchantId', label: 'Outlet', ...merchantRel }, { key: 'memberId', label: 'Member', ...memberRel }],
  },

  'esb-transactions': {
    title: 'Transaksi ESB',
    subtitle: 'Log transaksi masuk dari ESB POS (Post Transaction) & hasil proses poin',
    icon: 'Connection',
    endpoint: 'esb-transactions',
    readOnly: true,
    columns: [
      { key: 'createdAt', label: 'Diterima', width: 170, type: 'datetime', sortable: true },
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
      { key: 'processStatus', label: 'Hasil', type: 'select', options: ESB_STATUS },
      { key: 'statusId', label: 'Status POS', type: 'select', options: ESB_TRX_STATUS },
      { key: 'merchantId', label: 'Outlet', ...merchantRel },
    ],
  },

  'esb-logs': {
    title: 'Log API ESB',
    subtitle: 'Request & response mentah setiap panggilan API ESB (klik ikon mata untuk raw JSON)',
    icon: 'Tickets',
    endpoint: 'esb-logs',
    readOnly: true,
    drawerSize: '760px',
    // Ditampilkan sebagai raw JSON di drawer detail
    jsonFields: [
      { key: 'requestBody', label: 'Request Body' },
      { key: 'responseBody', label: 'Response Body' },
      { key: 'query', label: 'Query Params' },
      { key: 'requestHeaders', label: 'Request Headers' },
    ],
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

  'api-docs': {
    title: 'Dokumentasi API',
    subtitle: 'Swagger API ESB & CMS',
    icon: 'Reading',
    view: () => import('@/views/ApiDocsView.vue'),
  },

  'api-keys': {
    title: 'API Key',
    subtitle: 'Key untuk sistem eksternal (ESB POS), dikirim di header mid-client-key',
    icon: 'Key',
    endpoint: 'api-keys',
    columns: [
      { key: 'name', label: 'Nama', minWidth: 200 },
      { key: 'keyPrefix', label: 'Key', width: 160, format: (v) => v + '••••••••' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
      { key: 'lastUsedAt', label: 'Terakhir Dipakai', width: 170, type: 'datetime', sortable: true },
      { key: 'regeneratedAt', label: 'Regenerate Terakhir', width: 170, type: 'datetime' },
      { key: 'createdAt', label: 'Dibuat', width: 170, type: 'datetime', sortable: true },
    ],
    filters: [{ key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER }],
    fields: [
      { key: 'name', label: 'Nama', type: 'text', required: true, full: true, placeholder: 'mis. ESB POS Production' },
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

// Urutan & grup menu sidebar
export const menuGroups = [
  { title: 'Member', items: ['members', 'tiers', 'tier-benefits', 'transactions', 'receipts'] },
  { title: 'Katalog', items: ['merchants', 'voucher-templates', 'rewards', 'vouchers'] },
  { title: 'Engagement', items: ['promotions', 'challenges', 'challenge-progress', 'notifications'] },
  { title: 'Integrasi ESB', items: ['esb-transactions', 'esb-logs', 'api-docs', 'api-keys'] },
  { title: 'Sistem', items: ['admins', 'roles', 'audit-logs'] },
];
