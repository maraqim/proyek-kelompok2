const express = require('express');
const db = require('./db');

const router = express.Router();
const DENDA_PER_HARI = 1000; // Rp per hari keterlambatan
const MAKS_BUKU_PER_PINJAM = 3;

/* ---------- helper ---------- */
const ok = (res, data, pesan = 'Berhasil', code = 200) =>
  res.status(code).json({ sukses: true, pesan, data });
const gagal = (res, code, pesan, errors = []) =>
  res.status(code).json({ sukses: false, pesan, errors });
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const kosongJadiNull = (v) => (str(v) === '' ? null : str(v));

const fmt = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const hariIni = () => fmt(new Date());
const selisihHari = (a, b) => Math.round((new Date(a) - new Date(b)) / 86400000); // a - b

function hitungStatus(p) {
  const akhir = p.tgl_kembali || hariIni();
  const telat = Math.max(0, selisihHari(akhir, p.tgl_jatuh_tempo));
  let status = 'dipinjam';
  if (p.tgl_kembali) status = 'dikembalikan';
  else if (telat > 0) status = 'terlambat';
  return { status, hari_terlambat: telat, denda: telat * DENDA_PER_HARI };
}

const SQL_BUKU = `
  SELECT b.*,
    b.stok - (SELECT COUNT(*) FROM detail_peminjaman d
              JOIN peminjaman p ON p.id = d.peminjaman_id
              WHERE d.buku_id = b.id AND p.tgl_kembali IS NULL) AS tersedia
  FROM buku b`;

/* ---------- ringkasan dashboard ---------- */
router.get('/ringkasan', (req, res) => {
  const aktif = db.prepare('SELECT * FROM peminjaman WHERE tgl_kembali IS NULL').all();
  const terlambat = aktif.filter((p) => hitungStatus(p).status === 'terlambat').length;
  ok(res, {
    total_buku: db.prepare('SELECT COUNT(*) c FROM buku').get().c,
    total_eksemplar: db.prepare('SELECT COALESCE(SUM(stok),0) c FROM buku').get().c,
    total_anggota: db.prepare('SELECT COUNT(*) c FROM anggota').get().c,
    sedang_dipinjam: aktif.length,
    terlambat,
  });
});

/* ---------- buku ---------- */
function validasiBuku(b) {
  const e = [];
  if (!str(b.judul)) e.push('Judul wajib diisi.');
  if (!str(b.penulis)) e.push('Penulis wajib diisi.');
  const stok = Number(b.stok);
  if (!Number.isInteger(stok) || stok < 0) e.push('Stok harus berupa bilangan bulat ≥ 0.');
  if (b.tahun !== undefined && b.tahun !== '' && b.tahun !== null) {
    const t = Number(b.tahun);
    if (!Number.isInteger(t) || t < 1000 || t > new Date().getFullYear() + 1)
      e.push('Tahun terbit tidak valid.');
  }
  return e;
}
const dataBuku = (b) => [
  str(b.judul), str(b.penulis), kosongJadiNull(b.penerbit),
  b.tahun === '' || b.tahun == null ? null : Number(b.tahun),
  kosongJadiNull(b.isbn), Number(b.stok),
];

router.get('/buku', (req, res) => {
  const q = `%${str(req.query.q)}%`;
  const rows = db.prepare(`${SQL_BUKU} WHERE b.judul LIKE ? OR b.penulis LIKE ? OR IFNULL(b.isbn,'') LIKE ? ORDER BY b.judul`)
    .all(q, q, q);
  ok(res, rows);
});

router.get('/buku/:id', (req, res) => {
  const row = db.prepare(`${SQL_BUKU} WHERE b.id = ?`).get(req.params.id);
  if (!row) return gagal(res, 404, 'Buku tidak ditemukan.');
  ok(res, row);
});

router.post('/buku', (req, res) => {
  const e = validasiBuku(req.body);
  if (e.length) return gagal(res, 422, 'Data buku tidak valid.', e);
  try {
    const info = db.prepare('INSERT INTO buku (judul,penulis,penerbit,tahun,isbn,stok) VALUES (?,?,?,?,?,?)')
      .run(...dataBuku(req.body));
    ok(res, db.prepare(`${SQL_BUKU} WHERE b.id = ?`).get(info.lastInsertRowid), 'Buku berhasil ditambahkan.', 201);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return gagal(res, 409, 'ISBN sudah terdaftar.', ['ISBN sudah terdaftar.']);
    throw err;
  }
});

router.put('/buku/:id', (req, res) => {
  const lama = db.prepare(`${SQL_BUKU} WHERE b.id = ?`).get(req.params.id);
  if (!lama) return gagal(res, 404, 'Buku tidak ditemukan.');
  const e = validasiBuku(req.body);
  const dipinjam = lama.stok - lama.tersedia;
  if (Number(req.body.stok) < dipinjam)
    e.push(`Stok tidak boleh kurang dari jumlah yang sedang dipinjam (${dipinjam}).`);
  if (e.length) return gagal(res, 422, 'Data buku tidak valid.', e);
  try {
    db.prepare('UPDATE buku SET judul=?,penulis=?,penerbit=?,tahun=?,isbn=?,stok=? WHERE id=?')
      .run(...dataBuku(req.body), req.params.id);
    ok(res, db.prepare(`${SQL_BUKU} WHERE b.id = ?`).get(req.params.id), 'Buku berhasil diperbarui.');
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return gagal(res, 409, 'ISBN sudah terdaftar.', ['ISBN sudah terdaftar.']);
    throw err;
  }
});

router.delete('/buku/:id', (req, res) => {
  const row = db.prepare('SELECT id FROM buku WHERE id = ?').get(req.params.id);
  if (!row) return gagal(res, 404, 'Buku tidak ditemukan.');
  const pernah = db.prepare('SELECT COUNT(*) c FROM detail_peminjaman WHERE buku_id = ?').get(req.params.id).c;
  if (pernah) return gagal(res, 409, 'Buku tidak bisa dihapus karena memiliki riwayat peminjaman.');
  db.prepare('DELETE FROM buku WHERE id = ?').run(req.params.id);
  ok(res, null, 'Buku berhasil dihapus.');
});

/* ---------- anggota ---------- */
function validasiAnggota(a) {
  const e = [];
  if (!str(a.nim)) e.push('NIM wajib diisi.');
  if (!str(a.nama)) e.push('Nama wajib diisi.');
  if (str(a.email) && !/^\S+@\S+\.\S+$/.test(str(a.email))) e.push('Format email tidak valid.');
  if (str(a.telepon) && !/^[0-9+\-\s]{8,16}$/.test(str(a.telepon))) e.push('Nomor telepon tidak valid.');
  return e;
}

router.get('/anggota', (req, res) => {
  const q = `%${str(req.query.q)}%`;
  ok(res, db.prepare('SELECT * FROM anggota WHERE nama LIKE ? OR nim LIKE ? ORDER BY nama').all(q, q));
});

router.get('/anggota/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM anggota WHERE id = ?').get(req.params.id);
  if (!row) return gagal(res, 404, 'Anggota tidak ditemukan.');
  ok(res, row);
});

router.post('/anggota', (req, res) => {
  const e = validasiAnggota(req.body);
  if (e.length) return gagal(res, 422, 'Data anggota tidak valid.', e);
  try {
    const info = db.prepare('INSERT INTO anggota (nim,nama,email,telepon) VALUES (?,?,?,?)')
      .run(str(req.body.nim), str(req.body.nama), kosongJadiNull(req.body.email), kosongJadiNull(req.body.telepon));
    ok(res, db.prepare('SELECT * FROM anggota WHERE id = ?').get(info.lastInsertRowid), 'Anggota berhasil ditambahkan.', 201);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return gagal(res, 409, 'NIM sudah terdaftar.', ['NIM sudah terdaftar.']);
    throw err;
  }
});

router.put('/anggota/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM anggota WHERE id = ?').get(req.params.id))
    return gagal(res, 404, 'Anggota tidak ditemukan.');
  const e = validasiAnggota(req.body);
  if (e.length) return gagal(res, 422, 'Data anggota tidak valid.', e);
  try {
    db.prepare('UPDATE anggota SET nim=?,nama=?,email=?,telepon=? WHERE id=?')
      .run(str(req.body.nim), str(req.body.nama), kosongJadiNull(req.body.email), kosongJadiNull(req.body.telepon), req.params.id);
    ok(res, db.prepare('SELECT * FROM anggota WHERE id = ?').get(req.params.id), 'Anggota berhasil diperbarui.');
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) return gagal(res, 409, 'NIM sudah terdaftar.', ['NIM sudah terdaftar.']);
    throw err;
  }
});

router.delete('/anggota/:id', (req, res) => {
  if (!db.prepare('SELECT id FROM anggota WHERE id = ?').get(req.params.id))
    return gagal(res, 404, 'Anggota tidak ditemukan.');
  const aktif = db.prepare('SELECT COUNT(*) c FROM peminjaman WHERE anggota_id = ? AND tgl_kembali IS NULL').get(req.params.id).c;
  if (aktif) return gagal(res, 409, 'Anggota masih memiliki buku yang belum dikembalikan.');
  const pernah = db.prepare('SELECT COUNT(*) c FROM peminjaman WHERE anggota_id = ?').get(req.params.id).c;
  if (pernah) return gagal(res, 409, 'Anggota tidak bisa dihapus karena memiliki riwayat peminjaman.');
  db.prepare('DELETE FROM anggota WHERE id = ?').run(req.params.id);
  ok(res, null, 'Anggota berhasil dihapus.');
});

/* ---------- peminjaman ---------- */
function ambilPeminjaman(where = '', params = []) {
  const rows = db.prepare(`
    SELECT p.*, a.nama AS nama_anggota, a.nim
    FROM peminjaman p JOIN anggota a ON a.id = p.anggota_id
    ${where} ORDER BY p.id DESC`).all(...params);
  const stmtBuku = db.prepare(`SELECT b.id, b.judul FROM detail_peminjaman d JOIN buku b ON b.id = d.buku_id WHERE d.peminjaman_id = ?`);
  return rows.map((p) => ({ ...p, buku: stmtBuku.all(p.id), ...hitungStatus(p) }));
}

router.get('/peminjaman', (req, res) => {
  let data = ambilPeminjaman();
  const { status, anggota_id } = req.query;
  if (status) data = data.filter((p) => p.status === status);
  if (anggota_id) data = data.filter((p) => String(p.anggota_id) === String(anggota_id));
  ok(res, data);
});

router.get('/peminjaman/:id', (req, res) => {
  const [row] = ambilPeminjaman('WHERE p.id = ?', [req.params.id]);
  if (!row) return gagal(res, 404, 'Data peminjaman tidak ditemukan.');
  ok(res, row);
});

router.post('/peminjaman', (req, res) => {
  const e = [];
  const anggotaId = Number(req.body.anggota_id);
  const bukuIds = [...new Set((Array.isArray(req.body.buku_ids) ? req.body.buku_ids : []).map(Number))];
  const lama = req.body.lama_hari === undefined || req.body.lama_hari === '' ? 7 : Number(req.body.lama_hari);

  const anggota = db.prepare('SELECT id FROM anggota WHERE id = ?').get(anggotaId);
  if (!anggota) e.push('Anggota wajib dipilih.');
  if (bukuIds.length === 0) e.push('Pilih minimal satu buku.');
  if (bukuIds.length > MAKS_BUKU_PER_PINJAM) e.push(`Maksimal ${MAKS_BUKU_PER_PINJAM} buku per peminjaman.`);
  if (!Number.isInteger(lama) || lama < 1 || lama > 30) e.push('Lama peminjaman harus 1–30 hari.');

  if (anggota) {
    const aktif = db.prepare('SELECT * FROM peminjaman WHERE anggota_id = ? AND tgl_kembali IS NULL').all(anggotaId);
    if (aktif.some((p) => hitungStatus(p).status === 'terlambat'))
      e.push('Anggota masih memiliki peminjaman yang terlambat. Kembalikan terlebih dahulu.');
  }
  for (const id of bukuIds) {
    const b = db.prepare(`${SQL_BUKU} WHERE b.id = ?`).get(id);
    if (!b) e.push(`Buku dengan id ${id} tidak ditemukan.`);
    else if (b.tersedia < 1) e.push(`Buku "${b.judul}" sedang tidak tersedia.`);
  }
  if (e.length) return gagal(res, 422, 'Peminjaman gagal.', e);

  const tx = db.transaction(() => {
    const tgl = new Date();
    const tempo = new Date(); tempo.setDate(tempo.getDate() + lama);
    const info = db.prepare('INSERT INTO peminjaman (anggota_id,tgl_pinjam,tgl_jatuh_tempo) VALUES (?,?,?)')
      .run(anggotaId, fmt(tgl), fmt(tempo));
    const ins = db.prepare('INSERT INTO detail_peminjaman (peminjaman_id,buku_id) VALUES (?,?)');
    bukuIds.forEach((id) => ins.run(info.lastInsertRowid, id));
    return info.lastInsertRowid;
  });
  const id = tx();
  ok(res, ambilPeminjaman('WHERE p.id = ?', [id])[0], 'Peminjaman berhasil dicatat.', 201);
});

router.patch('/peminjaman/:id/kembali', (req, res) => {
  const p = db.prepare('SELECT * FROM peminjaman WHERE id = ?').get(req.params.id);
  if (!p) return gagal(res, 404, 'Data peminjaman tidak ditemukan.');
  if (p.tgl_kembali) return gagal(res, 409, 'Buku sudah dikembalikan sebelumnya.');
  db.prepare('UPDATE peminjaman SET tgl_kembali = ? WHERE id = ?').run(hariIni(), p.id);
  const hasil = ambilPeminjaman('WHERE p.id = ?', [p.id])[0];
  ok(res, hasil, hasil.denda > 0
    ? `Buku dikembalikan. Denda keterlambatan: Rp${hasil.denda.toLocaleString('id-ID')}.`
    : 'Buku berhasil dikembalikan.');
});

router.delete('/peminjaman/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM peminjaman WHERE id = ?').get(req.params.id);
  if (!p) return gagal(res, 404, 'Data peminjaman tidak ditemukan.');
  db.prepare('DELETE FROM peminjaman WHERE id = ?').run(p.id);
  ok(res, null, 'Data peminjaman berhasil dihapus.');
});

module.exports = router;
