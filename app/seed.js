// Data contoh: npm run seed
const db = require('./db');

const buku = [
  ['Laskar Pelangi', 'Andrea Hirata', 'Bentang Pustaka', 2005, '9789793062792', 3],
  ['Bumi Manusia', 'Pramoedya Ananta Toer', 'Hasta Mitra', 1980, '9789799731234', 2],
  ['Clean Code', 'Robert C. Martin', 'Prentice Hall', 2008, '9780132350884', 2],
  ['Algoritma dan Pemrograman', 'Rinaldi Munir', 'Informatika', 2016, null, 4],
];
const anggota = [
  ['2210512001', 'Budi Santoso', 'budi@example.com', '081234567890'],
  ['2210512002', 'Siti Aminah', 'siti@example.com', '081298765432'],
];

db.transaction(() => {
  const b = db.prepare('INSERT OR IGNORE INTO buku (judul,penulis,penerbit,tahun,isbn,stok) VALUES (?,?,?,?,?,?)');
  buku.forEach((x) => b.run(...x));
  const a = db.prepare('INSERT OR IGNORE INTO anggota (nim,nama,email,telepon) VALUES (?,?,?,?)');
  anggota.forEach((x) => a.run(...x));
})();
console.log('Seed selesai.');
