-- Skema + seed data. Otomatis dijalankan MySQL saat volume database pertama kali dibuat.
SET NAMES utf8mb4;

CREATE TABLE anggota (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nomor_anggota VARCHAR(20) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL,
  kontak VARCHAR(30) NULL
) ENGINE=InnoDB;

CREATE TABLE buku (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kode_isbn VARCHAR(20) NOT NULL UNIQUE,
  judul VARCHAR(150) NOT NULL,
  penulis VARCHAR(100) NOT NULL,
  status ENUM('tersedia','dipinjam','rusak','hilang') NOT NULL DEFAULT 'tersedia'
) ENGINE=InnoDB;

CREATE TABLE peminjaman (
  id INT AUTO_INCREMENT PRIMARY KEY,
  anggota_id INT NOT NULL,
  tanggal_pinjam DATE NOT NULL,
  tanggal_jatuh_tempo DATE NOT NULL,
  tanggal_kembali DATE NULL,
  status ENUM('dipinjam','dikembalikan') NOT NULL DEFAULT 'dipinjam',
  CONSTRAINT fk_pinjam_anggota FOREIGN KEY (anggota_id) REFERENCES anggota(id),
  CONSTRAINT chk_tgl CHECK (tanggal_jatuh_tempo >= tanggal_pinjam)
) ENGINE=InnoDB;

CREATE TABLE detail_peminjaman (
  id INT AUTO_INCREMENT PRIMARY KEY,
  peminjaman_id INT NOT NULL,
  buku_id INT NOT NULL,
  kondisi ENUM('baik','rusak','hilang') NULL,
  CONSTRAINT fk_detail_pinjam FOREIGN KEY (peminjaman_id) REFERENCES peminjaman(id) ON DELETE CASCADE,
  CONSTRAINT fk_detail_buku FOREIGN KEY (buku_id) REFERENCES buku(id)
) ENGINE=InnoDB;

-- Seed data
INSERT INTO anggota (nomor_anggota, nama, kontak) VALUES
 ('ANG-001','Rina Kartika','081234567801'),
 ('ANG-002','Dimas Pratama','081234567802'),
 ('ANG-003','Siti Nurhaliza','081234567803');

INSERT INTO buku (kode_isbn, judul, penulis, status) VALUES
 ('978-602-001-01','Sistem Operasi Modern','Andrew S. Tanenbaum','tersedia'),
 ('978-602-001-02','Basis Data Relasional','Ramez Elmasri','dipinjam'),
 ('978-602-001-03','Docker untuk Pemula','Budi Raharjo','dipinjam'),
 ('978-602-001-04','Rekayasa Perangkat Lunak','Roger S. Pressman','tersedia');

INSERT INTO peminjaman (anggota_id, tanggal_pinjam, tanggal_jatuh_tempo, tanggal_kembali, status) VALUES
 (1,'2026-12-01','2026-12-08',NULL,'dipinjam'),
 (2,'2026-11-20','2026-11-27','2026-11-26','dikembalikan');

INSERT INTO detail_peminjaman (peminjaman_id, buku_id, kondisi) VALUES
 (1,2,NULL),(1,3,NULL),(2,1,'baik');
