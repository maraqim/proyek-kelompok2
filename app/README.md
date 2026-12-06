# Sistem Perpustakaan (Node.js + MySQL + Docker)

## Menjalankan
```bash
cp .env.example .env      # opsional, ada nilai default
docker compose up -d --build
```
Buka **http://localhost:3000** (atau http://IP-SERVER:3000).

## Perintah berguna
```bash
docker compose ps                  # status + health
docker compose logs -f app         # log aplikasi
docker stats                       # pemakaian resource
docker compose down                # hentikan (data tetap ada di volume)
docker compose down -v             # hentikan + HAPUS data (reset ke seed awal)
```

## Struktur
- `server.js` – backend Express (REST API + menyajikan folder `public/`)
- `public/` – tampilan (HTML/CSS/JS)
- `db/init.sql` – skema tabel + seed data (jalan otomatis saat volume DB pertama dibuat)
- `Dockerfile`, `docker-compose.yml`, `.env.example` – konfigurasi Docker

## Endpoint API
| Method | Path | Fungsi |
|---|---|---|
| GET | `/health` | healthcheck |
| GET | `/api/ringkasan` | angka beranda |
| GET/POST | `/api/anggota` | daftar / tambah |
| GET/PUT/DELETE | `/api/anggota/:id` | detail / ubah / hapus |
| GET/POST | `/api/buku` (`?q=`, `?status=`) | daftar+cari / tambah |
| GET/PUT/DELETE | `/api/buku/:id` | detail / ubah / hapus |
| GET/POST | `/api/peminjaman` | riwayat / catat peminjaman |
| GET | `/api/peminjaman/:id` | detail transaksi |
| PUT | `/api/peminjaman/:id/kembali` | proses pengembalian |
