# Sistem Peminjaman Buku Perpustakaan

**Kelompok 2** | Proyek Akhir Sistem Operasi, D3 Sistem Informasi

## Anggota

|            Nama         |     NIM    |         Peran         |
|-------------------------|------------|-----------------------|
| Hafiz Abimanyu          | 2510501082 | Pengembang Tampilan   |
| Djulian Grosso Nurhalan | 2510501083 | Pengembang Backend    |
| Muhammad Luthfi Zuhayr  | 2510501073 | Perancang Data        |
| Ammar Mustaqim          | 2510501076 | Engineer Docker       |
| Robertus Evan Rayapalma | 2510501077 | Dokumentasi & Penguji |
## Ringkasan

Aplikasi web untuk petugas perpustakaan agar bisa mencatat buku, anggota, dan
peminjaman, sehingga status buku (tersedia/dipinjam) selalu jelas.

**Fitur:**
- CRUD buku dan anggota
- Buat peminjaman (satu transaksi bisa memuat beberapa buku)
- Proses pengembalian dan perubahan status buku
- Cegah peminjaman ganda (buku yang sedang dipinjam tidak bisa dipinjam lagi)
- Riwayat peminjaman
- [tambahkan fitur lain, misalnya pencarian atau indikator keterlambatan]

## Arsitektur

```
Browser  --(localhost:8080)-->  [ web: PHP + Apache ]  --(jaringan appnet, host "db")-->  [ db: MariaDB ]
                                                                                              |
                                                                                    volume dbdata (/var/lib/mysql)
```

|      Komponen      |                             Keterangan                                 |
|--------------------|------------------------------------------------------------------------|
| Service `web`      | PHP 8.3 + Apache, dibangun dari `Dockerfile`                           |
| Service `db`       |  MariaDB 11 (image resmi)                                              |
| Network `appnet`   | Jaringan internal, web memanggil database lewat nama service `db`      |
| Volume `dbdata`    | Named volume, menyimpan data database secara permanen                  |
| Port               | Web: `8080` (host) -> `80` (container). Database tidak dipublikasikan. |

## Persyaratan

- Docker (diuji dengan versi 29.9.2)
- Docker Compose (diuji dengan versi v5.6.1)
- Git

## Cara Menjalankan

```bash
git clone https://github.com/maraqim/proyek-kelompok2.git
cd proyek-kelompok2
cp .env.example .env
docker compose up --build -d
```

Buka **http://localhost:8080** di browser.

Skema dan data awal dimuat **otomatis** dari `database/01-init.sql` saat
volume masih kosong (pertama kali dijalankan).

## Variabel `.env`

|     Variabel       |                Fungsi            |
|--------------------|----------------------------------|
| `DB_NAME`          | Nama database (`perpustakaan`)   |
| `DB_USER`          | Username database untuk aplikasi |
| `DB_PASSWORD`      | Password untuk `DB_USER`         |
| `DB_ROOT_PASSWORD` | Password root MariaDB            |

Salin dari `.env.example` ke `.env` lalu isi nilai lokal. File `.env` tidak
diunggah ke repositori.

## Perintah Operasional

|          Perintah        |                     Fungsi                      |
|--------------------------|-------------------------------------------------|
| `docker compose ps`      | Melihat status container                        |
| `docker compose logs -f` | Melihat log real-time                           |
| `docker compose logs db` | Log database saja                               |
| `docker stats`           | Melihat pemakaian CPU/RAM                       |
| `docker compose down`    | Menghentikan dan menghapus container (data aman)|
| `docker compose up -d`   | Menjalankan ulang                               |

> **Peringatan:** `docker compose down -v` menghapus volume beserta datanya.
> Jangan dipakai saat menguji persistensi.

## Uji Persistensi Data

1. Jalankan: `docker compose up --build -d`
2. Tambah data lewat web (misalnya anggota baru).
3. Hentikan dan hapus container: `docker compose down` (tanpa `-v`)
4. Jalankan ulang: `docker compose up -d`
5. Buka web lagi. Data yang ditambahkan tadi masih ada.

Bukti: lihat folder `docs/bukti-demo/`.

## Struktur Folder

```
app/          # kode aplikasi PHP
database/     # skema dan data awal (01-init.sql)
docs/         # ERD, laporan, bukti demo
Dockerfile
compose.yaml
.env.example
```

## Desain Database

Tabel: `anggota`, `buku`, `peminjaman`, `detail_peminjaman`.
Relasi: satu anggota punya banyak peminjaman, satu peminjaman punya banyak
detail, satu buku bisa muncul di banyak detail (pada waktu berbeda).
ERD lengkap ada di `docs/ERD.png`.

## Tampilan (Frontend)

Tampilan memakai tema **Biru Modern** dengan CSS di `app/public/css/style.css`
(variabel warna di `:root`). Halaman: Beranda, Anggota, Buku, Peminjaman,
Pengembalian, dan Status. Tampilan sudah responsif untuk layar ponsel, dan
nama class/id dipertahankan agar tetap kompatibel dengan HTML dan `app.js`.

## Batasan yang Diketahui

- [contoh: belum ada fitur login]
- [contoh: data seed hanya untuk uji coba]
- [isi sesuai kondisi akhir proyek]
Hafiz Abimanyu 
## Pembagian Kontribusi

|        Anggota          |                          Kontribusi                                |
|-------------------------|--------------------------------------------------------------------|
| Djulian Grosso Nurhalan | Logika CRUD, validasi, proses pinjam/kembali                       |
| Hafiz Abimanyu          | Halaman, form, pesan sukses/gagal, tampilan data kosong            | 
| Muhammad Luthfi Zuhayr  | ERD, skema SQL, data awal, uji persistensi                         |
| Ammar Mustaqim          |  Dockerfile, Compose, network, volume, README, observasi container |
| Robertus Evan Rayapalma | Laporan PDF, uji fitur (CRUD, validasi), kumpulkan bukti demo      |
