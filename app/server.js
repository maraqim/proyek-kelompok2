require('dotenv').config();
const express = require('express');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'appuser',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'perpustakaan',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
  timezone: 'Z'
});

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const fail = (res, status, pesan, errors) => res.status(status).json({ pesan, ...(errors ? { errors } : {}) });
const idValid = (id) => /^\d+$/.test(String(id)) && Number(id) > 0;
const tanggalValid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const clean = (v) => String(v ?? '').trim();
const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.get('/api/health', asyncRoute(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', database: 'connected' });
}));

// Ringkasan dashboard
app.get('/api/ringkasan', asyncRoute(async (_req, res) => {
  const [[a]] = await pool.query('SELECT COUNT(*) AS total FROM anggota');
  const [[b]] = await pool.query('SELECT COUNT(*) AS total, SUM(status_ketersediaan = \'tersedia\') AS tersedia FROM buku');
  const [[p]] = await pool.query(`SELECT SUM(status_transaksi = 'dipinjam') AS aktif,
    SUM(status_transaksi = 'dipinjam' AND tanggal_jatuh_tempo < CURDATE()) AS terlambat FROM peminjaman`);
  res.json({ anggota: a.total, buku: b.total, tersedia: Number(b.tersedia || 0), aktif: Number(p.aktif || 0), terlambat: Number(p.terlambat || 0) });
}));

// Anggota
app.get('/api/anggota', asyncRoute(async (_req, res) => {
  const [rows] = await pool.query('SELECT id_anggota AS id, nomor_anggota, nama_anggota AS nama, kontak FROM anggota ORDER BY id_anggota DESC');
  res.json(rows);
}));
app.get('/api/anggota/:id', asyncRoute(async (req, res) => {
  if (!idValid(req.params.id)) return fail(res, 400, 'ID anggota tidak valid.');
  const [rows] = await pool.query('SELECT id_anggota AS id, nomor_anggota, nama_anggota AS nama, kontak FROM anggota WHERE id_anggota = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'Anggota tidak ditemukan.');
  res.json(rows[0]);
}));
app.post('/api/anggota', asyncRoute(async (req, res) => {
  const nomor = clean(req.body.nomor_anggota), nama = clean(req.body.nama), kontak = clean(req.body.kontak);
  const errors = [];
  if (!nomor) errors.push('Nomor anggota wajib diisi.');
  if (nomor.length > 20) errors.push('Nomor anggota maksimal 20 karakter.');
  if (!nama) errors.push('Nama anggota wajib diisi.');
  if (nama.length > 100) errors.push('Nama anggota maksimal 100 karakter.');
  if (kontak && (!/^[0-9+\- ()]{6,30}$/.test(kontak))) errors.push('Kontak hanya boleh berisi angka, spasi, + atau - (6-30 karakter).');
  if (errors.length) return fail(res, 422, 'Periksa kembali data anggota.', errors);
  try {
    const [r] = await pool.query('INSERT INTO anggota (nomor_anggota, nama_anggota, kontak) VALUES (?, ?, ?)', [nomor, nama, kontak || null]);
    res.status(201).json({ pesan: 'Anggota baru berhasil ditambahkan.', id: r.insertId });
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') return fail(res, 409, 'Nomor anggota sudah dipakai anggota lain.'); throw e; }
}));
app.put('/api/anggota/:id', asyncRoute(async (req, res) => {
  if (!idValid(req.params.id)) return fail(res, 400, 'ID anggota tidak valid.');
  const nomor = clean(req.body.nomor_anggota), nama = clean(req.body.nama), kontak = clean(req.body.kontak);
  const errors = [];
  if (!nomor) errors.push('Nomor anggota wajib diisi.');
  if (nomor.length > 20) errors.push('Nomor anggota maksimal 20 karakter.');
  if (!nama) errors.push('Nama anggota wajib diisi.');
  if (nama.length > 100) errors.push('Nama anggota maksimal 100 karakter.');
  if (kontak && !/^[0-9+\- ()]{6,30}$/.test(kontak)) errors.push('Kontak hanya boleh berisi angka, spasi, + atau - (6-30 karakter).');
  if (errors.length) return fail(res, 422, 'Periksa kembali data anggota.', errors);
  try {
    const [r] = await pool.query('UPDATE anggota SET nomor_anggota = ?, nama_anggota = ?, kontak = ? WHERE id_anggota = ?', [nomor, nama, kontak || null, req.params.id]);
    if (!r.affectedRows) return fail(res, 404, 'Anggota tidak ditemukan.');
    res.json({ pesan: 'Data anggota berhasil diperbarui.' });
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') return fail(res, 409, 'Nomor anggota sudah dipakai anggota lain.'); throw e; }
}));
app.delete('/api/anggota/:id', asyncRoute(async (req, res) => {
  if (!idValid(req.params.id)) return fail(res, 400, 'ID anggota tidak valid.');
  try {
    const [r] = await pool.query('DELETE FROM anggota WHERE id_anggota = ?', [req.params.id]);
    if (!r.affectedRows) return fail(res, 404, 'Anggota tidak ditemukan.');
    res.json({ pesan: 'Anggota berhasil dihapus.' });
  } catch (e) { if (e.code === 'ER_ROW_IS_REFERENCED_2') return fail(res, 409, 'Anggota tidak dapat dihapus karena masih memiliki riwayat peminjaman.'); throw e; }
}));

// Buku
app.get('/api/buku', asyncRoute(async (req, res) => {
  const where = [], args = [];
  if (req.query.status === 'tersedia') where.push("status_ketersediaan = 'tersedia'");
  if (req.query.q) { where.push('(judul LIKE ? OR penulis LIKE ? OR kode_isbn LIKE ?)'); const q = `%${clean(req.query.q)}%`; args.push(q, q, q); }
  const sql = `SELECT id_buku AS id, kode_isbn, judul, penulis, status_ketersediaan AS status FROM buku ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id_buku DESC`;
  const [rows] = await pool.query(sql, args); res.json(rows);
}));
app.get('/api/buku/:id', asyncRoute(async (req, res) => {
  if (!idValid(req.params.id)) return fail(res, 400, 'ID buku tidak valid.');
  const [rows] = await pool.query('SELECT id_buku AS id, kode_isbn, judul, penulis, status_ketersediaan AS status FROM buku WHERE id_buku = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'Buku tidak ditemukan.'); res.json(rows[0]);
}));
app.post('/api/buku', asyncRoute(async (req, res) => {
  const isbn = clean(req.body.kode_isbn), judul = clean(req.body.judul), penulis = clean(req.body.penulis);
  const errors = [];
  if (!isbn) errors.push('Kode ISBN wajib diisi.'); if (isbn.length > 20) errors.push('Kode ISBN maksimal 20 karakter.');
  if (!judul) errors.push('Judul buku wajib diisi.'); if (judul.length > 150) errors.push('Judul maksimal 150 karakter.');
  if (!penulis) errors.push('Nama penulis wajib diisi.'); if (penulis.length > 100) errors.push('Nama penulis maksimal 100 karakter.');
  if (errors.length) return fail(res, 422, 'Periksa kembali data buku.', errors);
  try { const [r] = await pool.query('INSERT INTO buku (kode_isbn, judul, penulis) VALUES (?, ?, ?)', [isbn, judul, penulis]); res.status(201).json({ pesan: 'Buku baru berhasil ditambahkan.', id: r.insertId }); }
  catch (e) { if (e.code === 'ER_DUP_ENTRY') return fail(res, 409, 'Kode ISBN sudah digunakan.'); throw e; }
}));
app.put('/api/buku/:id', asyncRoute(async (req, res) => {
  if (!idValid(req.params.id)) return fail(res, 400, 'ID buku tidak valid.');
  const isbn = clean(req.body.kode_isbn), judul = clean(req.body.judul), penulis = clean(req.body.penulis);
  const errors = [];
  if (!isbn) errors.push('Kode ISBN wajib diisi.'); if (isbn.length > 20) errors.push('Kode ISBN maksimal 20 karakter.');
  if (!judul) errors.push('Judul buku wajib diisi.'); if (judul.length > 150) errors.push('Judul maksimal 150 karakter.');
  if (!penulis) errors.push('Nama penulis wajib diisi.'); if (penulis.length > 100) errors.push('Nama penulis maksimal 100 karakter.');
  if (errors.length) return fail(res, 422, 'Periksa kembali data buku.', errors);
  try {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [current] = await conn.query('SELECT status_ketersediaan FROM buku WHERE id_buku = ? FOR UPDATE', [req.params.id]);
      if (!current.length) { await conn.rollback(); return fail(res, 404, 'Buku tidak ditemukan.'); }
      let status = current[0].status_ketersediaan;
      if (status !== 'dipinjam' && ['tersedia', 'rusak', 'hilang'].includes(req.body.status)) status = req.body.status;
      await conn.query('UPDATE buku SET kode_isbn = ?, judul = ?, penulis = ?, status_ketersediaan = ? WHERE id_buku = ?', [isbn, judul, penulis, status, req.params.id]);
      await conn.commit(); res.json({ pesan: 'Data buku berhasil diperbarui.' });
    } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') return fail(res, 409, 'Kode ISBN sudah digunakan.'); throw e; }
}));
app.delete('/api/buku/:id', asyncRoute(async (req, res) => {
  if (!idValid(req.params.id)) return fail(res, 400, 'ID buku tidak valid.');
  try { const [r] = await pool.query('DELETE FROM buku WHERE id_buku = ?', [req.params.id]); if (!r.affectedRows) return fail(res, 404, 'Buku tidak ditemukan.'); res.json({ pesan: 'Buku berhasil dihapus.' }); }
  catch (e) { if (e.code === 'ER_ROW_IS_REFERENCED_2') return fail(res, 409, 'Buku tidak dapat dihapus karena tercatat dalam riwayat peminjaman.'); throw e; }
}));

// Peminjaman dan riwayat
const trxSelect = `SELECT p.id_peminjaman AS id, p.id_anggota, a.nama_anggota AS nama_anggota,
 a.nomor_anggota, p.tanggal_pinjam, p.tanggal_jatuh_tempo, p.tanggal_kembali,
 p.status_transaksi AS status, (p.status_transaksi = 'dipinjam' AND p.tanggal_jatuh_tempo < CURDATE()) AS terlambat
 FROM peminjaman p JOIN anggota a ON a.id_anggota = p.id_anggota`;
app.get('/api/peminjaman', asyncRoute(async (_req, res) => {
  const [rows] = await pool.query(`${trxSelect} ORDER BY p.id_peminjaman DESC`);
  for (const t of rows) { const [books] = await pool.query('SELECT b.judul FROM detail_peminjaman d JOIN buku b ON b.id_buku = d.id_buku WHERE d.id_peminjaman = ? ORDER BY d.id_detail', [t.id]); t.buku = books.map(x => x.judul); }
  res.json(rows);
}));
app.get('/api/peminjaman/:id', asyncRoute(async (req, res) => {
  if (!idValid(req.params.id)) return fail(res, 400, 'ID transaksi tidak valid.');
  const [rows] = await pool.query(`${trxSelect} WHERE p.id_peminjaman = ?`, [req.params.id]);
  if (!rows.length) return fail(res, 404, 'Transaksi peminjaman tidak ditemukan.');
  const t = rows[0];
  const [books] = await pool.query(`SELECT b.id_buku AS id, b.judul, d.kondisi_kembali FROM detail_peminjaman d JOIN buku b ON b.id_buku = d.id_buku WHERE d.id_peminjaman = ? ORDER BY d.id_detail`, [t.id]);
  t.buku = books; res.json(t);
}));
app.post('/api/peminjaman', asyncRoute(async (req, res) => {
  const anggotaId = Number(req.body.anggota_id), bukuIds = [...new Set((Array.isArray(req.body.buku_ids) ? req.body.buku_ids : []).map(Number))];
  const pinjam = req.body.tanggal_pinjam, tempo = req.body.tanggal_jatuh_tempo;
  const errors = [];
  if (!idValid(anggotaId)) errors.push('Pilih anggota yang valid.');
  if (!tanggalValid(pinjam)) errors.push('Tanggal pinjam wajib diisi dengan benar.');
  if (!tanggalValid(tempo)) errors.push('Tanggal jatuh tempo wajib diisi dengan benar.');
  if (tanggalValid(pinjam) && tanggalValid(tempo) && tempo < pinjam) errors.push('Tanggal jatuh tempo tidak boleh lebih awal dari tanggal pinjam.');
  if (!bukuIds.length || bukuIds.some(x => !idValid(x))) errors.push('Pilih minimal satu buku.');
  if (errors.length) return fail(res, 422, 'Data peminjaman belum valid.', errors);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [a] = await conn.query('SELECT id_anggota FROM anggota WHERE id_anggota = ? FOR UPDATE', [anggotaId]);
    if (!a.length) { await conn.rollback(); return fail(res, 422, 'Anggota tidak ditemukan.'); }
    const [books] = await conn.query(`SELECT id_buku, judul, status_ketersediaan FROM buku WHERE id_buku IN (${bukuIds.map(() => '?').join(',')}) FOR UPDATE`, bukuIds);
    if (books.length !== bukuIds.length) { await conn.rollback(); return fail(res, 422, 'Satu atau lebih buku tidak ditemukan.'); }
    const unavailable = books.filter(b => b.status_ketersediaan !== 'tersedia');
    if (unavailable.length) { await conn.rollback(); return fail(res, 409, 'Ada buku yang tidak tersedia.', unavailable.map(b => `Buku "${b.judul}" tidak tersedia.`)); }
    const [p] = await conn.query('INSERT INTO peminjaman (id_anggota, tanggal_pinjam, tanggal_jatuh_tempo) VALUES (?, ?, ?)', [anggotaId, pinjam, tempo]);
    for (const id of bukuIds) {
      await conn.query('INSERT INTO detail_peminjaman (id_peminjaman, id_buku) VALUES (?, ?)', [p.insertId, id]);
      await conn.query("UPDATE buku SET status_ketersediaan = 'dipinjam' WHERE id_buku = ?", [id]);
    }
    await conn.commit(); res.status(201).json({ pesan: `Peminjaman berhasil dicatat (${bukuIds.length} buku).`, id: p.insertId });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));
app.put('/api/peminjaman/:id/kembali', asyncRoute(async (req, res) => {
  if (!idValid(req.params.id)) return fail(res, 400, 'ID transaksi tidak valid.');
  const tgl = req.body.tanggal_kembali, kondisi = req.body.kondisi || {};
  if (!tanggalValid(tgl)) return fail(res, 422, 'Tanggal kembali wajib diisi dengan benar.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [trx] = await conn.query('SELECT * FROM peminjaman WHERE id_peminjaman = ? FOR UPDATE', [req.params.id]);
    if (!trx.length) { await conn.rollback(); return fail(res, 404, 'Transaksi peminjaman tidak ditemukan.'); }
    if (trx[0].status_transaksi !== 'dipinjam') { await conn.rollback(); return fail(res, 409, 'Transaksi ini sudah dikembalikan.'); }
    if (tgl < trx[0].tanggal_pinjam) { await conn.rollback(); return fail(res, 422, 'Tanggal kembali tidak boleh lebih awal dari tanggal pinjam.'); }
    const [details] = await conn.query('SELECT id_buku FROM detail_peminjaman WHERE id_peminjaman = ? FOR UPDATE', [req.params.id]);
    if (!details.length) { await conn.rollback(); return fail(res, 409, 'Transaksi tidak memiliki detail buku.'); }
    for (const d of details) {
      const state = kondisi[d.id_buku];
      if (!['baik', 'rusak', 'hilang'].includes(state)) { await conn.rollback(); return fail(res, 422, 'Kondisi setiap buku wajib dipilih.'); }
    }
    await conn.query("UPDATE peminjaman SET tanggal_kembali = ?, status_transaksi = 'dikembalikan' WHERE id_peminjaman = ?", [tgl, req.params.id]);
    for (const d of details) {
      const state = kondisi[d.id_buku];
      await conn.query('UPDATE detail_peminjaman SET kondisi_kembali = ? WHERE id_peminjaman = ? AND id_buku = ?', [state, req.params.id, d.id_buku]);
      await conn.query('UPDATE buku SET status_ketersediaan = ? WHERE id_buku = ?', [state === 'baik' ? 'tersedia' : state, d.id_buku]);
    }
    await conn.commit(); res.json({ pesan: 'Pengembalian buku berhasil dicatat.' });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

app.use('/api', (_req, res) => fail(res, 404, 'Endpoint API tidak ditemukan.'));
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 'ER_DUP_ENTRY') return fail(res, 409, 'Data sudah terdaftar.');
  res.status(500).json({ pesan: 'Terjadi kesalahan pada server. Periksa log aplikasi.' });
});

async function start() {
  // Tunggu database siap; Compose juga memakai healthcheck.
  await pool.query('SELECT 1');
  app.listen(PORT, '0.0.0.0', () => console.log(`Server perpustakaan berjalan pada port ${PORT}`));
}
start().catch((err) => { console.error('Gagal terhubung ke database:', err.message); process.exit(1); });
