// Helper bersama untuk semua halaman
class GalatApi extends Error {
    constructor(pesan, errors) { super(pesan); this.errors = errors; }
}

async function api(path, opts = {}) {
    const init = { method: opts.method || 'GET', headers: {} };
    if (opts.body !== undefined) {
        init.headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(opts.body);
    }
    let res;
    try { res = await fetch('/api' + path, init); }
    catch (e) { throw new GalatApi('Tidak dapat terhubung ke server.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new GalatApi(data.pesan || 'Terjadi kesalahan pada server.', data.errors);
    return data;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmtTgl = (s) => (s ? s.split('-').reverse().join('-') : '-');

function hariIniISO(tambahHari = 0) {
    const d = new Date();
    d.setDate(d.getDate() + tambahHari);
    return d.toLocaleDateString('sv-SE'); // YYYY-MM-DD (waktu lokal)
}

function tampilPesan(tipe, isi) {
    const el = document.getElementById('pesan');
    if (!el) return;
    if (Array.isArray(isi)) {
        el.innerHTML = '<div class="alert alert-gagal" role="alert"><strong>Data belum bisa disimpan:</strong><ul>' +
            isi.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul></div>';
    } else {
        el.innerHTML = '<div class="alert alert-' + tipe + '" role="' + (tipe === 'gagal' ? 'alert' : 'status') + '">' + esc(isi) + '</div>';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function tampilGalat(e) {
    tampilPesan('gagal', e.errors && e.errors.length ? e.errors : e.message);
}

// Pesan sukses yang tetap tampil setelah pindah halaman
function setFlash(m) { sessionStorage.setItem('flash', m); }
function tampilFlash() {
    const m = sessionStorage.getItem('flash');
    if (m) { sessionStorage.removeItem('flash'); tampilPesan('sukses', m); }
}

function kosongHtml(judul, pesan, aksi = '') {
    return '<div class="kosong"><div class="kosong-ikon" aria-hidden="true">&#128214;</div><h3>' +
        esc(judul) + '</h3><p>' + esc(pesan) + '</p>' + aksi + '</div>';
}

function badgeBuku(status) {
    const m = { tersedia: ['hijau', 'Tersedia'], dipinjam: ['kuning', 'Dipinjam'], rusak: ['merah', 'Rusak'], hilang: ['merah', 'Hilang'] };
    const [warna, teks] = m[status] || ['abu', status];
    return '<span class="badge badge-' + warna + '">' + teks + '</span>';
}

function badgeTransaksi(t) {
    if (t.status === 'dikembalikan') return '<span class="badge badge-hijau">Dikembalikan</span>';
    if (t.terlambat) return '<span class="badge badge-merah">Terlambat</span>';
    return '<span class="badge badge-kuning">Dipinjam</span>';
}
