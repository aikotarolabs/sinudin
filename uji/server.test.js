const test = require('node:test'), assert = require('node:assert'), crypto = require('crypto');
const buatServer = require('./tiruan');

const acak = t => crypto.createHash('sha256').update(t).digest('hex');
const jam = t => Date.parse(t + '+07:00');

function siap(waktu = '2027-03-01T09:00:00') {
  const s = buatServer();
  s.keadaan.sekarang = jam(waktu);
  const ya = (aksi, data, token) => { const r = s.kirim(aksi, data, token); assert.ok(r.ok, `${aksi}: ${r.pesan} ${s.keadaan.galat || ''}`); return r.data; };
  const tidak = (aksi, data, token, pola) => { const r = s.kirim(aksi, data, token); assert.equal(r.ok, false, aksi + ' seharusnya ditolak'); assert.match(r.pesan, pola); return r; };
  const admin = ya('pasang', { kode: s.keadaan.prop.KODE_PASANG, username: 'admin', nama: 'Admin', sandi: acak('a') }).token;
  const orang = (username, peran, lain) => {
    ya('akun.buat', { username, nama: username, peran, sandi: acak('sementara'), ...lain }, admin);
    const t = ya('masuk', { username, sandi: acak('sementara') }).token;
    return ya('sandi.ganti', { lama: acak('sementara'), baru: acak(username) }, t).token;
  };
  return { ...s, ya, tidak, admin, orang };
}
const umum = (lain) => ({ kunci: crypto.randomUUID(), kode: '420', tanggal: '2027-03-01', pihak: 'Kepala SDN 05', perihal: 'Undangan', ...lain });

test('nomor urut per kode, format sama dengan sistem lama', () => {
  const { ya, admin } = siap();
  assert.equal(ya('surat.buat', umum(), admin).nomor, '420/01/DISDIK/2027');
  assert.equal(ya('surat.buat', umum(), admin).nomor, '420/02/DISDIK/2027');
  assert.equal(ya('surat.buat', umum({ kode: '020' }), admin).nomor, '020/01/DISDIK/2027');
  assert.equal(ya('surat.buat', { kunci: crypto.randomUUID(), kode: '420SK', tanggal: '2027-03-01', perihal: 'Panitia' }, admin).nomor, '420/01/SK/DISDIK/2027');
});

test('1.200 surat: tidak ada nomor kosong, ganda, atau meloncat', () => {
  const { ya, admin, keadaan } = siap();
  for (let i = 1; i <= 1200; i++) assert.equal(ya('surat.buat', umum(), admin).nomor, `420/0${i}/DISDIK/2027`);
  assert.equal(keadaan.buku.a.getSheetByName('Surat 2027').getLastRow(), 1201);
});

test('tombol simpan terkirim dua kali hanya membuat satu nomor', () => {
  const { ya, admin } = siap();
  const f = umum();
  assert.equal(ya('surat.buat', f, admin).nomor, ya('surat.buat', f, admin).nomor);
  assert.equal(ya('surat.daftar', { tahun: 2027 }, admin).jumlah, 1);
});

test('server sibuk menolak dengan pesan, bukan memberi nomor ganda', () => {
  const { tidak, ya, admin, keadaan } = siap();
  keadaan.terkunci = true;
  tidak('surat.buat', umum(), admin, /ramai/);
  keadaan.terkunci = false;
  assert.equal(ya('surat.buat', umum(), admin).nomor, '420/01/DISDIK/2027');
});

test('1 Januari membuka buku baru dari 01 dan mengunci buku lama tanpa pemicu', () => {
  const { ya, tidak, admin: a, keadaan, konteks } = siap('2027-12-31T23:59:00');
  assert.equal(ya('surat.buat', umum({ tanggal: '2027-12-31' }), a).nomor, '420/01/DISDIK/2027');
  tidak('surat.buat', umum({ tanggal: '2028-01-01' }), a, /belum dimulai/);
  const lama = JSON.stringify(keadaan.buku.a.getSheetByName('Surat 2027').isi);
  keadaan.sekarang = jam('2028-01-01T00:01:00');
  assert.equal(ya('surat.buat', umum({ tanggal: '2028-01-01' }), a).nomor, '420/01/DISDIK/2028');
  tidak('surat.buat', umum({ tanggal: '2027-12-31' }), a, /dikunci/);
  assert.equal(JSON.stringify(keadaan.buku.a.getSheetByName('Surat 2027').isi), lama);

  ya('tahun.buka', { tahun: 2027, alasan: 'Surat Desember tertinggal' }, a);
  assert.equal(ya('surat.buat', umum({ tanggal: '2027-12-31' }), a).nomor, '420/02/DISDIK/2027');
  keadaan.sekarang += 25 * 3600000 - 14 * 3600000;
  ya('tahun.kunci', { tahun: 2027 }, a);
  tidak('surat.buat', umum({ tanggal: '2027-12-31' }), a, /dikunci/);

  konteks.tugasHarian(); konteks.tugasHarian();
  assert.deepEqual(keadaan.salinan, ['SINUDIN - Cadangan akhir tahun 2027', 'SINUDIN - Cadangan 2028-01-01']);
});

test('buka sementara berakhir sendiri setelah 24 jam', () => {
  const { ya, konteks, keadaan, admin } = siap('2027-12-30T08:00:00');
  ya('surat.buat', umum({ tanggal: '2027-12-30' }), admin);
  keadaan.sekarang = jam('2028-01-02T08:00:00');
  keadaan.prop.BUKA_2027 = String(keadaan.sekarang + 24 * 3600000);
  assert.equal(konteks.tahunTerbuka(2027), true);
  keadaan.sekarang += 24 * 3600000 + 1;
  assert.equal(konteks.tahunTerbuka(2027), false);
});

test('cadangan mingguan menyimpan delapan terakhir', () => {
  const { konteks, keadaan } = siap();
  for (let i = 0; i < 12; i++) { konteks.tugasHarian(); keadaan.sekarang += 7 * 86400000; }
  assert.equal(keadaan.salinan.length, 8);
});

test('masa uji 2026 memakai buku dan nomor terpisah', () => {
  const { ya, admin, keadaan } = siap('2026-12-23T09:00:00');
  assert.equal(ya('surat.buat', umum({ tanggal: '2026-12-23' }), admin).nomor, 'UJI-420/01/DISDIK/2026');
  assert.equal(ya('awal', {}, admin).masaUji, true);
  assert.ok(keadaan.buku.a.getSheetByName('Uji 2026'));
  assert.equal(keadaan.buku.a.getSheetByName('Surat 2026'), null);
});

test('hak akses: tamu hanya melihat, petugas tidak mengubah, tanpa login ditolak', () => {
  const { ya, tidak, admin, orang, konteks } = siap();
  const petugas = orang('petugas', 'petugas'), tamu = orang('tamu', 'tamu', { berakhir: '2027-03-05' });
  const f = umum();
  ya('surat.buat', f, petugas);
  ya('surat.daftar', { tahun: 2027 }, tamu);
  const terbuka = ['status', 'pasang', 'masuk'];
  for (const [aksi, a] of Object.entries(konteks.AKSI)) {
    if (terbuka.includes(aksi)) continue;
    assert.ok(a.peran?.length, aksi + ' tanpa peran');
    tidak(aksi, {}, undefined, /Sesi berakhir/);
    if (!a.peran.includes('tamu')) tidak(aksi, {}, tamu, /tidak punya hak/);
    if (!a.peran.includes('petugas')) tidak(aksi, {}, petugas, /tidak punya hak/);
  }
  assert.deepEqual(Object.entries(konteks.AKSI).filter(([, a]) => a.peran?.includes('tamu')).map(([n]) => n), ['awal', 'sandi.ganti', 'surat.daftar']);
  ya('surat.status', { tahun: 2027, kunci: f.kunci, status: 'Batal', alasan: 'Salah kode' }, admin);
});

test('akun tamu berhenti berlaku setelah tanggal berakhir', () => {
  const { tidak, ya, orang, keadaan } = siap('2027-03-05T20:00:00');
  const tamu = orang('tamu', 'tamu', { berakhir: '2027-03-05' });
  ya('awal', {}, tamu);
  keadaan.sekarang = jam('2027-03-06T00:01:00');
  tidak('awal', {}, tamu, /Sesi berakhir/);
  tidak('masuk', { username: 'tamu', sandi: acak('tamu') }, null, /tidak aktif/);
});

test('salah password lima kali mengunci akun, lalu terbuka lagi', () => {
  const { tidak, ya, keadaan } = siap();
  for (let i = 0; i < 5; i++) tidak('masuk', { username: 'admin', sandi: acak('x') }, null, /salah/);
  tidak('masuk', { username: 'admin', sandi: acak('a') }, null, /Terlalu banyak/);
  keadaan.sekarang += 16 * 60000;
  ya('masuk', { username: 'admin', sandi: acak('a') });
});

test('atur ulang password dan nonaktif memutus sesi, sesi palsu dan kedaluwarsa ditolak', () => {
  const { tidak, ya, admin, orang, keadaan } = siap();
  const p = orang('petugas', 'petugas');
  ya('akun.sandi', { username: 'petugas', sandi: acak('baru') }, admin);
  tidak('awal', {}, p, /Sesi berakhir/);
  const p2 = ya('masuk', { username: 'petugas', sandi: acak('baru') }).token;
  tidak('surat.buat', umum(), p2, /Ganti password/);
  ya('akun.ubah', { username: 'petugas', nama: 'P', peran: 'petugas', aktif: 'tidak' }, admin);
  tidak('awal', {}, p2, /Sesi berakhir/);
  tidak('akun.ubah', { username: 'admin', nama: 'A', peran: 'tamu', aktif: 'ya' }, admin, /Akun sendiri/);
  const isi = Buffer.from(JSON.stringify({ u: 'admin', v: 'x', s: 9e15 })).toString('base64url');
  tidak('awal', {}, isi + '.' + admin.split('.')[1], /Sesi berakhir/);
  keadaan.sekarang += 13 * 3600000;
  tidak('awal', {}, admin, /Sesi berakhir/);
});

test('pemasangan hanya sekali dan password tidak tersimpan apa adanya', () => {
  const { tidak, keadaan } = siap();
  tidak('pasang', { kode: 'X', username: 'lain', nama: 'L', sandi: acak('l') }, null, /sudah dibuat/);
  assert.ok(!JSON.stringify(keadaan.buku.a.getSheets()).includes(acak('a')));
});

test('koreksi tercatat, nomor tetap, isian tidak wajar ditolak', () => {
  const { ya, tidak, admin } = siap();
  const f = umum();
  ya('surat.buat', f, admin);
  ya('surat.ubah', { ...f, tahun: 2027, perihal: '=HYPERLINK("x")' }, admin);
  const r = ya('surat.daftar', { tahun: 'semua', cari: 'sdn hyperlink' }, admin).baris[0];
  assert.equal(r.nomor, '420/01/DISDIK/2027');
  assert.equal(r.perihal, 'HYPERLINK("x")');
  assert.match(ya('log.daftar', {}, admin)[0].rincian, /perihal: "Undangan" menjadi/);
  tidak('surat.ubah', { ...f, tahun: 2027, tanggal: '2026-03-01' }, admin, /tetap di tahun/);
  tidak('surat.buat', umum({ tanggal: '1016-04-18' }), admin, /dikunci/);
  tidak('surat.buat', umum({ tanggal: '2027-02-30' }), admin, /tidak benar/);
  tidak('surat.buat', umum({ kode: '600' }), admin, /tidak dipakai/);
  tidak('surat.buat', umum({ pihak: ' ' }), admin, /harus diisi/);
});

test('surat batal tetap memegang nomornya', () => {
  const { ya, admin } = siap();
  const f = umum();
  ya('surat.buat', f, admin);
  ya('surat.status', { tahun: 2027, kunci: f.kunci, status: 'Batal', alasan: 'Tidak jadi' }, admin);
  assert.equal(ya('surat.buat', umum(), admin).nomor, '420/02/DISDIK/2027');
});

test('lama cuti menurut kelompok, hari libur, dan jenis', () => {
  const { ya, admin } = siap('2027-01-05T09:00:00');
  const cuti = l => ya('surat.buat', { kunci: crypto.randomUUID(), kode: '850', tanggal: '2027-01-05', pihak: 'Siti', mulai: '2027-01-08', selesai: '2027-01-11', kelompok: 'Dinas', jenis_cuti: 'Tahunan', ...l }, admin);
  const lama = () => ya('surat.daftar', { tahun: 2027 }, admin).baris.map(b => b.lama).reverse();
  cuti(); cuti({ kelompok: 'PTK' }); cuti({ jenis_cuti: 'Melahirkan' });
  ya('surat.buat', { kunci: crypto.randomUUID(), kode: '090', tanggal: '2027-01-05', pihak: 'Budi', perihal: 'Rakor', tujuan: 'Padang', mulai: '2027-01-08', selesai: '2027-01-11' }, admin);
  assert.deepEqual(lama(), [2, 3, 4, 4]);
  ya('libur.tambah', { tanggal: '2027-01-11', keterangan: 'Libur' }, admin);
  assert.deepEqual(lama(), [1, 2, 4, 4]);
  assert.equal(ya('surat.kelompok', { nama: 'siti' }, admin).kelompok, 'Dinas');
});

test('halaman daftar dan kode baru', () => {
  const { ya, tidak, admin } = siap();
  ya('kode.simpan', { baru: true, kode: '430', nama: 'Baru', jenis: 'umum', aktif: 'ya' }, admin);
  tidak('kode.simpan', { baru: true, kode: '430', nama: 'Baru', jenis: 'umum', aktif: 'ya' }, admin, /sudah ada/);
  for (let i = 0; i < 60; i++) ya('surat.buat', umum({ kode: '430' }), admin);
  const h = ya('surat.daftar', { tahun: 2027, kode: '430', hal: 2 }, admin);
  assert.deepEqual([h.jumlah, h.baris.length, h.baris.at(-1).nomor], [60, 10, '430/01/DISDIK/2027']);
});
