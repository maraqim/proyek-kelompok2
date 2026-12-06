# Sistem Perpustakaan — Backend

REST API untuk Sistem Perpustakaan (Node.js + Express + SQLite).
Dibuat agar cocok dengan frontend bertema "Biru Modern" (`style.css`).

## Menjalankan
```bash
npm install
npm run seed   # opsional, isi data contoh
npm start      # http://localhost:3000
```
Taruh file frontend (`index.html`, `style.css`, `app.js`, dst.) di folder `public/`. Server otomatis menyajikannya.

## Format respons
```json
{ "sukses": true,  "pesan": "…", "data": { } }
{ "sukses": false, "pesan": "…", "errors": ["pesan 1", "pesan 2"] }
```
`errors` bisa langsung dirender ke `<div class="alert alert-gagal"><ul>…</ul></div>`.

## Endpoint
| Method | URL | Keterangan |
|---|---|---|
| GET | `/api/ringkasan` | Angka dashboard (`total_buku`, `total_eksemplar`, `total_anggota`, `sedang_dipinjam`, `terlambat`) |
| GET | `/api/buku?q=` | Daftar buku + field `tersedia` |
| GET/POST | `/api/buku`, `/api/buku/:id` | Detail / tambah |
| PUT/DELETE | `/api/buku/:id` | Ubah / hapus |
| GET | `/api/anggota?q=` | Daftar anggota |
| GET/POST | `/api/anggota`, `/api/anggota/:id` | Detail / tambah |
| PUT/DELETE | `/api/anggota/:id` | Ubah / hapus |
| GET | `/api/peminjaman?status=&anggota_id=` | Daftar peminjaman |
| POST | `/api/peminjaman` | Body: `{ "anggota_id": 1, "buku_ids": [1,2], "lama_hari": 7 }` |
| PATCH | `/api/peminjaman/:id/kembali` | Kembalikan buku (hitung denda) |
| DELETE | `/api/peminjaman/:id` | Hapus catatan |

### Status peminjaman → class badge
| `status` | Badge |
|---|---|
| `dipinjam` | `badge-kuning` |
| `dikembalikan` | `badge-hijau` |
| `terlambat` | `badge-merah` |

Aturan: maks. 3 buku per peminjaman, durasi 1–30 hari (default 7), denda Rp1.000/hari,
anggota dengan peminjaman terlambat tidak bisa meminjam lagi. Ubah konstanta di `routes.js` bila perlu.
