// Definisi resource CMS: endpoint, kolom tabel, filter & field form (dipakai CrudView generik)

const ICONS = ['restaurant', 'coffee', 'tea', 'ramen', 'rice', 'chicken', 'burger', 'dessert', 'grill', 'coupon', 'cash', 'gift', 'qr'].map((v) => ({ label: v, value: v }));
const BOOL_FILTER = [{ label: 'Aktif', value: 'true' }, { label: 'Nonaktif', value: 'false' }];
const REWARD_CATEGORIES = ['Makanan Gratis', 'Minuman', 'Kupon'].map((v) => ({ label: v, value: v }));
const VOUCHER_CATEGORIES = ['Diskon Makanan', 'Minuman & Kopi', 'Cashback'].map((v) => ({ label: v, value: v }));
const VOUCHER_STATUS = [
  { label: 'Aktif', value: 'ACTIVE', color: 'success' },
  { label: 'Terpakai', value: 'USED', color: 'info' },
  { label: 'Kedaluwarsa', value: 'EXPIRED', color: 'danger' },
];
const TX_TYPES = [
  { label: 'Earn', value: 'EARN', color: 'success' },
  { label: 'Redeem', value: 'REDEEM', color: 'danger' },
  { label: 'Bonus', value: 'BONUS', color: 'warning' },
  { label: 'Penyesuaian', value: 'ADJUSTMENT', color: 'primary' },
];
const NOTIF_TYPES = [
  { label: 'Poin', value: 'POINTS', color: 'warning' },
  { label: 'Voucher', value: 'VOUCHER', color: 'primary' },
  { label: 'Promo', value: 'PROMO', color: 'danger' },
  { label: 'Keamanan', value: 'SECURITY', color: 'danger' },
  { label: 'Sistem', value: 'SYSTEM', color: 'info' },
];
const GENDERS = [{ label: 'Pria', value: 'PRIA' }, { label: 'Wanita', value: 'WANITA' }, { label: 'Lainnya', value: 'LAINNYA' }];
const ROLES = [
  { label: 'Super Admin', value: 'SUPER_ADMIN', color: 'danger' },
  { label: 'Admin', value: 'ADMIN', color: 'primary' },
  { label: 'Staff', value: 'STAFF', color: 'info' },
];

const merchantRel = { type: 'relation', endpoint: 'merchants', labelKey: 'name' };
const memberRel = { type: 'relation', endpoint: 'members', labelKey: 'fullName', subKey: 'memberCode' };

export const resources = {
  members: {
    title: 'Member',
    subtitle: 'Kelola data member aplikasi BitePoints',
    icon: 'User',
    endpoint: 'members',
    detailRoute: 'member-detail',
    columns: [
      { key: 'memberCode', label: 'Kode', width: 140 },
      { key: 'fullName', label: 'Nama', minWidth: 180 },
      { key: 'phone', label: 'No. HP', width: 160 },
      { key: 'email', label: 'Email', minWidth: 180 },
      { key: 'tier.name', label: 'Tier', width: 100, type: 'tag' },
      { key: 'points', label: 'Poin', width: 100, type: 'number', sortable: true },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [
      { key: 'tierId', label: 'Tier', type: 'relation', endpoint: 'tiers', labelKey: 'name' },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'fullName', label: 'Nama Lengkap', type: 'text', required: true },
      { key: 'nickname', label: 'Nama Panggilan', type: 'text' },
      { key: 'phone', label: 'No. WhatsApp', type: 'text', required: true, placeholder: '+62 812-3456-7890' },
      { key: 'email', label: 'Email', type: 'text' },
      { key: 'birthDate', label: 'Tanggal Lahir', type: 'date' },
      { key: 'gender', label: 'Jenis Kelamin', type: 'select', options: GENDERS },
      { key: 'memberCode', label: 'Kode Member', type: 'text', createOnly: true, placeholder: 'Kosongkan untuk generate otomatis' },
      { key: 'pointsExpiry', label: 'Poin Kedaluwarsa', type: 'date' },
      { key: 'foodPreferences', label: 'Preferensi Makanan', type: 'tags', full: true },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  tiers: {
    title: 'Tier Member',
    subtitle: 'Tingkat keanggotaan & benefit',
    icon: 'Medal',
    endpoint: 'tiers',
    columns: [
      { key: 'name', label: 'Nama', width: 140 },
      { key: 'title', label: 'Judul', minWidth: 180 },
      { key: 'minPoints', label: 'Min. Poin', width: 120, type: 'number' },
      { key: 'benefits.length', label: 'Benefit', width: 100 },
      { key: '_count.members', label: 'Member', width: 100, type: 'number' },
    ],
    fields: [
      { key: 'name', label: 'Nama', type: 'text', required: true },
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'minPoints', label: 'Minimal Poin', type: 'number', required: true, min: 0 },
      { key: 'benefits', label: 'Benefit', type: 'benefits', full: true, default: () => [], iconOptions: ICONS },
    ],
  },

  merchants: {
    title: 'Merchant',
    subtitle: 'Restoran rekanan',
    icon: 'Shop',
    endpoint: 'merchants',
    columns: [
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
      { key: 'code', label: 'Kode', type: 'text', required: true },
      { key: 'name', label: 'Nama', type: 'text', required: true },
      { key: 'category', label: 'Kategori', type: 'text', required: true },
      { key: 'area', label: 'Area', type: 'text', required: true },
      { key: 'address', label: 'Alamat', type: 'textarea', required: true, full: true },
      { key: 'openHours', label: 'Jam Buka', type: 'text', placeholder: '10:00 - 22:00' },
      { key: 'rating', label: 'Rating', type: 'number', min: 0, max: 5, step: 0.1, precision: 1, default: 0 },
      { key: 'pointMultiplier', label: 'Multiplier Poin', type: 'number', min: 1, max: 10, default: 1 },
      { key: 'iconKey', label: 'Ikon', type: 'select', options: ICONS, default: 'restaurant' },
      { key: 'latitude', label: 'Latitude', type: 'number', step: 0.000001, precision: 6 },
      { key: 'longitude', label: 'Longitude', type: 'number', step: 0.000001, precision: 6 },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  rewards: {
    title: 'Katalog Reward',
    subtitle: 'Item yang bisa ditukar poin',
    icon: 'Present',
    endpoint: 'rewards',
    columns: [
      { key: 'title', label: 'Judul', minWidth: 200 },
      { key: 'merchant.name', label: 'Merchant', minWidth: 160, empty: 'Semua Tenant' },
      { key: 'category', label: 'Kategori', width: 140 },
      { key: 'cost', label: 'Biaya Poin', width: 110, type: 'number', sortable: true },
      { key: 'stock', label: 'Stok', width: 90, type: 'number', sortable: true },
      { key: 'featured', label: 'Featured', width: 100, type: 'bool', trueLabel: 'Ya', falseLabel: '-' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [
      { key: 'merchantId', label: 'Merchant', ...merchantRel },
      { key: 'category', label: 'Kategori', type: 'select', options: REWARD_CATEGORIES },
      { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER },
    ],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'merchantId', label: 'Merchant', ...merchantRel, placeholder: 'Kosong = semua tenant' },
      { key: 'category', label: 'Kategori', type: 'select', options: REWARD_CATEGORIES, required: true },
      { key: 'badge', label: 'Badge', type: 'text', placeholder: 'Populer, Hemat 50%, ...' },
      { key: 'description', label: 'Deskripsi', type: 'textarea', full: true },
      { key: 'cost', label: 'Biaya Poin', type: 'number', required: true, min: 0 },
      { key: 'originalCost', label: 'Harga Coret (Poin)', type: 'number', min: 0 },
      { key: 'minSpend', label: 'Min. Belanja (Rp)', type: 'number', min: 0, step: 1000 },
      { key: 'validDays', label: 'Masa Berlaku (hari)', type: 'number', min: 1, default: 30 },
      { key: 'stock', label: 'Stok', type: 'number', min: 0, default: 0 },
      { key: 'iconKey', label: 'Ikon', type: 'select', options: ICONS, default: 'gift' },
      { key: 'featured', label: 'Featured', type: 'switch', default: false },
      { key: 'limited', label: 'Promo Terbatas', type: 'switch', default: false },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  vouchers: {
    title: 'Voucher Member',
    subtitle: 'Voucher yang dimiliki member',
    icon: 'Ticket',
    endpoint: 'vouchers',
    columns: [
      { key: 'code', label: 'Kode', width: 160 },
      { key: 'title', label: 'Judul', minWidth: 200 },
      { key: 'member.fullName', label: 'Member', minWidth: 160 },
      { key: 'merchant.name', label: 'Merchant', minWidth: 160, empty: 'Semua Tenant' },
      { key: 'validUntil', label: 'Berlaku s/d', width: 130, type: 'date', sortable: true },
      { key: 'status', label: 'Status', width: 120, type: 'enum', options: VOUCHER_STATUS },
    ],
    filters: [
      { key: 'status', label: 'Status', type: 'select', options: VOUCHER_STATUS },
      { key: 'memberId', label: 'Member', ...memberRel },
      { key: 'merchantId', label: 'Merchant', ...merchantRel },
    ],
    fields: [
      { key: 'memberId', label: 'Member', ...memberRel, required: true },
      { key: 'merchantId', label: 'Merchant', ...merchantRel },
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'code', label: 'Kode Voucher', type: 'text', createOnly: true, placeholder: 'Kosongkan untuk generate otomatis' },
      { key: 'tag', label: 'Tag', type: 'text' },
      { key: 'category', label: 'Kategori', type: 'select', options: VOUCHER_CATEGORIES, required: true },
      { key: 'terms', label: 'Syarat', type: 'textarea', full: true },
      { key: 'cost', label: 'Nilai Poin', type: 'number', min: 0, default: 0 },
      { key: 'validUntil', label: 'Berlaku s/d', type: 'date', required: true },
      { key: 'status', label: 'Status', type: 'select', options: VOUCHER_STATUS, default: 'ACTIVE' },
    ],
  },

  promos: {
    title: 'Promo',
    subtitle: 'Promo unggulan di halaman Home',
    icon: 'Discount',
    endpoint: 'promos',
    columns: [
      { key: 'title', label: 'Judul', minWidth: 220 },
      { key: 'badge', label: 'Badge', width: 140, type: 'tag' },
      { key: 'merchant.name', label: 'Merchant', minWidth: 160 },
      { key: 'cost', label: 'Poin', width: 90, type: 'number' },
      { key: 'validUntil', label: 'Berlaku s/d', width: 130, type: 'date', sortable: true },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [{ key: 'merchantId', label: 'Merchant', ...merchantRel }, { key: 'isActive', label: 'Status', type: 'select', options: BOOL_FILTER }],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'merchantId', label: 'Merchant', ...merchantRel, required: true },
      { key: 'badge', label: 'Badge', type: 'text', required: true, placeholder: 'Diskon 40%' },
      { key: 'note', label: 'Catatan', type: 'text', placeholder: 'Min. order 50rb' },
      { key: 'cost', label: 'Biaya Poin', type: 'number', min: 0, default: 0 },
      { key: 'validUntil', label: 'Berlaku s/d', type: 'date', required: true },
      { key: 'iconKey', label: 'Ikon', type: 'select', options: ICONS, default: 'restaurant' },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },

  'stamp-programs': {
    title: 'Program Stamp',
    subtitle: 'Kartu stamp loyalti per merchant',
    icon: 'Stamp',
    endpoint: 'stamp-programs',
    columns: [
      { key: 'title', label: 'Judul', minWidth: 200 },
      { key: 'merchant.name', label: 'Merchant', minWidth: 160 },
      { key: 'reward', label: 'Hadiah', minWidth: 200 },
      { key: 'totalStamps', label: 'Total Cap', width: 100 },
      { key: '_count.memberStamps', label: 'Peserta', width: 100, type: 'number' },
      { key: 'validUntil', label: 'Berlaku s/d', width: 130, type: 'date' },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
    ],
    filters: [{ key: 'merchantId', label: 'Merchant', ...merchantRel }],
    fields: [
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'merchantId', label: 'Merchant', ...merchantRel, required: true },
      { key: 'reward', label: 'Hadiah', type: 'text', required: true, full: true },
      { key: 'totalStamps', label: 'Total Cap', type: 'number', min: 2, max: 20, required: true, default: 10 },
      { key: 'validUntil', label: 'Berlaku s/d', type: 'date', required: true },
      { key: 'iconKey', label: 'Ikon', type: 'select', options: ICONS, default: 'coffee' },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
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
      { key: 'merchant.name', label: 'Merchant', minWidth: 160 },
      { key: 'total', label: 'Total', width: 130, type: 'currency', sortable: true },
      { key: 'pointsEarned', label: 'Poin', width: 90, type: 'number' },
      { key: 'paymentMethod', label: 'Pembayaran', minWidth: 160 },
    ],
    filters: [{ key: 'merchantId', label: 'Merchant', ...merchantRel }, { key: 'memberId', label: 'Member', ...memberRel }],
  },

  admins: {
    title: 'Admin CMS',
    subtitle: 'Pengguna dashboard (khusus Super Admin)',
    icon: 'UserFilled',
    endpoint: 'admins',
    roles: ['SUPER_ADMIN'],
    columns: [
      { key: 'name', label: 'Nama', minWidth: 180 },
      { key: 'email', label: 'Email', minWidth: 200 },
      { key: 'role', label: 'Role', width: 140, type: 'enum', options: ROLES },
      { key: 'isActive', label: 'Status', width: 100, type: 'bool' },
      { key: 'lastLoginAt', label: 'Login Terakhir', width: 170, type: 'datetime' },
    ],
    filters: [{ key: 'role', label: 'Role', type: 'select', options: ROLES }],
    fields: [
      { key: 'name', label: 'Nama', type: 'text', required: true },
      { key: 'email', label: 'Email', type: 'text', required: true },
      { key: 'password', label: 'Password', type: 'password', requiredOnCreate: true, placeholder: 'Min. 8 karakter (kosongkan jika tidak diubah)' },
      { key: 'role', label: 'Role', type: 'select', options: ROLES, default: 'ADMIN', required: true },
      { key: 'isActive', label: 'Aktif', type: 'switch', default: true },
    ],
  },
};

// Urutan & grup menu sidebar
export const menuGroups = [
  { title: 'Member', items: ['members', 'tiers', 'transactions', 'receipts'] },
  { title: 'Katalog', items: ['merchants', 'rewards', 'vouchers', 'promos', 'stamp-programs'] },
  { title: 'Engagement', items: ['notifications'] },
  { title: 'Sistem', items: ['admins'] },
];
