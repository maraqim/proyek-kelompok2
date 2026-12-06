# Sistem Peminjaman Buku Perpustakaan

**Kelompok 2** | Proyek Akhir Sistem Operasi, D3 Sistem Informasi

## Ringkasan

Aplikasi web petugas perpustakaan untuk mengelola data anggota, koleksi buku, transaksi peminjaman, dan pengembalian. Frontend menggunakan HTML/CSS/JavaScript, backend menggunakan Node.js + Express, dan penyimpanan menggunakan MariaDB.

## Fitur

- CRUD anggota dan buku, termasuk validasi data dan pencarian buku.
- Peminjaman satu atau beberapa buku dalam satu transaksi.
- Penguncian transaksi database saat peminjaman agar buku tidak dapat dipinjam ganda.
- Pengembalian dengan pilihan kondisi baik, rusak, atau hilang.
- Riwayat peminjaman dan indikator keterlambatan.
- Dashboard ringkasan data.

## Arsitektur

Browser `localhost:8080` → Node.js + Express (`web`) → MariaDB (`db`) melalui jaringan Docker internal `appnet`. Data MariaDB disimpan pada named volume `dbdata`.

## Persyaratan

- Docker Desktop atau Docker Engine + Docker Compose.

## Menjalankan aplikasi

1. Ekstrak repository.
2. Salin `.env.example` menjadi `.env`.
3. Ganti password pada `.env` untuk penggunaan selain pengujian lokal.
4. Jalankan:

```bash
docker compose up --build -d
```

5. Buka `http://localhost:8080`.
6. Cek koneksi backend dan database melalui `http://localhost:8080/api/health`.

Skema dan data contoh dimuat otomatis saat MariaDB membuat volume baru pertama kali.

## Pengembangan tanpa Docker

Jalankan MariaDB terlebih dahulu, buat database dan impor `database/01-init.sql`, lalu:

```bash
cd app
npm install
```

Atur `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, kemudian jalankan `npm start`. Buka `http://localhost:3000`.

## API utama

| Method | Endpoint | Kegunaan |
|---|---|---|
| GET | `/api/ringkasan` | Ringkasan dashboard |
| GET/POST | `/api/anggota` | Daftar dan tambah anggota |
| GET/PUT/DELETE | `/api/anggota/:id` | Detail, ubah, dan hapus anggota |
| GET/POST | `/api/buku` | Daftar/pencarian dan tambah buku |
| GET/PUT/DELETE | `/api/buku/:id` | Detail, ubah, dan hapus buku |
| GET/POST | `/api/peminjaman` | Riwayat dan transaksi peminjaman |
| GET | `/api/peminjaman/:id` | Detail transaksi |
| PUT | `/api/peminjaman/:id/kembali` | Proses pengembalian |
| GET | `/api/health` | Pemeriksaan server dan database |

## Perintah Docker

```bash
docker compose ps
docker compose logs -f web
docker compose logs -f db
docker compose down
```

`docker compose down` tidak menghapus data volume. Hindari `docker compose down -v` kecuali memang ingin menghapus seluruh data database.

## Tampilan (Frontend)

Tampilan memakai tema **Biru Modern** dengan CSS di `app/public/css/style.css`
(variabel warna di `:root`). Halaman: Beranda, Anggota, Buku, Peminjaman,
Pengembalian, dan Status. Tampilan sudah responsif untuk layar ponsel, dan
nama class/id dipertahankan agar tetap kompatibel dengan HTML dan `app.js`.

## Catatan

- Belum tersedia fitur login/otorisasi petugas.
- Data awal pada `database/01-init.sql` hanya untuk demonstrasi.
- File `.env` tidak boleh diunggah ke repository publik.
- SQL inisialisasi hanya dijalankan otomatis ketika volume database masih kosong. Jika skema berubah pada volume lama, lakukan migrasi SQL manual; jangan menghapus volume jika data perlu dipertahankan.

## Anggota dan kontribusi

| Nama | NIM | Peran |
|---|---|---|
| Hafiz Abimanyu | 2510501082 | Pengembang Tampilan |
| Djulian Grosso Nurhalan | 2510501083 | Pengembang Backend |
| Muhammad Luthfi Zuhayr | 2510501073 | Perancang Data |
| Ammar Mustaqim | 2510501076 | Engineer Docker |
| Robertus Evan Rayapalma | 2510501077 | Dokumentasi & Penguji |
