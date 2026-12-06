const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Koneksi database (dari environment) ----------
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'perpustakaan',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  charset: 'utf8mb4',
});

// ---------- Helper ----------
const TZ = process.env.APP_TZ || 'Asia/Jakarta';
const hariIni = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ }); // YYYY-MM-DD
const str = (v) => (v == null ? '' : String(v)).trim();
const tglValid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s));
const handle = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    console.error(e);
    res.status(500).json({ pesan: 'Terjadi kesalahan pada server.' });
  });
const gagalValidasi = (res, errors) => res.status(400).json({ pesan: 'Data belum bisa disimpan.', errors });

app.get('/health', handle(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
}));

// ---------- Ringkasan beranda ----------
app.get('/api/ringkasan', handle(async (req, res) => {
  const [[r]] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM anggota) AS anggota,
       (SELECT COUNT(*) FROM buku) AS buku,
       (SELECT COUNT(*) FROM buku WHERE status = 'tersedia') AS tersedia,
       (SELECT COUNT(*) FROM peminjaman WHERE status = 'dipinjam') AS aktif,
       (SELECT COUNT(*) FROM peminjaman WHERE status = 'dipinjam' AND tanggal_jatuh_tempo < ?) AS terlambat`,
    [hariIni()]);
  res.json(r);
}));

// =====================================================================
// ANGGOTA
// =====================================================================
function validasiAnggota(b) {
  const e = [];
  const d = { nomor_anggota: str(b.nomor_anggota), nama: str(b.nama), kontak: str(b.kontak) };
  if (!d.nomor_anggota) e.push('Nomor anggota wajib diisi.');
  else if (d.nomor_anggota.length > 20) e.push('Nomor anggota maksimal 20 karakter.');
  if (!d.nama) e.push('Nama lengkap wajib diisi.');
  else if (d.nama.length > 100) e.push('Nama lengkap maksimal 100 karakter.');
  if (d.kontak && !/^[0-9+\- ]{6,30}$/.test(d.kontak))
    e.push('Kontak hanya boleh berisi angka, spasi, + atau - (6-30 karakter).');
  return { e, d };
}

app.get('/api/anggota', handle(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM anggota ORDER BY nomor_anggota');
  res.json(rows);
}));

app.get('/api/anggota/:id', handle(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM anggota WHERE id = ?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ pesan: 'Anggota tidak ditemukan.' });
  res.json(rows[0]);
}));

app.post('/api/anggota', handle(async (req, res) => {
  const { e, d } = validasiAnggota(req.body);
  if (d.nomor_anggota) {
    const [dup] = await pool.query('SELECT id FROM anggota WHERE nomor_anggota = ?', [d.nomor_anggota]);
    if (dup.length) e.push('Nomor anggota sudah dipakai anggota lain.');
  }
  if (e.length) return gagalValidasi(res, e);
  const [r] = await pool.query('INSERT INTO anggota (nomor_anggota, nama, kontak) VALUES (?, ?, ?)',
    [d.nomor_anggota, d.nama, d.kontak || null]);
  res.status(201).json({ pesan: 'Anggota baru berhasil ditambahkan.', id: r.insertId });
}));

app.put('/api/anggota/:id', handle(async (req, res) => {
  const { e, d } = validasiAnggota(req.body);
  if (d.nomor_anggota) {
    const [dup] = await pool.query('SELECT id FROM anggota WHERE nomor_anggota = ? AND id <> ?',
      [d.nomor_anggota, req.params.id]);
    if (dup.length) e.push('Nomor anggota sudah dipakai anggota lain.');
  }
  if (e.length) return gagalValidasi(res, e);
  const [r] = await pool.query('UPDATE anggota SET nomor_anggota = ?, nama = ?, kontak = ? WHERE id = ?',
    [d.nomor_anggota, d.nama, d.kontak || null, req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ pesan: 'Anggota tidak ditemukan.' });
  res.json({ pesan: 'Data anggota berhasil diperbarui.' });
}));

app.delete('/api/anggota/:id', handle(async (req, res) => {
  try {
    const [r] = await pool.query('DELETE FROM anggota WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ pesan: 'Anggota tidak ditemukan.' });
    res.json({ pesan: 'Anggota berhasil dihapus.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2')
      return res.status(409).json({ pesan: 'Anggota tidak dapat dihapus karena masih memiliki riwayat peminjaman.' });
    throw err;
  }
}));

// =====================================================================
// BUKU
// =====================================================================
function validasiBuku(b) {
  const e = [];
  const d = { kode_isbn: str(b.kode_isbn), judul: str(b.judul), penulis: str(b.penulis), status: str(b.status) };
  if (!d.kode_isbn) e.push('Kode ISBN wajib diisi.');
  else if (d.kode_isbn.length > 20) e.push('Kode ISBN maksimal 20 karakter.');
  if (!d.judul) e.push('Judul wajib diisi.');
  else if (d.judul.length > 150) e.push('Judul maksimal 150 karakter.');
  if (!d.penulis) e.push('Penulis wajib diisi.');
  else if (d.penulis.length > 100) e.push('Penulis maksimal 100 karakter.');
  return { e, d };
}

app.get('/api/buku', handle(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.status) { where.push('status = ?'); params.push(req.query.status); }
  if (req.query.q) {
    where.push('(judul LIKE ? OR penulis LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`);
  }
  const [rows] = await pool.query(
    `SELECT * FROM buku ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY judul`, params);
  res.json(rows);
}));

app.get('/api/buku/:id', handle(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM buku WHERE id = ?', [req.params.id]);
  if (!rows.length) return res.status(404).json({ pesan: 'Buku tidak ditemukan.' });
  res.json(rows[0]);
}));

app.post('/api/buku', handle(async (req, res) => {
  const { e, d } = validasiBuku(req.body);
  if (d.kode_isbn) {
    const [dup] = await pool.query('SELECT id FROM buku WHERE kode_isbn = ?', [d.kode_isbn]);
    if (dup.length) e.push('Kode ISBN sudah dipakai buku lain.');
  }
  if (e.length) return gagalValidasi(res, e);
  const [r] = await pool.query('INSERT INTO buku (kode_isbn, judul, penulis) VALUES (?, ?, ?)',
    [d.kode_isbn, d.judul, d.penulis]);
  res.status(201).json({ pesan: 'Buku baru berhasil ditambahkan.', id: r.insertId });
}));

app.put('/api/buku/:id', handle(async (req, res) => {
  const { e, d } = validasiBuku(req.body);
  if (d.kode_isbn) {
    const [dup] = await pool.query('SELECT id FROM buku WHERE kode_isbn = ? AND id <> ?', [d.kode_isbn, req.params.id]);
    if (dup.length) e.push('Kode ISBN sudah dipakai buku lain.');
  }
  if (e.length) return gagalValidasi(res, e);
  const [cur] = await pool.query('SELECT status FROM buku WHERE id = ?', [req.params.id]);
  if (!cur.length) return res.status(404).json({ pesan: 'Buku tidak ditemukan.' });

  // Status hanya boleh diubah manual (tersedia/rusak/hilang) bila buku tidak sedang dipinjam
  const statusBaru = ['tersedia', 'rusak', 'hilang'].includes(d.status) && cur[0].status !== 'dipinjam'
    ? d.status : cur[0].status;
  await pool.query('UPDATE buku SET kode_isbn = ?, judul = ?, penulis = ?, status = ? WHERE id = ?',
    [d.kode_isbn, d.judul, d.penulis, statusBaru, req.params.id]);
  res.json({ pesan: 'Data buku berhasil diperbarui.' });
}));

app.delete('/api/buku/:id', handle(async (req, res) => {
  try {
    const [r] = await pool.query('DELETE FROM buku WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ pesan: 'Buku tidak ditemukan.' });
    res.json({ pesan: 'Buku berhasil dihapus.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2')
      return res.status(409).json({ pesan: 'Buku tidak dapat dihapus karena tercatat dalam riwayat peminjaman.' });
    throw err;
  }
}));

// =====================================================================
// PEMINJAMAN
// =====================================================================

// Riwayat / daftar transaksi
app.get('/api/peminjaman', handle(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.id, p.tanggal_pinjam, p.tanggal_jatuh_tempo, p.tanggal_kembali, p.status,
            a.nomor_anggota, a.nama AS nama_anggota,
            GROUP_CONCAT(b.judul ORDER BY b.id SEPARATOR '||') AS buku,
            (p.status = 'dipinjam' AND p.tanggal_jatuh_tempo < ?) AS terlambat
     FROM peminjaman p
     JOIN anggota a ON a.id = p.anggota_id
     JOIN detail_peminjaman d ON d.peminjaman_id = p.id
     JOIN buku b ON b.id = d.buku_id
     GROUP BY p.id
     ORDER BY p.id DESC`, [hariIni()]);
  res.json(rows.map((r) => ({ ...r, buku: r.buku.split('||'), terlambat: !!Number(r.terlambat) })));
}));

// Detail satu transaksi
app.get('/api/peminjaman/:id', handle(async (req, res) => {
  const [p] = await pool.query(
    `SELECT p.*, a.nomor_anggota, a.nama AS nama_anggota
     FROM peminjaman p JOIN anggota a ON a.id = p.anggota_id WHERE p.id = ?`, [req.params.id]);
  if (!p.length) return res.status(404).json({ pesan: 'Transaksi tidak ditemukan.' });
  const [buku] = await pool.query(
    `SELECT b.id, b.kode_isbn, b.judul, b.penulis, d.kondisi
     FROM detail_peminjaman d JOIN buku b ON b.id = d.buku_id
     WHERE d.peminjaman_id = ? ORDER BY b.id`, [req.params.id]);
  res.json({ ...p[0], buku });
}));

// Catat peminjaman baru
app.post('/api/peminjaman', handle(async (req, res) => {
  const b = req.body || {};
  const anggotaId = Number(b.anggota_id);
  const tglPinjam = str(b.tanggal_pinjam);
  const tglTempo = str(b.tanggal_jatuh_tempo);
  const ids = [...new Set((Array.isArray(b.buku_ids) ? b.buku_ids : []).map(Number).filter(Boolean))];

  const e = [];
  if (!anggotaId) e.push('Pilih anggota.');
  if (!tglValid(tglPinjam)) e.push('Tanggal pinjam wajib diisi dengan benar.');
  if (!tglValid(tglTempo)) e.push('Tanggal jatuh tempo wajib diisi dengan benar.');
  if (tglValid(tglPinjam) && tglValid(tglTempo) && tglTempo < tglPinjam)
    e.push('Tanggal jatuh tempo tidak boleh lebih awal dari tanggal pinjam.');
  if (!ids.length) e.push('Pilih minimal satu buku.');
  if (e.length) return gagalValidasi(res, e);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [agt] = await conn.query('SELECT id FROM anggota WHERE id = ?', [anggotaId]);
    if (!agt.length) {
      await conn.rollback();
      return res.status(404).json({ pesan: 'Anggota tidak ditemukan.' });
    }

    // Kunci baris buku -> mencegah peminjaman ganda saat ada permintaan bersamaan
    const [buku] = await conn.query('SELECT id, judul, status FROM buku WHERE id IN (?) FOR UPDATE', [ids]);
    if (buku.length !== ids.length) {
      await conn.rollback();
      return res.status(404).json({ pesan: 'Ada buku yang tidak ditemukan.' });
    }
    const bermasalah = buku.filter((x) => x.status !== 'tersedia');
    if (bermasalah.length) {
      await conn.rollback();
      const pesan = bermasalah
        .map((x) => (x.status === 'dipinjam'
          ? `Buku "${x.judul}" sedang dipinjam.`
          : `Buku "${x.judul}" tidak dapat dipinjam (kondisi ${x.status}).`))
        .join(' ');
      return res.status(409).json({ pesan });
    }

    const [p] = await conn.query(
      'INSERT INTO peminjaman (anggota_id, tanggal_pinjam, tanggal_jatuh_tempo) VALUES (?, ?, ?)',
      [anggotaId, tglPinjam, tglTempo]);
    await conn.query('INSERT INTO detail_peminjaman (peminjaman_id, buku_id) VALUES ?',
      [ids.map((id) => [p.insertId, id])]);
    await conn.query("UPDATE buku SET status = 'dipinjam' WHERE id IN (?)", [ids]);

    await conn.commit();
    res.status(201).json({ pesan: `Peminjaman berhasil dicatat (${ids.length} buku).`, id: p.insertId });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// Proses pengembalian. Body: { tanggal_kembali, kondisi: { "<buku_id>": "baik|rusak|hilang" } }
app.put('/api/peminjaman/:id/kembali', handle(async (req, res) => {
  const b = req.body || {};
  const tglKembali = str(b.tanggal_kembali);
  const kondisi = b.kondisi || {};

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [p] = await conn.query('SELECT * FROM peminjaman WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!p.length) {
      await conn.rollback();
      return res.status(404).json({ pesan: 'Transaksi tidak ditemukan.' });
    }
    if (p[0].status === 'dikembalikan') {
      await conn.rollback();
      return res.status(409).json({ pesan: 'Transaksi ini sudah dikembalikan.' });
    }

    const [detail] = await conn.query(
      `SELECT d.buku_id, bk.judul FROM detail_peminjaman d
       JOIN buku bk ON bk.id = d.buku_id WHERE d.peminjaman_id = ?`, [req.params.id]);

    const e = [];
    if (!tglValid(tglKembali)) e.push('Tanggal kembali wajib diisi dengan benar.');
    else if (tglKembali < p[0].tanggal_pinjam) e.push('Tanggal kembali tidak boleh lebih awal dari tanggal pinjam.');
    detail.forEach((d) => {
      if (!['baik', 'rusak', 'hilang'].includes(kondisi[d.buku_id]))
        e.push(`Kondisi buku "${d.judul}" wajib dipilih.`);
    });
    if (e.length) {
      await conn.rollback();
      return gagalValidasi(res, e);
    }

    for (const d of detail) {
      const k = kondisi[d.buku_id];
      await conn.query('UPDATE detail_peminjaman SET kondisi = ? WHERE peminjaman_id = ? AND buku_id = ?',
        [k, req.params.id, d.buku_id]);
      await conn.query('UPDATE buku SET status = ? WHERE id = ?',
        [k === 'baik' ? 'tersedia' : k, d.buku_id]);
    }
    await conn.query("UPDATE peminjaman SET status = 'dikembalikan', tanggal_kembali = ? WHERE id = ?",
      [tglKembali, req.params.id]);

    await conn.commit();
    res.json({ pesan: 'Pengembalian buku berhasil dicatat.' });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

app.use('/api', (req, res) => res.status(404).json({ pesan: 'Endpoint tidak ditemukan.' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Sistem Perpustakaan berjalan di port ${PORT}`));
