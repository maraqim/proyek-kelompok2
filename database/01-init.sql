CREATE TABLE IF NOT EXISTS anggota (
    id_anggota INT AUTO_INCREMENT PRIMARY KEY,
    nomor_anggota VARCHAR(20) NOT NULL UNIQUE,
    nama_anggota VARCHAR(100) NOT NULL,
    kontak VARCHAR(30) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS buku (
    id_buku INT AUTO_INCREMENT PRIMARY KEY,
    kode_isbn VARCHAR(20) NOT NULL UNIQUE,
    judul VARCHAR(150) NOT NULL,
    penulis VARCHAR(100) NOT NULL,
    status_ketersediaan ENUM('tersedia', 'dipinjam', 'rusak', 'hilang') NOT NULL DEFAULT 'tersedia'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS peminjaman (
    id_peminjaman INT AUTO_INCREMENT PRIMARY KEY,
    id_anggota INT NOT NULL,
    tanggal_pinjam DATE NOT NULL,
    tanggal_jatuh_tempo DATE NOT NULL,
    tanggal_kembali DATE NULL,
    status_transaksi ENUM('dipinjam', 'dikembalikan') NOT NULL DEFAULT 'dipinjam',
    CONSTRAINT fk_peminjaman_anggota
        FOREIGN KEY (id_anggota) REFERENCES anggota(id_anggota)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_tanggal_jatuh_tempo
        CHECK (tanggal_jatuh_tempo >= tanggal_pinjam),
    CONSTRAINT chk_tanggal_kembali
        CHECK (tanggal_kembali IS NULL OR tanggal_kembali >= tanggal_pinjam)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS detail_peminjaman (
    id_detail INT AUTO_INCREMENT PRIMARY KEY,
    id_peminjaman INT NOT NULL,
    id_buku INT NOT NULL,
    kondisi_kembali ENUM('baik', 'rusak', 'hilang') NULL,
    CONSTRAINT fk_detail_peminjaman
        FOREIGN KEY (id_peminjaman) REFERENCES peminjaman(id_peminjaman)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_detail_buku
        FOREIGN KEY (id_buku) REFERENCES buku(id_buku)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT INTO anggota (nomor_anggota, nama_anggota, kontak) VALUES
('ANG-001', 'Rina Kartika', '081234567801'),
('ANG-002', 'Dimas Pratama', '081234567802'),
('ANG-003', 'Siti Nurhaliza', '081234567803');

INSERT INTO buku (kode_isbn, judul, penulis, status_ketersediaan) VALUES
('978-602-001-01', 'Sistem Operasi Modern', 'Andrew S. Tanenbaum', 'tersedia'),
('978-602-001-02', 'Basis Data Relasional', 'Ramez Elmasri', 'dipinjam'),
('978-602-001-03', 'Docker untuk Pemula', 'Budi Raharjo', 'dipinjam'),
('978-602-001-04', 'Rekayasa Perangkat Lunak', 'Roger S. Pressman', 'tersedia');

INSERT INTO peminjaman (id_anggota, tanggal_pinjam, tanggal_jatuh_tempo, tanggal_kembali, status_transaksi) VALUES
(1, '2026-12-01', '2026-12-08', NULL, 'dipinjam');

INSERT INTO detail_peminjaman (id_peminjaman, id_buku, kondisi_kembali) VALUES
(1, 2, NULL),
(1, 3, NULL);

INSERT INTO peminjaman (id_anggota, tanggal_pinjam, tanggal_jatuh_tempo, tanggal_kembali, status_transaksi) VALUES
(2, '2026-11-20', '2026-11-27', '2026-11-26', 'dikembalikan');

INSERT INTO detail_peminjaman (id_peminjaman, id_buku, kondisi_kembali) VALUES
(2, 1, 'baik');
