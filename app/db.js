const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'perpustakaan.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS anggota (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nim TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  email TEXT,
  telepon TEXT,
  dibuat TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS buku (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  judul TEXT NOT NULL,
  penulis TEXT NOT NULL,
  penerbit TEXT,
  tahun INTEGER,
  isbn TEXT UNIQUE,
  stok INTEGER NOT NULL DEFAULT 1,
  dibuat TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS peminjaman (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  anggota_id INTEGER NOT NULL REFERENCES anggota(id),
  tgl_pinjam TEXT NOT NULL,
  tgl_jatuh_tempo TEXT NOT NULL,
  tgl_kembali TEXT
);
CREATE TABLE IF NOT EXISTS detail_peminjaman (
  peminjaman_id INTEGER NOT NULL REFERENCES peminjaman(id) ON DELETE CASCADE,
  buku_id INTEGER NOT NULL REFERENCES buku(id),
  PRIMARY KEY (peminjaman_id, buku_id)
);
`);

module.exports = db;
