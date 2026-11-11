# Pancious FE (CMS)

Dashboard admin Pancious — **Vue 3 + Vite + Element Plus + Pinia**.

## Setup

```bash
npm install
npm run dev      # http://localhost:5173 (proxy /api → http://localhost:4000)
npm run build    # output ke dist/
```

Backend (`pancious-be`) harus jalan dulu. Login pakai akun seed, mis. `superadmin@pancious.id` / `admin12345`.

Untuk deploy dengan API di domain lain, set `VITE_API_URL` di `.env` (lihat `.env.example`).

## Struktur

```
src/
├── api/          axios instance (token & error global) + endpoint
├── config/       resources.js — definisi kolom, filter & field form tiap resource
├── composables/  useCrud — state list, pagination, simpan, hapus
├── components/   ResourceForm (form dinamis), RelationSelect, CellValue, DetailDrawer, AdjustPointsDialog
├── layouts/      AdminLayout (sidebar + header)
├── router/       route + guard login & role
├── stores/       auth (Pinia)
└── views/        Login, Dashboard, CrudView (generik), MemberDetail, Profile
```

## Menambah resource baru

1. Tambah endpoint CRUD di backend.
2. Tambah entri di `src/config/resources.js` (columns, filters, fields) dan masukkan key-nya ke `menuGroups`.

Route, menu sidebar, tabel, filter, form tambah/edit, dan hapus otomatis tersedia.

## Hak akses

- **SUPER_ADMIN**: semua menu + kelola Admin CMS.
- **ADMIN**: CRUD semua resource.
- **STAFF**: hanya lihat (tombol tambah/edit/hapus disembunyikan; backend juga menolak).
