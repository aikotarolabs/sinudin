const test = require('node:test'), assert = require('node:assert'), crypto = require('crypto');
const buatServer = require('./tiruan');

const acak = t => crypto.createHash('sha256').update(t).digest('hex');
const jam = t => Date.parse(t + '+07:00');

// Akun "admin" di uji ini super admin, yang tidak boleh menerbitkan nomor. Untuk aksi itu, permintaannya dikirim sebagai admin dinas.
function denganDinas(s) {
  const { konteks: k, kirim } = s;
  s.kirim = (aksi, data, token) => {
    if (['surat.buat', 'agenda.buat', 'nomor.awal'].includes(aksi) && token && JSON.parse(Buffer.from(token.split('.')[0], 'base64url')).u === 'admin') {
      if (!k.cariAkun('subag.umum')) {
        const sibuk = s.keadaan.terkunci;
        s.keadaan.terkunci = false;
        k.denganKunci(() => k.tambah(k.tabAkun(), k.KOLOM.akun, k.akunBaru({ username: 'subag.umum', nama: 'Umum', sandi: acak('u') }, 'admin', 'tidak')));
        s.keadaan.terkunci = sibuk;
      }
      token = k.buatToken(k.cariAkun('subag.umum'));
    }
    return kirim(aksi, data, token);
  };
  return { ...s, kirimAsli: kirim };
}

function siap(waktu = '2027-03-01T09:00:00') {
  const s = denganDinas(buatServer());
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
const opdBaru = () => {
  const s = denganDinas(buatServer());
  s.keadaan.sekarang = jam('2027-03-01T09:00:00');
  const r = s.kirim('pasang', { kode: s.keadaan.prop.KODE_PASANG, username: 'admin', nama: 'Admin', sandi: acak('a'), opd: 'Dinas Kesehatan', singkatan: 'dinkes', sabtu: 'tidak' });
  assert.ok(r.ok, r.pesan);
  return { ...s, admin: r.data.token };
};

test('OPD lain: singkatan sendiri, lanjut nomor lama, tanpa isian Disdik', () => {
  const { kirim, admin } = opdBaru();
  const awal = kirim('awal', {}, admin).data;
  assert.deepEqual(awal.kop, ['PEMERINTAH KABUPATEN SOLOK SELATAN', 'DINAS KESEHATAN']);
  assert.deepEqual(awal.penerima, []);
  assert.ok(kirim('nomor.awal', { kode: '420', urut: 120 }, admin).ok);
  const f = { kunci: crypto.randomUUID(), kode: '420', tanggal: '2027-03-01', pihak: 'A', perihal: 'B' };
  assert.equal(kirim('surat.buat', f, admin).data.nomor, '420/0121/DINKES/2027');
  assert.match(kirim('nomor.awal', { kode: '420', urut: 5 }, admin).pesan, /sudah punya nomor/);
  assert.ok(kirim('profil.simpan', { opd: 'Dinas Kesehatan', singkatan: 'DKK', sabtu: 'tidak' }, admin).ok);
  assert.match(kirim('profil.simpan', { opd: 'X', singkatan: 'A/B' }, admin).pesan, /Singkatan/);
});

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

test('hak akses: tamu hanya melihat, petugas tidak mengatur, tanpa login ditolak', () => {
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
  assert.deepEqual(Object.entries(konteks.AKSI).filter(([, a]) => a.peran?.includes('tamu')).map(([n]) => n), ['awal', 'sandi.ganti', 'surat.daftar', 'naskah.isi', 'surat.berkas', 'cuti.daftar', 'cuti.sisa', 'cuti.berkas', 'agenda.daftar', 'agenda.berkas', 'buku.isi', 'buku.cek']);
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

test('koreksi surat keluar menurut kewenangan', () => {
  const { ya, tidak, admin: atas, orang } = siap();
  const adm = orang('kepala', 'admin'), budi = orang('budi', 'petugas'), fo = orang('depan', 'fo'), tamu = orang('tamu', 'tamu', { berakhir: '2027-12-31' });
  const f = umum(), k = { tahun: 2027, kunci: f.kunci };
  ya('surat.buat', f, budi);
  ya('surat.ubah', { ...f, ...k, pihak: 'Kepala SDN 06' }, budi);
  tidak('surat.ubah', { ...f, ...k }, fo, /buat sendiri/); tidak('surat.status', { ...k, status: 'Batal', alasan: 'x' }, fo, /buat sendiri/);
  tidak('surat.ubah', { ...f, ...k }, tamu, /hak/);
  ya('surat.status', { ...k, status: 'Batal', alasan: 'Salah' }, budi);
  tidak('surat.status', { ...k, status: 'Aktif', alasan: 'x' }, budi, /dipulihkan admin/);
  ya('surat.status', { ...k, status: 'Aktif', alasan: 'Jadi' }, adm);
  ya('surat.ubah', { ...f, ...k, pihak: 'Kepala SDN 07', nomor: 'X', urut: 9, dibuat_oleh: 'x' }, adm);
  const r = ya('surat.daftar', { tahun: 2027 }, atas).baris[0];
  assert.deepEqual([r.nomor, r.pihak, r.dibuat_oleh], ['420/01/DISDIK/2027', 'Kepala SDN 07', 'budi']);
  assert.match(ya('log.daftar', {}, atas)[0].rincian, /"Kepala SDN 06" menjadi "Kepala SDN 07"/);
});

test('hanya super admin yang mengatur akun admin', () => {
  const { ya, tidak, admin: atas, orang } = siap();
  const adm = orang('kepala', 'admin'); orang('kepala2', 'admin'); orang('budi', 'petugas');
  for (const peran of ['admin', 'super']) {
    tidak('akun.buat', { username: 'baru', nama: 'B', peran, sandi: acak('s') }, adm, /super admin/);
    tidak('akun.ubah', { username: 'budi', nama: 'B', peran, aktif: 'ya' }, adm, /super admin/);
  }
  for (const username of ['admin', 'kepala2']) {
    tidak('akun.sandi', { username, sandi: acak('s') }, adm, /super admin/);
    tidak('akun.ubah', { username, nama: 'B', peran: 'petugas', aktif: 'tidak' }, adm, /super admin/);
  }
  ya('akun.ubah', { username: 'budi', nama: 'Budi', peran: 'fo', aktif: 'ya' }, adm);
  ya('akun.ubah', { username: 'kepala2', nama: 'K', peran: 'petugas', aktif: 'ya' }, atas);
});

test('siapkan mengangkat admin pertama dari pemasangan lama, satu kali saja', () => {
  const { ya, admin, orang, keadaan, konteks } = siap();
  orang('kepala', 'admin');
  const isi = keadaan.buku.a.getSheetByName('Akun').isi;
  isi[1][2] = 'admin';
  assert.equal(ya('awal', {}, admin).pengguna.peran, 'admin');
  konteks.siapkan(); konteks.siapkan();
  assert.deepEqual(ya('akun.daftar', {}, admin).map(a => a.peran), ['super', 'admin']);
});

test('berkas aplikasi berkumpul di satu folder Drive, termasuk cadangan', () => {
  const { keadaan, konteks } = siap();
  keadaan.prop.FOLDER_BERKAS = 'berkas-lama';
  konteks.siapkan(); konteks.tugasHarian();
  const f = 'SINUDIN WEB APP';
  assert.deepEqual({ ...keadaan.letak }, { a: f, skrip: f, 'berkas-lama': f, 'SINUDIN - Cadangan 2027-03-01': f });
  assert.equal(keadaan.prop.FOLDER_BERKAS, 'berkas-lama');
});

test('buku terkunci: hanya super admin, riwayat lama tidak kehilangan isian', () => {
  const s = siap('2026-12-23T09:00:00'); lama(s); s.konteks.imporRiwayat();
  const adm = s.orang('kepala', 'admin');
  const baris = kode => s.ya('surat.daftar', { tahun: 2025, kode }, s.admin).baris;
  const nt = baris('800NT')[0], k = { tahun: 2025, kunci: nt.kunci };
  s.tidak('surat.ubah', { ...k, pihak: 'Andi' }, adm, /tidak dapat diubah/);
  const tanda = s.ya('buku.isi', { tahun: 2025, kode: '800NT' }, s.admin).bagian[0].tanda;
  s.ya('surat.ubah', { ...k, pihak: 'Andi' }, s.admin);
  const b = baris('800NT')[0];
  assert.deepEqual([b.pihak, b.penugas, b.tujuan, b.perihal, b.nomor, b.tanggal], ['Andi', nt.penugas, nt.tujuan, nt.perihal, nt.nomor, nt.tanggal]);
  assert.match(s.ya('log.daftar', {}, s.admin)[0].rincian, /"Budi" menjadi "Andi"/);
  assert.equal(s.ya('buku.cek', { tahun: 2025, kode: '800NT', tanda }, s.admin).sah, false);
  const cacat = baris('420').find(x => x.tanggal === '31/13/2025'), c = { tahun: 2025, kunci: cacat.kunci };
  s.ya('surat.ubah', { ...c, tanggal: '', perihal: 'Laporan akhir' }, s.admin);
  assert.equal(baris('420').find(x => x.kunci === cacat.kunci).tanggal, '31/13/2025');
  s.tidak('surat.ubah', { ...c, tanggal: '2024-12-31' }, s.admin, /tetap di tahun/);
  s.ya('surat.ubah', { ...c, tanggal: '2025-12-31' }, s.admin);
  s.tidak('surat.ubah', { tahun: 2025, kunci: baris('850')[0].kunci, selesai: '2025-01-01' }, s.admin, /lebih awal/);
});

test('selain super admin hanya mengoreksi tahun berjalan, juga saat buku dibuka sementara', () => {
  const s = siap('2026-12-23T09:00:00'); lama(s); s.konteks.imporRiwayat(); s.orang('kepala', 'admin');
  const adm0 = s.ya('masuk', { username: 'kepala', sandi: acak('kepala') }).token;
  const riwayat = { tahun: 2025, kunci: 'riwayat-2025-420-1' };
  s.tidak('surat.ubah', { ...riwayat, pihak: 'Andi', alasan: 'x' }, adm0, /tidak dapat diubah/);
  s.tidak('surat.status', { ...riwayat, status: 'Batal', alasan: 'x' }, adm0, /tidak dapat diubah/);
  s.keadaan.sekarang = jam('2027-12-31T09:00:00');
  const masukLagi = () => s.ya('masuk', { username: 'kepala', sandi: acak('kepala') }).token;
  let a = masukLagi();
  const f = umum({ tanggal: '2027-12-30' }), k = { tahun: 2027, kunci: f.kunci };
  s.ya('surat.buat', f, a); s.ya('surat.ubah', { ...f, ...k, pihak: 'Andi' }, a);
  s.keadaan.sekarang = jam('2028-01-02T09:00:00'); a = masukLagi();
  s.ya('tahun.buka', { tahun: 2027, alasan: 'Surat Desember tertinggal' }, a);
  s.ya('surat.buat', umum({ tanggal: '2027-12-31' }), a);
  s.tidak('surat.ubah', { ...f, ...k, pihak: 'Budi' }, a, /tidak dapat diubah/);
  s.tidak('surat.status', { ...k, status: 'Batal', alasan: 'x' }, a, /tidak dapat diubah/);
  assert.equal(s.ya('surat.daftar', { tahun: 2027 }, a).baris[1].pihak, 'Andi');
  s.ya('surat.ubah', { ...f, ...k, pihak: 'Budi' }, s.ya('masuk', { username: 'admin', sandi: acak('a') }).token);
});

test('surat batal tetap memegang nomornya', () => {
  const { ya, admin } = siap();
  const f = umum();
  ya('surat.buat', f, admin);
  ya('surat.status', { tahun: 2027, kunci: f.kunci, status: 'Batal', alasan: 'Tidak jadi' }, admin);
  assert.equal(ya('surat.buat', umum(), admin).nomor, '420/02/DISDIK/2027');
});

const NIP = { siti: '198501012010012001', budi: '198001012005011002', guruPppk: '199001012022212003' };
function isiPegawai(ya, admin) {
  ya('pegawai.impor', { baris: [[NIP.siti, 'Siti', 'PENGADMINISTRASI UMUM'], [NIP.budi, 'Budi', 'GURU AHLI MUDA'], [NIP.guruPppk, 'Rina', 'GURU KELAS AHLI PERTAMA']] }, admin);
}
const isiCuti = l => ({ kunci: crypto.randomUUID(), kode: '850', tanggal: '2027-03-01', nip: NIP.siti, mulai: '2027-03-08', selesai: '2027-03-10', kelompok: 'Dinas', jenis_cuti: 'Tahunan', ...l });

test('lama cuti menurut kelompok, hari libur, dan jenis', () => {
  const { ya, tidak, admin } = siap('2027-01-05T09:00:00');
  isiPegawai(ya, admin); ya('cuti.saldo', { nip: NIP.siti, tahun: 2027, awal: 12 }, admin);
  const cuti = l => ya('surat.buat', { kunci: crypto.randomUUID(), kode: '850', tanggal: '2027-01-05', nip: NIP.siti, mulai: '2027-01-08', selesai: '2027-01-11', kelompok: 'Dinas', jenis_cuti: 'Tahunan - Tidak Terencana', ...l }, admin);
  const lama = () => ya('surat.daftar', { tahun: 2027 }, admin).baris.map(b => b.lama).reverse();
  cuti(); cuti({ kelompok: 'PTK' }); cuti({ jenis_cuti: 'Melahirkan' });
  ya('surat.buat', { kunci: crypto.randomUUID(), kode: '090', tanggal: '2027-01-05', pihak: 'Budi', perihal: 'Rakor', tujuan: 'Padang', mulai: '2027-01-08', selesai: '2027-01-11' }, admin);
  assert.deepEqual(lama(), [2, 3, 4, 4]);
  const l = (t, k) => ({ tanggal: t, keterangan: k });
  ya('libur.simpan', { tambah: [l('2027-01-08', 'A'), l('2027-01-11', 'B'), l('2027-01-11', 'Ganda'), l('2027-02-01', 'C')] }, admin);
  assert.deepEqual(lama(), [0, 1, 4, 4]);
  ya('libur.simpan', { tambah: [l('2027-03-01', 'D')], hapus: ['2027-01-08', '2027-02-01'] }, admin);
  assert.deepEqual(ya('awal', {}, admin).libur.map(x => x.tanggal + x.keterangan), ['2027-01-11B', '2027-03-01D']);
  tidak('libur.simpan', {}, admin, /Belum ada/); tidak('libur.simpan', { tambah: [l('2027-02-30', 'X')] }, admin, /tidak benar/);
  assert.deepEqual(lama(), [1, 2, 4, 4]);
});

test('sisa cuti: wajib diisi, berkurang per nomor, tidak bisa lebih dari sisa', () => {
  const { ya, tidak, admin, orang } = siap();
  isiPegawai(ya, admin);
  const a = orang('petugas', 'petugas'), sisa = (t = 2027) => ya('cuti.sisa', { nip: NIP.siti, tahun: t }, a);
  tidak('surat.buat', isiCuti(), a, /Isi dulu sisa cuti awal tahun 2027 untuk Siti/);
  ya('cuti.saldo', { nip: NIP.siti, tahun: 2027, awal: 5 }, a);
  tidak('cuti.saldo', { nip: NIP.siti, tahun: 2027, awal: 12 }, a, /hanya oleh admin/);
  tidak('cuti.saldo', { nip: NIP.siti, tahun: 2027, awal: 12 }, admin, /Alasan/);
  const f = isiCuti(), r = ya('surat.buat', f, a);
  assert.deepEqual(r, { nomor: '850/01/DISDIK/2027', cuti: { tahun: 2027, lama: 3, sisa: 2 } });
  assert.deepEqual(ya('surat.buat', f, a), r, 'kirim ulang tidak memotong dua kali');
  tidak('surat.buat', isiCuti({ mulai: '2027-03-15', selesai: '2027-03-17' }), a, /tinggal 2 hari, sedangkan cuti ini 3 hari/);
  assert.equal(ya('surat.buat', isiCuti({ jenis_cuti: 'Sakit', mulai: '2027-02-01', selesai: '2027-02-10' }), a).cuti, null);
  assert.deepEqual([sisa().awal, sisa().terpakai, sisa().sisa, sisa().cuti.length], [5, 3, 2, 2]);
  tidak('surat.buat', isiCuti({ mulai: '2027-03-13', selesai: '2027-03-14' }), a, /Tidak ada hari kerja/);
  tidak('surat.buat', isiCuti({ mulai: '2027-12-30', selesai: '2028-01-03' }), a, /dua nomor/);
  tidak('surat.buat', isiCuti({ nip: '111111111111111111' }), a, /tidak ada di data pegawai/);
  ya('surat.status', { tahun: 2027, kunci: f.kunci, status: 'Batal', alasan: 'Tidak jadi' }, a);
  assert.equal(sisa().sisa, 5);
  const g = isiCuti({ mulai: '2027-03-22', selesai: '2027-03-25' }); ya('surat.buat', g, a);
  tidak('surat.status', { tahun: 2027, kunci: f.kunci, status: 'Aktif', alasan: 'Jadi' }, admin, /tinggal 1 hari/);
  tidak('cuti.saldo', { nip: NIP.siti, tahun: 2027, awal: 3, alasan: 'x' }, admin, /sudah dipakai 4 hari/);
  assert.deepEqual(ya('cuti.daftar', { tahun: 2027 }, a).baris.map(b => [b.nama, b.sisa]), [['Siti', 1], ['Budi', null], ['Rina', null]]);
  assert.equal(ya('cuti.daftar', { tahun: 2027, belum: 'belum' }, a).jumlah, 2);
  assert.equal(ya('surat.daftar', { tahun: 2027, cari: NIP.siti }, a).jumlah, 3);
});

test('tenggat cuti tahunan H-7, tidak terencana hari H, dan koreksi sebelum mulai', () => {
  const { ya, tidak, admin, orang, keadaan } = siap();
  isiPegawai(ya, admin); ya('cuti.saldo', { nip: NIP.siti, tahun: 2027, awal: 12 }, admin);
  const a = orang('petugas', 'petugas'), dadakan = { jenis_cuti: 'Tahunan - Tidak Terencana', mulai: '2027-03-01', selesai: '2027-03-01' };
  tidak('surat.buat', isiCuti({ mulai: '2027-03-07' }), a, /7 hari sebelum mulai/);
  tidak('surat.buat', isiCuti({ ...dadakan, mulai: '2027-02-26' }), a, /hari pertama cuti/);
  ya('surat.buat', isiCuti(dadakan), a);
  const f = isiCuti(), ubah = l => ({ ...f, tahun: 2027, ...l }); ya('surat.buat', f, a);
  keadaan.sekarang = jam('2027-03-07T20:00:00'); const b = ya('masuk', { username: 'petugas', sandi: acak('petugas') }).token;
  ya('surat.ubah', ubah({ selesai: '2027-03-12' }), b);
  tidak('surat.ubah', ubah({ selesai: '2027-03-31' }), b, /tinggal 11 hari/);
  tidak('surat.ubah', ubah({ mulai: '2027-03-07', selesai: '2027-03-12' }), b, /7 hari sebelum/);
  assert.equal(ya('cuti.sisa', { nip: NIP.siti, tahun: 2027 }, b).sisa, 6);
  keadaan.sekarang = jam('2027-03-08T07:00:00');
  tidak('surat.ubah', ubah({ selesai: '2027-03-09' }), b, /sudah dimulai/);
  tidak('surat.ubah', ubah({ selesai: '2027-03-12', jenis_cuti: 'Sakit' }), b, /sudah dimulai/);
  tidak('surat.status', { tahun: 2027, kunci: f.kunci, status: 'Batal', alasan: 'x' }, b, /hanya oleh admin/);
  ya('surat.ubah', ubah({ selesai: '2027-03-12', tanggal: '2027-03-02' }), b);
  const c = ya('masuk', { username: 'admin', sandi: acak('a') }).token; ya('surat.ubah', ubah({ selesai: '2027-03-09' }), c);
  assert.equal(ya('cuti.sisa', { nip: NIP.siti, tahun: 2027 }, c).sisa, 9);
});

test('sisa lebih dari 12 hari perlu dasar, bukti, dan tidak melebihi catatan tahun lalu', () => {
  const { ya, tidak, admin, keadaan } = siap('2027-11-01T09:00:00');
  isiPegawai(ya, admin);
  const pdf = Buffer.from('%PDF-1.4 bukti').toString('base64'), d = { nip: NIP.siti, tahun: 2027 }, lalu = 'Sisa cuti tahun lalu';
  tidak('cuti.saldo', { ...d, awal: 25 }, admin, /0 sampai 24/); tidak('cuti.saldo', { ...d, awal: '1.5' }, admin, /0 sampai 24/);
  tidak('cuti.saldo', { ...d, awal: 15 }, admin, /Pilih dasar/);
  tidak('cuti.saldo', { ...d, awal: 19, dasar: lalu, isi: pdf }, admin, /paling banyak 18/);
  tidak('cuti.saldo', { ...d, awal: 15, dasar: lalu }, admin, /Lampirkan dokumen/);
  ya('cuti.saldo', { ...d, awal: 15, dasar: lalu, isi: pdf }, admin);
  assert.equal(ya('cuti.berkas', d, admin).isi, pdf);
  ya('surat.buat', isiCuti({ tanggal: '2027-11-01', mulai: '2027-11-08', selesai: '2027-11-24' }), admin);
  assert.equal(ya('cuti.sisa', d, admin).sisa, 2);
  keadaan.sekarang = jam('2028-01-03T09:00:00'); const a = ya('masuk', { username: 'admin', sandi: acak('a') }).token;
  tidak('cuti.saldo', { ...d, tahun: 2028, awal: 18, dasar: lalu, isi: pdf }, a, /sisa cuti 2027 Siti hanya 2 hari.*paling banyak 14/);
  ya('cuti.saldo', { ...d, tahun: 2028, awal: 14, dasar: lalu, isi: pdf }, a);
  const b = ya('cuti.sisa', { ...d, tahun: 2028 }, a); assert.deepEqual([b.sisa, b.sisaLalu], [14, 2]);
  ya('cuti.saldo', { ...d, tahun: 2028, awal: 12, alasan: 'Bukti tidak sah' }, a); tidak('cuti.berkas', { ...d, tahun: 2028 }, a, /belum diunggah/);
});

test('data pegawai diperbarui tanpa mengubah data cuti', () => {
  const { ya, tidak, admin, orang } = siap();
  isiPegawai(ya, admin); ya('cuti.saldo', { nip: NIP.siti, tahun: 2027, awal: 12 }, admin);
  const f = isiCuti(); ya('surat.buat', f, admin);
  const baru = { baris: [[NIP.siti, 'Siti Aminah, S.Pd', 'ANALIS'], ['200001012026011009', 'Doni', '']] };
  assert.deepEqual(ya('pegawai.impor', { ...baru, periksa: true }, admin), { jumlah: 2, baru: 1, nama: [[NIP.siti, 'Siti', 'Siti Aminah, S.Pd']], nonaktif: [[NIP.budi, 'Budi'], [NIP.guruPppk, 'Rina']] });
  assert.equal(ya('pegawai.daftar', {}, admin).length, 3);
  ya('pegawai.impor', baru, admin);
  assert.deepEqual(ya('pegawai.daftar', {}, admin).map(x => x[1] + ':' + x[3]), ['Siti Aminah, S.Pd:ya', 'Doni:ya', 'Budi:tidak', 'Rina:tidak']);
  const k = ya('cuti.sisa', { nip: NIP.siti, tahun: 2027 }, admin); assert.deepEqual([k.nama, k.sisa, k.kelompok], ['Siti Aminah, S.Pd', 9, 'Dinas']);
  ya('surat.ubah', { ...f, tahun: 2027, selesai: '2027-03-11' }, admin);
  assert.equal(ya('surat.daftar', { tahun: 2027 }, admin).baris[0].pihak, 'Siti');
  tidak('surat.buat', isiCuti({ nip: NIP.budi }), admin, /tidak aktif/);
  tidak('pegawai.impor', { baris: [[NIP.siti, 'A'], [NIP.siti, 'B']] }, admin, /dua kali/);
  ya('pegawai.simpan', { nip: NIP.budi, nama: 'Budi', jabatan: 'GURU', aktif: 'ya' }, admin); tidak('pegawai.simpan', { nip: NIP.budi, nama: 'Budi', aktif: 'ya', baru: true }, admin, /sudah ada/);
  assert.equal(ya('cuti.sisa', { nip: NIP.budi, tahun: 2027 }, admin).kelompok, 'PTK');
  assert.match(ya('cuti.sisa', { nip: NIP.guruPppk, tahun: 2027 }, admin).ingat[0], /Pasal 10/);
  assert.equal(ya('cuti.sisa', { nip: NIP.budi, tahun: 2027 }, admin).ingat.length, 0);
  assert.match(ya('cuti.sisa', { nip: '200001012026011009', tahun: 2026 }, admin).ingat[0], /diangkat 01\/2026/);
  tidak('pegawai.simpan', {}, orang('petugas', 'petugas'), /tidak punya hak/);
});

test('sisa cuti masa uji tidak terbawa ke tahun resmi', () => {
  const s = siap('2026-12-23T08:00:00'), { ya, admin } = s;
  isiPegawai(ya, admin); ya('cuti.saldo', { nip: NIP.siti, tahun: 2027, awal: 12 }, admin);
  assert.deepEqual(ya('surat.buat', isiCuti({ tanggal: '2026-12-23', mulai: '2027-01-04', selesai: '2027-01-08' }), admin), { nomor: 'UJI-850/01/DISDIK/2026', cuti: { tahun: 2027, lama: 5, sisa: 7 } });
  s.keadaan.sekarang = jam('2027-01-01T09:00:00'); const a = ya('masuk', { username: 'admin', sandi: acak('a') }).token;
  const k = ya('cuti.sisa', { nip: NIP.siti, tahun: 2027 }, a); assert.deepEqual([k.awal, k.terpakai], [null, 0]);
  s.keadaan.sekarang = jam('2026-12-23T09:00:00'); s.konteks.hapusUji(); assert.equal(s.keadaan.buku.a.getSheetByName('Uji Saldo Cuti'), null);
});

test('halaman daftar dan kode baru', () => {
  const { ya, tidak, admin } = siap();
  ya('kode.simpan', { baru: true, kode: '430', nama: 'Baru', jenis: 'umum', aktif: 'ya' }, admin);
  tidak('kode.simpan', { baru: true, kode: '430', nama: 'Baru', jenis: 'umum', aktif: 'ya' }, admin, /sudah ada/);
  for (let i = 0; i < 60; i++) ya('surat.buat', umum({ kode: '430' }), admin);
  const h = ya('surat.daftar', { tahun: 2027, kode: '430', hal: 2 }, admin);
  assert.deepEqual([h.jumlah, h.baris.length, h.baris.at(-1).nomor], [60, 10, '430/01/DISDIK/2027']);
  const per = n => { const r = ya('surat.daftar', { tahun: 2027, kode: '430', hal: 1, per: n }, admin); return [r.perHalaman, r.baris.length]; };
  assert.deepEqual([per(25), per('75'), per(100000)], [[25, 25], [75, 60], [50, 50]]);
});

const masuk = lain => ({ kunci: crypto.randomUUID(), diterima: '2027-03-01', tanggal: '2027-02-26', nomor: '000/12/SETDA', asal: 'Sekretariat Daerah', perihal: 'Undangan rapat', ...lain });
const pdf = t => Buffer.from('%PDF-1.4 ' + t).toString('base64');

test('surat masuk: agenda urut, disposisi, dan scan oleh front office', () => {
  const { ya, tidak, admin, orang, keadaan } = siap();
  const fo = orang('depan', 'fo');
  const a = masuk();
  assert.equal(ya('agenda.buat', a, fo).agenda, '01');
  assert.equal(ya('agenda.buat', a, fo).agenda, '01');
  for (let i = 2; i <= 101; i++) assert.equal(ya('agenda.buat', masuk({ nomor: '' }), fo).agenda, '0' + i);
  const k = { tahun: 2027, kunci: a.kunci };
  assert.equal(ya('agenda.daftar', { tahun: 2027, belum: 'disposisi' }, fo).jumlah, 101);
  ya('agenda.disposisi', { ...k, disposisi: ['Kabid SD', 'Kabid SMP', 'Kabid SD', ''] }, fo);
  assert.equal(ya('agenda.daftar', { tahun: 2027, belum: 'disposisi' }, fo).jumlah, 100);
  assert.equal(ya('agenda.daftar', { tahun: 2027, cari: 'setda smp' }, admin).baris[0].disposisi, 'Kabid SD; Kabid SMP');
  tidak('agenda.berkas', k, fo, /belum diunggah/);
  tidak('agenda.unggah', { ...k, isi: Buffer.from('<html>').toString('base64') }, fo, /PDF/);
  tidak('agenda.unggah', { ...k, isi: Buffer.concat([Buffer.from('%PDF'), Buffer.alloc(1048576)]).toString('base64') }, fo, /1 MB/);
  ya('agenda.unggah', { ...k, isi: pdf('satu') }, fo);
  ya('agenda.unggah', { ...k, isi: pdf('dua') }, fo);
  assert.equal(Object.keys(keadaan.berkas).length, 1);
  assert.equal(ya('agenda.berkas', k, admin).isi, pdf('dua'));
  assert.equal(ya('agenda.daftar', { tahun: 2027, belum: 'berkas' }, fo).jumlah, 100);
  assert.equal(ya('agenda.daftar', { tahun: 2027, cari: 'setda' }, fo).baris[0].berkas, 'ya');
});

test('surat masuk: hak setiap peran', () => {
  const { ya, tidak, admin, orang } = siap();
  const fo = orang('depan', 'fo'), petugas = orang('budi', 'petugas'), tamu = orang('tamu', 'tamu', { berakhir: '2027-12-31' });
  const a = masuk();
  ya('agenda.buat', a, fo);
  const k = { tahun: 2027, kunci: a.kunci };
  for (const t of [petugas, tamu]) {
    assert.equal(ya('agenda.daftar', { tahun: 2027 }, t).jumlah, 1);
    for (const aksi of ['agenda.buat', 'agenda.ubah', 'agenda.disposisi', 'agenda.unggah', 'agenda.status']) tidak(aksi, { ...a, ...k }, t, /hak/);
  }
  for (const aksi of ['penerima.tambah', 'akun.daftar', 'tahun.buka']) tidak(aksi, {}, fo, /hak/);
  assert.equal(ya('surat.buat', umum(), fo).nomor, '420/01/DISDIK/2027');
  tidak('agenda.berkas', k, '', /masuk lagi/);
  ya('agenda.ubah', { ...a, ...k, asal: 'Setda' }, fo);
  ya('agenda.status', { ...k, status: 'Batal', alasan: 'Salah alamat' }, admin);
  assert.equal(ya('agenda.buat', masuk(), fo).agenda, '02');
  ya('penerima.tambah', { nama: 'Kepala Dinas' }, admin);
  tidak('penerima.tambah', { nama: 'kepala dinas' }, admin, /sudah ada/);
  tidak('penerima.ubah', { nama: 'Kabid SD', baru: 'KABID SMP' }, admin, /sudah ada/); tidak('penerima.ubah', { nama: 'Kabid SD', baru: 'X' }, fo, /hak/);
  ya('penerima.ubah', { nama: 'Kepala Dinas', baru: 'Kadis' }, admin); ya('penerima.ubah', { nama: 'Kadis', baru: 'Kepala Dinas' }, admin);
  ya('penerima.hapus', { nama: 'Sekdis' }, admin);
  assert.ok(ya('awal', {}, fo).penerima.includes('Kepala Dinas') && !ya('awal', {}, fo).penerima.includes('Sekdis'));
});

test('surat masuk: ganti tahun, disposisi menyusul, dan tanggal tidak wajar', () => {
  let { ya, tidak, admin: a, keadaan, orang } = siap('2027-12-31T10:00:00');
  orang('kepala', 'admin');
  const m = masuk({ diterima: '2027-12-31', tanggal: '2027-12-30' });
  ya('agenda.buat', m, a);
  tidak('agenda.buat', masuk({ diterima: '2028-01-01' }), a, /belum terjadi/);
  tidak('agenda.buat', masuk({ diterima: '2027-12-30', tanggal: '2027-12-31' }), a, /lebih akhir/);
  keadaan.sekarang = jam('2028-01-03T08:00:00');
  a = ya('masuk', { username: 'admin', sandi: acak('a') }).token;
  const k = { tahun: 2027, kunci: m.kunci };
  assert.equal(ya('agenda.buat', masuk({ diterima: '2028-01-03', tanggal: '2027-12-30' }), a).agenda, '01');
  ya('agenda.disposisi', { ...k, disposisi: ['Sekdis'] }, a);
  ya('agenda.unggah', { ...k, isi: pdf('susulan') }, a);
  const kepala = ya('masuk', { username: 'kepala', sandi: acak('kepala') }).token;
  tidak('agenda.ubah', { ...m, ...k }, kepala, /tidak dapat diubah/); tidak('agenda.status', { ...k, status: 'Batal', alasan: 'x' }, kepala, /tidak dapat diubah/);
  ya('agenda.ubah', { ...m, ...k, perihal: 'Dibetulkan' }, a);
  keadaan.sekarang = jam('2029-01-03T08:00:00');
  a = ya('masuk', { username: 'admin', sandi: acak('a') }).token;
  tidak('agenda.disposisi', { ...k, disposisi: ['Kabid SD'] }, ya('masuk', { username: 'kepala', sandi: acak('kepala') }).token, /dikunci/);
  ya('agenda.disposisi', { ...k, disposisi: ['Kabid SD'] }, a);
});

const hariLama = t => new Date(t + 'T00:00:00+07:00');
function lama(s) {
  const H = ['Timestamp', 'Email Address', 'TANGGAL SURAT', 'PENERIMA', 'PERIHAL', 'NOMOR SURAT'];
  const w = new Date('2025-01-03T10:00:00+07:00');
  s.sheetLama('L420', 'Form Responses 1', [H, [w, 'fo@x', hariLama('2025-01-03'), 'Kepala SDN', '=Undangan', '420/01/DISDIK/2025'],
    ['', '', '', '', '', ''], [w, 'fo@x', '31/13/2025', 'Kepala SMP', 'Laporan', '420/02/DISDIK/2024']]);
  s.sheetLama('L850', 'Form Responses 1', [['Email Address', 'TANGGAL SURAT', 'NAMA LENGKAP', 'TANGGAL MULAI', 'TANGGAL SELESAI', 'KODE', 'TAHUN', 'NOMOR SURAT'],
    ['sd@x', hariLama('2025-01-02'), 'Siti', hariLama('2025-01-02'), hariLama('2025-02-04'), '850', '2025', '850/01/DISDIK/2025']]);
  s.sheetLama('LNT', '800-NT', [['TANGGAL SURAT', 'YANG DITUGASKAN', 'YANG MENUGASKAN', 'TEMPAT', 'PERIHAL', 'NOMOR SURAT'],
    [hariLama('2025-01-12'), 'Budi', 'Kepala Dinas', 'Bank', 'Koordinasi', '800/01/NT/DISDIK/2025']]);
  s.konteks.SUMBER = { 2025: { 420: ['L420'], 850: ['L850'], '800NT': ['LNT', '800-NT'] } };
}

test('impor riwayat: jumlah dan urutan sama, tahun salah tulis dibetulkan, data lain apa adanya', () => {
  const s = siap('2026-12-23T09:00:00'); lama(s);
  s.konteks.imporRiwayat(); s.konteks.imporRiwayat();
  const r = s.ya('surat.daftar', { tahun: 2025 }, s.admin);
  assert.equal(r.jumlah, 4);
  const b = Object.fromEntries(r.baris.map(x => [x.kode + x.urut, x]));
  assert.deepEqual([b['4202'].nomor, b['4202'].nomor_asli, b['4202'].tanggal], ['420/02/DISDIK/2025', '420/02/DISDIK/2024', '31/13/2025']);
  assert.deepEqual([b['4201'].tanggal, b['4201'].perihal, b['4201'].dibuat_oleh], ['2025-01-03', 'Undangan', 'fo@x']);
  assert.deepEqual([b['8501'].mulai, b['8501'].selesai, b['8501'].lama], ['2025-01-02', '2025-02-04', '']);
  assert.equal(b['800NT1'].penugas, 'Kepala Dinas');
  assert.deepEqual(s.ya('awal', {}, s.admin).tahun.map(t => [t.tahun, t.terkunci]), [[2026, false], [2025, true]]);
});

test('impor berhenti tanpa menulis apa pun bila urutan meloncat', () => {
  const s = siap('2026-12-23T09:00:00'); lama(s);
  s.keadaan.buku.L420.getSheets()[0].isi[3][5] = '420/03/DISDIK/2025';
  assert.throws(() => s.konteks.imporRiwayat(), /bukan urutan ke-2/);
  assert.equal(s.keadaan.buku.a.getSheetByName('Surat 2025'), null);
});

test('surat masuk lama: arsip dipasangkan hanya bila pasti, sisanya tidak hilang', () => {
  const s = siap('2027-01-01T00:30:00');
  const w = new Date('2026-01-08T10:00:00+07:00'), t = hariLama('2026-01-07');
  s.sheetLama('M1', 'F', [['Timestamp', 'Email Address', 'TANGGAL SURAT', 'ASAL SURAT', 'PERIHAL', 'NOMOR URUT'],
    [w, 'fo@x', t, 'BPKD', 'SKPP', '01'], [w, 'fo@x', t, 'SMAN 3', 'Undangan', '02'], [w, 'fo@x', t, 'Setda', 'Rapat', '03']]);
  s.sheetLama('M2', 'F', [['TANGGAL SURAT', 'NOMOR LENGKAP SURAT', 'ASAL SURAT', 'PERIHAL', 'DISPOSISI KEPADA', 'UPLOAD SCAN SURAT'],
    [t, '9/A', 'bpkd', 'Pembayaran', 'Sekdis', 'https://drive.google.com/open?id=abcdefghijklmnopqrstuvwxyz12345'],
    [t, '9/B', 'Setda', 'x', 'Sekdis', ''], [t, '9/C', 'y', 'Rapat', 'Sekdis', ''], [t, '9/D', 'Lain', 'Lain', 'Sekdis', '']]);
  s.berkasBaru('abcdefghijklmnopqrstuvwxyz12345', { getBytes: () => Buffer.from('foto'), getContentType: () => 'image/jpeg' });
  s.konteks.SUMBER = {}; s.konteks.SUMBER_MASUK = { 2026: ['M1', 'M2'] };
  s.konteks.tugasHarian();
  const r = s.ya('agenda.daftar', { tahun: 2026 }, s.admin).baris.reverse().map(b => [b.agenda, b.nomor, b.berkas, b.diterima]);
  assert.deepEqual(r, [['ARSIP-01', '9/B', '', '2026-01-07'], ['ARSIP-02', '9/C', '', '2026-01-07'], ['ARSIP-03', '9/D', '', '2026-01-07'],
    ['01', '9/A', 'ya', '2026-01-08'], ['02', '', '', '2026-01-08'], ['03', '', '', '2026-01-08']]);
  assert.equal(Object.keys(s.keadaan.berkas).length, 2, 'berkas lama tetap ada, salinannya masuk folder SINUDIN');
  assert.match(Object.keys(s.keadaan.berkas)[1], /Surat masuk 2026\/Surat masuk 01/);
});

test('buku rekap: tanda QR hanya untuk buku terkunci dan batal bila isi berubah', () => {
  const s = siap('2027-12-31T09:00:00'); const { ya, tidak } = s; let { admin } = s;
  const lagi = () => ya('masuk', { username: 'admin', sandi: acak('a') }).token;
  ya('surat.buat', umum({ tanggal: '2027-12-30' }), admin); ya('surat.buat', umum({ tanggal: '2027-12-30', pihak: 'Kedua' }), admin);
  let b = ya('buku.isi', { tahun: 2027 }, admin);
  assert.deepEqual([b.terkunci, b.bagian.length, b.bagian[0].tanda], [false, 1, '']);
  assert.equal(ya('buku.cek', { tahun: 2027, kode: '420', tanda: '' }, admin).sah, false);
  s.keadaan.sekarang = jam('2028-01-02T09:00:00'); admin = s.admin = lagi();
  b = ya('buku.isi', { tahun: 2027, kode: '420' }, admin);
  assert.deepEqual([b.dikunci, b.bagian[0].baris.map(x => x[2])], ['2028-01-01 00:00:00', ['Kepala SDN 05', 'Kedua']]);
  const cek = { tahun: 2027, kode: '420', tanda: b.bagian[0].tanda };
  ya('akun.buat', { username: 'periksa', nama: 'P', peran: 'tamu', sandi: acak('s'), berakhir: '2028-12-31' }, admin);
  const tamu = ya('sandi.ganti', { lama: acak('s'), baru: acak('p') }, ya('masuk', { username: 'periksa', sandi: acak('s') }).token).token;
  assert.equal(ya('buku.cek', cek, tamu).sah, true);
  assert.equal(ya('buku.cek', { ...cek, tanda: 'x'.repeat(20) }, admin).sah, false);
  tidak('buku.cek', cek, '', /Sesi/); tidak('buku.cek', { ...cek, kode: '900' }, admin, /tidak ditemukan/); tidak('buku.isi', { tahun: 2020 }, admin, /tidak ada/);
  ya('tahun.buka', { tahun: 2027, alasan: 'Tertinggal' }, admin);
  ya('surat.buat', umum({ tanggal: '2027-12-31' }), admin);
  s.keadaan.sekarang += 3600000; ya('tahun.kunci', { tahun: 2027 }, admin);
  assert.equal(ya('buku.cek', cek, admin).sah, false);
  assert.equal(ya('buku.isi', { tahun: 2027 }, admin).dikunci, '2028-01-02 10:00:00');
  ya('kop.simpan', { baris: ['PEMKAB', 'DINAS', ''] }, admin); assert.deepEqual(ya('awal', {}, admin).kop, ['PEMKAB', 'DINAS']);
  tidak('kop.simpan', { baris: ['A'] }, admin, /minimal/);
});

test('Desember menyiapkan buku tahun depan tanpa menampilkannya', () => {
  const s = siap('2026-12-23T00:10:00');
  s.konteks.tugasHarian();
  assert.ok(s.keadaan.buku.a.getSheetByName('Surat 2027') && s.keadaan.buku.a.getSheetByName('Masuk 2027'));
  assert.deepEqual(s.ya('awal', {}, s.admin).tahun.map(t => t.tahun), [2026]);
  s.keadaan.sekarang = jam('2027-01-01T00:01:00');
  assert.equal(s.ya('surat.buat', umum({ tanggal: '2027-01-01' }), s.ya('masuk', { username: 'admin', sandi: acak('a') }).token).nomor, '420/01/DISDIK/2027');
});

const suratBaru = (s, lain, token) => { const f = umum(lain); s.ya('surat.buat', f, token || s.admin); return { tahun: Number(f.tanggal.slice(0, 4)), kunci: f.kunci }; };

test('berkas surat keluar: unggah, ganti, ambil, dan penyaring', () => {
  const s = siap(), { ya, tidak, admin, keadaan } = s;
  const petugas = s.orang('budi', 'petugas'), tamu = s.orang('tamu', 'tamu', { berakhir: '2027-12-31' });
  const a = suratBaru(s), b = suratBaru(s);
  tidak('surat.berkas', a, tamu, /belum diunggah/); tidak('surat.unggah', { ...a, isi: pdf('x') }, tamu, /hak/);
  tidak('surat.unggah', { ...a, isi: Buffer.from('<html>').toString('base64') }, petugas, /PDF/);
  ya('surat.unggah', { ...a, isi: pdf('satu') }, petugas); ya('surat.unggah', { ...a, isi: pdf('dua') }, petugas);
  assert.deepEqual(Object.keys(keadaan.berkas).map(k => k.split('#')[0]), ['SINUDIN WEB APP/SINUDIN - Berkas Surat/Surat keluar 2027/420/420-01-DISDIK-2027.pdf']);
  assert.equal(ya('surat.berkas', a, tamu).isi, pdf('dua'));
  assert.deepEqual(ya('surat.daftar', { tahun: 2027 }, tamu).baris.map(x => x.berkas), ['', 'ya']);
  assert.deepEqual(ya('surat.daftar', { tahun: 2027, belum: 'berkas' }, tamu).baris.map(x => x.kunci), [b.kunci]);
  ya('surat.status', { ...b, status: 'Batal', alasan: 'x' }, admin); tidak('surat.unggah', { ...b, isi: pdf('x') }, petugas, /dibatalkan/);
  assert.equal(ya('surat.daftar', { tahun: 2027, belum: 'berkas' }, tamu).jumlah, 0);
});

test('berkas SK besar dikirim per potongan, tahan kirim ulang, dan isinya utuh', () => {
  const s = siap(), { ya, tidak, admin, keadaan } = s, MB = 1048576;
  const isi = Buffer.concat([Buffer.from('%PDF'), crypto.randomBytes(5 * MB)]), total = isi.length;
  const kirim = (k, dari, lain) => ['surat.unggahBesar', { ...k, dari, total, isi: isi.subarray(dari, dari + 2 * MB).toString('base64'), ...lain }, admin];
  const sk = suratBaru(s, { kode: '420SK' }), biasa = suratBaru(s);
  tidak(...kirim(biasa, 0), /Hanya SK/); tidak(...kirim(sk, 2 * MB), /Unggah ulang/); tidak(...kirim(sk, 0, { total: 101 * MB }), /100 MB/);
  tidak(...kirim(sk, 5), /tidak terbaca/); tidak(...kirim(sk, 0, { isi: pdf('pendek') }), /tidak lengkap/);
  assert.equal(ya(...kirim(sk, 0)).selesai, false); ya(...kirim(sk, 2 * MB)); ya(...kirim(sk, 2 * MB));
  assert.equal(ya(...kirim(sk, 4 * MB)).selesai, true); assert.equal(ya(...kirim(sk, 4 * MB)).selesai, true);
  assert.equal(Object.keys(keadaan.berkas).length, 1);
  const potong = [];
  for (let dari = 0, u = 1; dari < u;) { const r = ya('surat.berkas', { ...sk, dari }, admin); u = r.ukuran; const b = Buffer.from(r.isi, 'base64'); potong.push(b); dari += b.length; }
  assert.ok(Buffer.concat(potong).equals(isi));
});

test('pelepasan berkas: hanya dua tahun ke belakang, data surat tetap ada', () => {
  const s = siap('2027-12-01T09:00:00'), { ya, tidak, keadaan } = s;
  const a = suratBaru(s, { tanggal: '2027-12-01' }), m = masuk({ diterima: '2027-12-01', tanggal: '2027-12-01' });
  ya('surat.unggah', { ...a, isi: pdf('a') }, s.admin); ya('agenda.buat', m, s.admin); ya('agenda.unggah', { tahun: 2027, kunci: m.kunci, isi: pdf('m') }, s.admin);
  const lepas = { tahun: 2027, ketik: '2027', tersimpan: true };
  const pada = w => { keadaan.sekarang = jam(w); return ya('masuk', { username: 'admin', sandi: acak('a') }).token; };
  let t = pada('2028-06-01T09:00:00');
  ya('surat.unggah', { ...a, isi: pdf('susulan') }, t); tidak('berkas.lepas', lepas, t, /dua tahun/);
  t = pada('2029-01-02T09:00:00');
  tidak('surat.unggah', { ...a, isi: pdf('x') }, t, /dikunci/);
  const r = ya('berkas.ringkas', {}, t).tahun[0];
  assert.deepEqual([r.tahun, r.ada, r.dilepas, r.boleh, r.folder.length], [2027, 2, 0, true, 2]);
  tidak('berkas.lepas', { ...lepas, ketik: '2028' }, t, /ketik tahunnya/); tidak('berkas.lepas', { ...lepas, tersimpan: false }, t, /salinan/);
  assert.equal(ya('berkas.lepas', lepas, t).jumlah, 2);
  assert.deepEqual([Object.keys(keadaan.berkas).length, Object.keys(keadaan.prop).filter(k => k.includes('_2027')).length], [0, 0]);
  const b = ya('surat.daftar', { tahun: 2027 }, t).baris[0];
  assert.deepEqual([b.berkas, b.pihak], ['dilepas', 'Kepala SDN 05']); tidak('surat.berkas', a, t, /diarsipkan di luar/);
  assert.equal(ya('berkas.ringkas', {}, t).tahun[0].dilepas, 2);
});

test('berkas surat keluar lama: disalin sekali, unggahan terakhir dipakai, lalu ditautkan setelah impor', () => {
  const s = siap('2026-12-23T09:00:00');
  const H = ['Email Address', 'TANGGAL SURAT', 'PENERIMA', 'PERIHAL', 'NOMOR SURAT'], t = hariLama('2026-01-07');
  s.sheetLama('N420', 'F', [H, [, t, 'SDN 1', 'Undangan', '420/01/DISDIK/2026'], [, t, 'SDN 2', 'Laporan', '420/02/DISDIK/2026'], [, t, 'SDN 3', 'Lain', '420/03/DISDIK/2026']]);
  s.sheetLama('NSK', 'F', [['Email Address', 'TANGGAL SK', 'TENTANG', 'NOMOR SURAT'], [, t, 'Panitia', '420/01/SK/DISDIK/2026']]);
  const id = n => n.padEnd(28, 'x'), url = n => 'https://drive.google.com/open?id=' + id(n);
  for (const n of ['satuLama', 'satuBaru', 'dua', 'sk']) s.berkasBaru(id(n), { nama: n + '.PDF', getBytes: () => Buffer.from(n), getContentType: () => 'application/pdf' });
  s.sheetLama('A420', 'F', [['Timestamp', 'Email Address', 'TANGGAL SURAT', 'NOMOR URUT SURAT', 'UPLOAD SCAN SURAT'],
    [t, 'fo@x', t, '01', url('satuLama')], [t, 'fo@x', t, '02', url('dua')], [t, 'fo@x', t, '01', url('satuBaru')], [t, 'fo@x', t, '3a', url('rusak')], [t, 'fo@x', t, '03', url('hilang')]]);
  s.sheetLama('ASK', 'F', [['Email Address', 'TANGGAL SK', 'NOMOR URUT SK', 'UPLOAD SCAN SK'], ['fo@x', t, '01', url('sk')]]);
  s.konteks.SUMBER = { 2026: { 420: ['N420'], '420SK': ['NSK'] } }; s.konteks.SUMBER_BERKAS = { 2026: { 420: 'A420', '420SK': 'ASK' } };
  const asli = s.konteks.DriveApp.getFileById;
  s.konteks.DriveApp.getFileById = x => { if (x === id('hilang')) throw new Error('tidak ada'); return asli(x); };
  s.konteks.berkasLama(); s.konteks.berkasLama();
  const salinan = () => Object.keys(s.keadaan.berkas).filter(k => k.includes('/')).map(k => k.replace(/.*Surat keluar/, ''));
  assert.deepEqual(salinan(), [' 2026/420/420-01.pdf', ' 2026/420/420-02.pdf', ' 2026/420SK/420SK-01.pdf']);
  assert.equal(s.keadaan.buku.a.getSheetByName('Surat 2026'), null, 'nomor 2026 belum diimpor sebelum tahunnya selesai');
  s.keadaan.sekarang = jam('2027-01-01T00:30:00'); s.konteks.tugasHarian(); s.konteks.tugasHarian();
  const a = s.ya('masuk', { username: 'admin', sandi: acak('a') }).token;
  const b = s.ya('surat.daftar', { tahun: 2026 }, a).baris;
  assert.deepEqual(b.map(x => [x.kode + x.urut, x.berkas]).sort(), [['4201', 'ya'], ['4202', 'ya'], ['4203', ''], ['420SK1', 'ya']]);
  const satu = b.find(x => x.kode + x.urut === '4201');
  assert.equal(Buffer.from(s.ya('surat.berkas', { tahun: 2026, kunci: satu.kunci }, a).isi, 'base64').toString(), 'satuBaru');
  assert.equal(salinan().length, 3);
});

test('hapus data uji: hanya buku uji dan berkasnya, setelah dicadangkan', () => {
  const s = siap('2026-12-23T09:00:00'); lama(s); s.konteks.imporRiwayat();
  const k = umum({ tanggal: '2026-12-23' }); s.ya('surat.buat', k, s.admin);
  s.ya('surat.unggah', { tahun: 2026, kunci: k.kunci, isi: Buffer.from('%PDF-1.4 uji').toString('base64') }, s.admin);
  assert.equal(Object.keys(s.keadaan.berkas).length, 1);
  s.konteks.hapusUji();
  assert.equal(Object.keys(s.keadaan.berkas).length, 0);
  assert.match(s.keadaan.salinan.join(), /sebelum hapus data uji/);
  assert.equal(s.ya('surat.daftar', { tahun: 2026 }, s.admin).jumlah, 0);
  assert.equal(s.ya('surat.daftar', { tahun: 2025 }, s.admin).jumlah, 4);
  assert.equal(s.ya('surat.buat', umum({ tanggal: '2026-12-23' }), s.admin).nomor, 'UJI-420/01/DISDIK/2026');
  s.keadaan.sekarang = jam('2027-01-02T09:00:00'); assert.throws(() => s.konteks.hapusUji(), /Masa uji sudah selesai/);
});

test('data 2026 sementara: diperbarui berulang, tidak bisa dikoreksi, lalu final di tahun baru tanpa ganda', () => {
  const s = siap('2026-12-22T21:00:00');
  const w = (d, j = '10:00:00') => new Date(`2026-${d}T${j}+07:00`), t = hariLama('2026-01-07');
  const id = n => n.padEnd(28, 'x'), url = n => 'https://drive.google.com/open?id=' + id(n);
  for (const n of ['satu', 'satuBaru', 'dua', 'masuk']) s.berkasBaru(id(n), { nama: n + '.pdf', getBytes: () => Buffer.from(n), getContentType: () => 'application/pdf' });
  const isi = b => s.keadaan.buku[b].getSheets()[0].isi;
  s.sheetLama('N420', 'F', [['Timestamp', 'TANGGAL SURAT', 'PENERIMA', 'PERIHAL', 'NOMOR SURAT'],
    [w('01-07'), t, 'SDN 1', 'Undangan', '420/01/DISDIK/2026'], [w('12-20'), t, 'SDN 2', 'Laporan', '420/02/DISDIK/2026'], [w('12-21'), t, 'SDN 3', 'Salah', '420/03/DISDIK/2026']]);
  s.sheetLama('N900', 'F', [['Timestamp', 'TANGGAL SURAT', 'PENERIMA', 'PERIHAL', 'NOMOR SURAT'], [w('02-01'), t, 'Bank', 'SPP', '900/01/DISDIK/2026']]);
  s.sheetLama('A420', 'F', [['TANGGAL SURAT', 'NOMOR URUT SURAT', 'UPLOAD SCAN SURAT'], [t, '01', url('satu')]]);
  s.sheetLama('M1', 'F', [['Timestamp', 'TANGGAL SURAT', 'ASAL SURAT', 'PERIHAL', 'NOMOR URUT'], [w('01-08'), t, 'BPKD', 'SKPP', '01']]);
  s.sheetLama('M2', 'F', [['TANGGAL SURAT', 'NOMOR LENGKAP SURAT', 'ASAL SURAT', 'PERIHAL', 'DISPOSISI KEPADA', 'UPLOAD SCAN SURAT'], [t, '9/A', 'BPKD', 'SKPP', 'Sekdis', url('masuk')]]);
  Object.assign(s.konteks, { SUMBER: { 2026: { 420: ['N420'], 900: ['N900'] } }, SUMBER_MASUK: { 2026: ['M1', 'M2'] }, SUMBER_BERKAS: { 2026: { 420: 'A420' } } });
  let a = s.admin;
  const adm = s.orang('kepala', 'admin');
  const uji = umum({ tanggal: '2026-12-22' }); s.ya('surat.buat', uji, a);
  s.konteks.tugasHarian(); s.konteks.tugasHarian();
  const daftar = () => s.ya('surat.daftar', { tahun: 2026 }, a).baris;
  assert.deepEqual(daftar().map(b => [b.nomor, b.berkas, b.sementara]), [['UJI-420/01/DISDIK/2026', '', false], ['420/03/DISDIK/2026', '', true],
    ['420/02/DISDIK/2026', '', true], ['900/01/DISDIK/2026', '', true], ['420/01/DISDIK/2026', 'ya', true]]);
  const surat = { tahun: 2026, kunci: 'riwayat-2026-420-2' }, masukan = { tahun: 2026, kunci: 'riwayat-masuk-2026-01' }, scan = Buffer.from('%PDF-1.4').toString('base64');
  s.tidak('surat.ubah', { ...surat, tanggal: '2026-01-07', pihak: 'X', perihal: 'Y' }, adm, /tidak dapat diubah/);
  s.tidak('surat.status', { ...surat, status: 'Batal', alasan: 'x' }, adm, /tidak dapat diubah/);
  s.tidak('surat.unggah', { ...surat, isi: scan }, adm, /tidak dapat diubah/);
  s.tidak('agenda.disposisi', { ...masukan, disposisi: ['Kabid SD'] }, adm, /tidak dapat diubah/);
  s.tidak('agenda.unggah', { ...masukan, isi: scan }, adm, /tidak dapat diubah/);
  s.ya('surat.ubah', { ...uji, tahun: 2026, perihal: 'Percobaan' }, a);
  const buku = s.ya('buku.isi', { tahun: 2026 }, a);
  assert.deepEqual([buku.terkunci, buku.bagian.map(b => b.jumlah)], [false, [3, 1]]);
  const salinan = () => Object.keys(s.keadaan.berkas).filter(k => k.includes('/')).length;
  assert.equal(salinan(), 2, 'satu scan surat keluar dan satu surat masuk, tidak disalin ulang');

  // Koreksi super admin tidak hilang saat data ditimpa lagi, termasuk arsip surat masuk yang nomornya bergeser.
  const satu = { tahun: 2026, kunci: 'riwayat-2026-900-1' };
  s.ya('surat.ubah', { ...satu, pihak: 'Bank Nagari' }, a);
  isi('M2').push([t, '9/Z', 'Lain', 'Lain', 'Sekdis', '']); s.konteks.tugasHarian();
  const arsip = () => s.ya('agenda.daftar', { tahun: 2026 }, a).baris.filter(b => b.agenda.startsWith('ARSIP')).map(b => [b.agenda, b.nomor, b.disposisi]);
  s.ya('agenda.disposisi', { tahun: 2026, kunci: s.ya('agenda.daftar', { tahun: 2026 }, a).baris.find(b => b.nomor === '9/Z').kunci, disposisi: ['Kabid SD'] }, a);
  s.konteks.tugasHarian();
  assert.deepEqual(arsip(), [['ARSIP-01', '9/Z', 'Kabid SD']]);

  // Sheet lama masih berubah: baris terakhir dihapus, isi dikoreksi, scan baru; lalu sempat rusak.
  isi('N420').pop(); isi('N420')[2][2] = 'SDN 2 Sangir'; isi('A420').push([t, '02', url('dua')], [t, '01', url('satuBaru')]);
  s.konteks.tugasHarian();
  assert.deepEqual(daftar().slice(1).map(b => [b.nomor, b.pihak, b.berkas]), [['420/02/DISDIK/2026', 'SDN 2 Sangir', 'ya'], ['900/01/DISDIK/2026', 'Bank Nagari', ''], ['420/01/DISDIK/2026', 'SDN 1', 'ya']]);
  isi('N420').push([w('12-31'), t, 'SDN 9', 'Akhir', '#NUM!']); s.konteks.tugasHarian();
  assert.equal(daftar().length, 4, 'salinan sebelumnya tetap ada');

  s.keadaan.sekarang = jam('2027-01-01T00:30:00');
  a = s.ya('masuk', { username: 'admin', sandi: acak('a') }).token;
  assert.equal(s.ya('buku.isi', { tahun: 2026 }, a).terkunci, false, 'QR belum terbit sebelum final');
  assert.throws(() => s.konteks.tugasHarian(), /bukan urutan ke-3/);
  isi('N420')[3][4] = '420/03/DISDIK/2026'; s.konteks.tugasHarian();
  assert.deepEqual(daftar().map(b => [b.nomor, b.sementara]), [['420/03/DISDIK/2026', false], ['420/02/DISDIK/2026', false], ['900/01/DISDIK/2026', false], ['420/01/DISDIK/2026', false]]);
  assert.equal(Buffer.from(s.ya('surat.berkas', { tahun: 2026, kunci: 'riwayat-2026-420-1' }, a).isi, 'base64').toString(), 'satuBaru');
  assert.deepEqual([s.ya('agenda.daftar', { tahun: 2026 }, a).jumlah, arsip()], [2, [['ARSIP-01', '9/Z', 'Kabid SD']]]);
  assert.equal(daftar().find(b => b.kunci === satu.kunci).pihak, 'Bank Nagari');
  assert.equal(s.ya('buku.isi', { tahun: 2026 }, a).terkunci, true);
  isi('N420')[2][2] = 'Diubah setelah final'; s.konteks.tugasHarian();
  assert.equal(daftar().find(b => b.kunci === surat.kunci).pihak, 'SDN 2 Sangir', 'data final tidak ditimpa lagi');
  assert.equal(s.ya('surat.buat', umum({ tanggal: '2027-01-01' }), a).nomor, '420/01/DISDIK/2027');
});

/* ---------- Tulis surat, pengaturan naskah, akun bidang ---------- */

const naskah = (v = {}) => ({ t: { nama: 'Surat Dinas', isian: [], isi: '{{nomor}}' }, v: { hal: 'Undangan', ...v }, s: { nama: 'Kepala' }, k: ['PEMKAB', 'DINAS'], p: {} });

test('tulis surat: nomor dan isi terbit bersama, kirim ulang tidak menggandakan', () => {
  const { ya, tidak, admin, orang, keadaan } = siap();
  const a = orang('sekretariat', 'petugas'), b = orang('smp', 'petugas');
  const f = umum({ naskah: naskah() }), kunci = { tahun: 2027, kunci: f.kunci };
  assert.equal(ya('surat.buat', f, a).nomor, '420/01/DISDIK/2027');
  assert.equal(ya('surat.buat', f, a).nomor, '420/01/DISDIK/2027');
  assert.equal(ya('surat.daftar', { tahun: 2027 }, a).baris[0].naskah, 'Surat Dinas');
  assert.equal(ya('naskah.isi', kunci, b).v.hal, 'Undangan');
  // Orang lain tidak dapat menimpa isi lewat kunci yang sama.
  ya('surat.buat', { ...f, naskah: naskah({ hal: 'Palsu' }) }, b); assert.equal(ya('naskah.isi', kunci, a).v.hal, 'Undangan');
  tidak('surat.ubah', { ...f, ...kunci, naskah: naskah({ hal: 'Palsu' }) }, b, /buat sendiri/);
  // Terputus setelah nomor terbit: percobaan berikutnya melengkapi isinya.
  const lembar = keadaan.buku.a.getSheetByName('Naskah 2027'); lembar.isi.length = 1;
  ya('surat.buat', f, a); assert.equal(ya('naskah.isi', kunci, a).v.hal, 'Undangan');
  ya('surat.ubah', { ...f, ...kunci, perihal: 'Rapat', naskah: naskah({ hal: 'Rapat', sifat: 'Rahasia' }) }, a);
  assert.equal(ya('naskah.isi', kunci, admin).v.hal, 'Rapat'); assert.equal(lembar.isi.length, 2);
  tidak('naskah.isi', kunci, b, /bersifat rahasia/);
  tidak('surat.buat', umum({ naskah: naskah({ hal: 'x'.repeat(46000) }) }), a, /terlalu panjang/);
  assert.equal(ya('surat.daftar', { tahun: 2027 }, a).jumlah, 1, 'nomor tidak terpakai bila isi ditolak');
  // Nomor yang dibuat tanpa isi dapat ditulis menyusul.
  const g = umum(); ya('surat.buat', g, a); tidak('naskah.isi', { tahun: 2027, kunci: g.kunci }, a, /tidak ditemukan/);
  ya('surat.ubah', { ...g, tahun: 2027, naskah: naskah() }, a); assert.equal(ya('naskah.isi', { tahun: 2027, kunci: g.kunci }, a).v.hal, 'Undangan');
});

test('template, penandatangan, dan gambar kop diatur admin', () => {
  const { ya, tidak, admin, orang } = siap();
  const t = { kelompok: 'Khusus', isi: '# {{judul}}', isian: [{ id: 'judul', label: 'Judul', jenis: 'teks' }] };
  ya('template.simpan', { id: 'surat-uji', nama: 'Surat uji', aktif: 'ya', template: t }, admin);
  ya('template.simpan', { id: 'surat-uji', nama: 'Surat uji 2', aktif: 'ya', template: t }, admin);
  const daftar = ya('awal', {}, admin).naskah.template; assert.equal(daftar.length, 1); assert.equal(daftar[0].nama, 'Surat uji 2'); assert.equal(daftar[0].isian[0].id, 'judul');
  tidak('template.simpan', { id: 'x1', nama: 'X', aktif: 'ya', template: { isi: 'a', isian: [t.isian[0], t.isian[0]] } }, admin, /dua kali/);
  tidak('template.simpan', { id: 'x1', nama: 'X', aktif: 'ya', template: { isi: '', isian: [] } }, admin, /harus diisi/);
  ya('template.hapus', { id: 'surat-uji' }, admin); assert.deepEqual(ya('awal', {}, admin).naskah.template, []);
  ya('penandatangan.simpan', { id: 'p1', jabatan: 'a.n. Kepala Dinas\n=Sekretaris', nama: 'Contoh', pangkat: 'Pembina', nip: '1', kop: 'opd', aktif: 'ya' }, admin);
  assert.equal(ya('awal', {}, admin).naskah.penandatangan[0].jabatan, 'a.n. Kepala Dinas\nSekretaris');
  ya('gambar.simpan', { nama: 'lambang', isi: 'data:image/png;base64,AAAA' }, admin); assert.equal(ya('awal', {}, admin).naskah.gambar.lambang, 'data:image/png;base64,AAAA');
  tidak('gambar.simpan', { nama: 'logo', isi: 'data:image/svg+xml;base64,AAAA' }, admin, /berupa gambar/);
  ya('gambar.simpan', { nama: 'lambang', isi: '' }, admin); assert.deepEqual(ya('awal', {}, admin).naskah.gambar, {});
  tidak('template.simpan', {}, orang('smp', 'petugas'), /tidak punya hak/);
});

test('pola nomor dan kode bertingkat diatur per OPD, nomor lama tidak berubah', () => {
  const { ya, tidak, admin } = siap();
  ya('surat.buat', umum(), admin);
  const profil = { opd: 'Dinas Pendidikan', singkatan: 'DISDIK', sabtu: 'ya' };
  ya('profil.simpan', { ...profil, nomor: '{kode}/{urut:3}/{akhiran}/{opd}/{bulan}/{tahun}', tempat: 'Padang Aro' }, admin);
  ya('kode.simpan', { kode: '400.3.5', nama: 'Kurikulum', jenis: 'umum', aktif: 'ya', baru: true }, admin);
  assert.equal(ya('surat.buat', umum(), admin).nomor, '420/002/DISDIK/III/2027');
  assert.equal(ya('surat.buat', umum({ kode: '400.3.5' }), admin).nomor, '400.3.5/001/DISDIK/III/2027');
  assert.equal(ya('surat.buat', umum({ kode: '420SK' }), admin).nomor, '420/001/SK/DISDIK/III/2027');
  assert.equal(ya('surat.daftar', { tahun: 2027 }, admin).baris.at(-1).nomor, '420/01/DISDIK/2027');
  tidak('profil.simpan', { ...profil, nomor: '{kode}/{urut}/{tahun}' }, admin, /{akhiran}/);
  tidak('profil.simpan', { ...profil, nomor: '{kode}/{urut}/{akhiran}/{tahun}/{lain}' }, admin, /Pola nomor/);
  ya('profil.simpan', profil, admin); assert.equal(ya('awal', {}, admin).profil.nomor, '{kode}/{urut:3}/{akhiran}/{opd}/{bulan}/{tahun}');
});

test('akun lama pindah ke bidang: hak atas surat lamanya ikut, akun lama berhenti', () => {
  const { ya, tidak, admin, orang } = siap();
  const lama = orang('subag.peg', 'petugas'), lain = orang('budi', 'petugas'), f = umum(), g = umum();
  ya('surat.buat', f, lama); ya('surat.buat', g, lain);
  tidak('akun.pindah', { username: 'subag.peg', bidang: 'x y', nama: 'S', sandi: acak('b') }, admin, /Nama bidang/);
  ya('surat.ubah', { ...f, tahun: 2027, perihal: 'Tetap jalan' }, lama);
  ya('akun.pindah', { username: 'subag.peg', bidang: 'sekretariat', nama: 'Sekretariat', sandi: acak('b') }, admin);
  tidak('surat.daftar', { tahun: 2027 }, lama, /Sesi berakhir/); tidak('masuk', { username: 'subag.peg', sandi: acak('subag.peg') }, undefined, /tidak aktif/);
  tidak('akun.buat', { username: 'subag.peg', nama: 'X', peran: 'petugas', sandi: acak('x') }, admin, /sudah dipakai/);
  let baru = ya('masuk', { username: 'sekretariat', sandi: acak('b') }).token; baru = ya('sandi.ganti', { lama: acak('b'), baru: acak('c') }, baru).token;
  ya('surat.ubah', { ...f, tahun: 2027, perihal: 'Diubah bidang' }, baru); tidak('surat.ubah', { ...g, tahun: 2027, perihal: 'Z' }, baru, /buat sendiri/);
  // Akun kedua digabung ke bidang yang sudah ada, setelah dikonfirmasi.
  assert.equal(ya('akun.pindah', { username: 'budi', bidang: 'sekretariat' }, admin).ada, true); ya('surat.daftar', { tahun: 2027 }, lain);
  ya('akun.pindah', { username: 'budi', bidang: 'sekretariat', gabung: true }, admin);
  ya('surat.ubah', { ...g, tahun: 2027, perihal: 'Digabung' }, baru); assert.deepEqual(ya('awal', {}, baru).pengguna.lama, ['subag.peg', 'budi']);
  assert.equal(ya('surat.daftar', { tahun: 2027 }, admin).baris.at(-1).dibuat_oleh, 'subag.peg', 'riwayat pembuat tidak diubah');
  // Super admin memindahkan akunnya sendiri dan tetap masuk.
  const t = ya('akun.pindah', { username: 'admin', bidang: 'pengelola', nama: 'Pengelola', sandi: acak('p') }, admin).token;
  assert.equal(ya('awal', {}, t).pengguna.peran, 'super'); tidak('awal', {}, admin, /Sesi berakhir/);
});

test('hapus akun: suratnya tetap, akun sendiri ditolak', () => {
  const { ya, tidak, admin, orang } = siap();
  const budi = orang('budi', 'petugas'); ya('surat.buat', umum(), budi);
  tidak('akun.hapus', { username: 'admin' }, admin, /Akun sendiri/);
  ya('akun.buat', { username: 'pelayanan', nama: 'P', peran: 'fo', sandi: acak('p') }, admin);
  ya('akun.hapus', { username: 'pelayanan' }, admin); // dibuat dan dihapus terpisah dari subag.umum
  assert.ok(!ya('akun.daftar', {}, admin).some(a => a.username === 'pelayanan'));
  ya('akun.hapus', { username: 'budi' }, admin);
  tidak('surat.daftar', { tahun: 2027 }, budi, /Sesi berakhir/);
  assert.ok(!ya('akun.daftar', {}, admin).some(a => a.username === 'budi'));
  assert.equal(ya('surat.daftar', { tahun: 2027 }, admin).baris.at(-1).dibuat_oleh, 'budi');
  // Nama yang sudah diwariskan lewat pindah akun tidak bisa dipakai ulang.
  orang('lama', 'petugas'); ya('akun.pindah', { username: 'lama', bidang: 'umum', nama: 'U', sandi: acak('u') }, admin);
  ya('akun.hapus', { username: 'lama' }, admin);
  tidak('akun.buat', { username: 'lama', nama: 'X', peran: 'petugas', sandi: acak('x') }, admin, /sudah dipakai/);
});

test('password awal bisa dilihat lagi sampai pemiliknya membuat password sendiri', () => {
  const { ya, admin, orang, keadaan } = siap();
  const dinas = orang('subag.umum', 'admin');
  const awal = (nama, token = admin) => ya('akun.daftar', {}, token).find(a => a.username === nama).sandi_awal;
  ya('akun.buat', { username: 'sd', nama: 'SD', peran: 'petugas', sandi: acak('x'), sandi_awal: 'abcdefghjk' }, dinas);
  assert.equal(awal('sd', dinas), 'abcdefghjk');
  const t = ya('masuk', { username: 'sd', sandi: acak('x') }).token;
  ya('sandi.ganti', { lama: acak('x'), baru: acak('y') }, t);
  assert.equal(awal('sd'), ''); assert.ok(!JSON.stringify(keadaan.buku.a.getSheetByName('Akun').isi).includes('abcdefghjk'));
  ya('akun.sandi', { username: 'sd', sandi: acak('z'), sandi_awal: 'bbbbbbbbbb' }, dinas); assert.equal(awal('sd'), 'bbbbbbbbbb');
  ya('akun.sandi', { username: 'subag.umum', sandi: acak('z'), sandi_awal: 'cccccccccc' }, admin);
  assert.equal(awal('subag.umum'), 'cccccccccc');
  const dinas2 = ya('sandi.ganti', { lama: acak('z'), baru: acak('w') }, ya('masuk', { username: 'subag.umum', sandi: acak('z') }).token).token;
  ya('akun.buat', { username: 'admin2', nama: 'A', peran: 'admin', sandi: acak('q'), sandi_awal: 'dddddddddd' }, admin);
  assert.equal(awal('admin2', dinas2), ''); // password akun admin hanya untuk super admin
});

const baku = () => ({ 'subag.umum': { sandi: acak('u'), sandi_awal: 'umumumumum' }, pelayanan: { sandi: acak('p'), sandi_awal: 'pelapelape' } });
const duaOpd = () => {
  const s = siap();
  const di = (opd, aksi, data, token) => JSON.parse(s.konteks.doPost({ postData: { contents: JSON.stringify({ aksi, data, token, opd }) } }));
  const yaDi = (...a) => { const r = di(...a); assert.ok(r.ok, `${a[1]}: ${r.pesan} ${s.keadaan.galat || ''}`); return r.data; };
  const masukDi = (opd, username, sandi) => yaDi(opd, 'sandi.ganti', { lama: acak(sandi), baru: acak('baru') }, yaDi(opd, 'masuk', { username, sandi: acak(sandi) }).token).token;
  return { ...s, di, yaDi, masukDi };
};
const DINKES = () => ({ opd: 'Dinas Kesehatan', singkatan: 'dinkes', sabtu: 'tidak', baku: baku() });

test('tambah OPD: dua akun langsung ada, data dan sesi terpisah dari Disdik', () => {
  const { keadaan, ya, yaDi, di, masukDi, admin, orang } = duaOpd();
  const disdik = orang('subag.umum', 'admin');
  ya('surat.buat', umum(), disdik);
  const isiA = () => JSON.stringify(keadaan.buku.a.getSheets().filter(l => l.nama !== 'Log').map(l => [l.nama, l.isi]));
  const propA = () => JSON.stringify(Object.entries(keadaan.prop).filter(([k]) => !/^(OPD_|DAFTAR_OPD)/.test(k)));
  const sheet = isiA(), prop = propA();
  assert.equal(di('disdik', 'opd.buat', DINKES(), disdik).jenis, 'HAK');
  assert.equal(yaDi('disdik', 'opd.buat', DINKES(), admin).opd, 'dinkes');
  assert.equal(isiA(), sheet); assert.equal(propA(), prop, 'properti Disdik tidak berubah');

  assert.deepEqual(yaDi('dinkes', 'akun.daftar', {}, admin).map(a => [a.username, a.peran, a.sandi_awal]), [['subag.umum', 'admin', 'umumumumum'], ['pelayanan', 'fo', 'pelapelape']]);
  const dinkes = masukDi('dinkes', 'subag.umum', 'u'), awal = yaDi('dinkes', 'awal', {}, dinkes);
  assert.equal(awal.profil.singkatan, 'DINKES'); assert.deepEqual(awal.penerima, []); assert.equal(awal.kop[1], 'DINAS KESEHATAN'); assert.equal(awal.opd, undefined);
  assert.equal(yaDi('dinkes', 'surat.buat', umum(), dinkes).nomor, '420/01/DINKES/2027');
  assert.equal(ya('surat.buat', umum(), disdik).nomor, '420/02/DISDIK/2027');
  // Sesi satu OPD ditolak di OPD lain, sesi super admin berlaku di semuanya.
  assert.equal(di('dinkes', 'surat.daftar', { tahun: 2027 }, disdik).jenis, 'SESI');
  assert.equal(di('disdik', 'surat.daftar', { tahun: 2027 }, dinkes).jenis, 'SESI');
  assert.equal(yaDi('dinkes', 'surat.daftar', { tahun: 2027 }, admin).jumlah, 1);
  assert.deepEqual(yaDi('dinkes', 'opd.daftar', {}, admin).map(x => [x.opd, x.nama, x.keluar, x.masuk]), [['disdik', 'Dinas Pendidikan', 2, 0], ['dinkes', 'Dinas Kesehatan', 1, 0]]);
  assert.equal(di('dinkes', 'opd.hapus', { opd: 'dinkes' }, dinkes).jenis, 'HAK');
  assert.equal(di('dinkes', 'akun.buat', { username: 'bos', nama: 'B', peran: 'super', sandi: acak('b') }, admin).ok, false);
  assert.equal(di('entah', 'status').jenis, 'OPD');
  // Ganti password super admin dari OPD lain tetap mengubah akunnya yang satu.
  const baru = yaDi('dinkes', 'sandi.ganti', { lama: acak('a'), baru: acak('a2') }, admin).token;
  yaDi('disdik', 'awal', {}, baru); yaDi('dinkes', 'awal', {}, baru);
});

test('tambah OPD: singkatan ganda ditolak, hapus hanya bila belum ada surat, tugas harian tiap OPD', () => {
  const { keadaan, konteks, yaDi, di, masukDi, admin } = duaOpd();
  assert.match(di('disdik', 'opd.buat', { ...DINKES(), singkatan: 'DISDIK' }, admin).pesan, /sudah dipakai/);
  yaDi('disdik', 'opd.buat', DINKES(), admin); assert.match(di('disdik', 'opd.buat', DINKES(), admin).pesan, /sudah dipakai/);
  yaDi('disdik', 'opd.hapus', { opd: 'dinkes' }, admin);
  assert.ok(!Object.keys(keadaan.prop).some(k => k.startsWith('OPD_dinkes_'))); assert.equal(di('dinkes', 'awal', {}, admin).jenis, 'OPD');
  assert.equal(di('disdik', 'opd.hapus', { opd: 'disdik' }, admin).ok, false);
  yaDi('disdik', 'opd.buat', DINKES(), admin);
  konteks.tugasHarian(); konteks.siapkan();
  const buku = keadaan.buku[keadaan.prop.OPD_dinkes_SHEET_ID];
  assert.ok(buku.getSheetByName('Surat 2027')); assert.ok(keadaan.prop.OPD_dinkes_CADANGAN_MINGGU); assert.ok(keadaan.prop.CADANGAN_MINGGU);
  yaDi('dinkes', 'surat.buat', umum(), masukDi('dinkes', 'subag.umum', 'u'));
  assert.match(di('disdik', 'opd.hapus', { opd: 'dinkes' }, admin).pesan, /sudah punya surat/);
});

test('super admin mengatur tanpa menerbitkan nomor, akun baku perannya tetap', () => {
  const { kirimAsli, ya, tidak, admin, orang } = siap();
  const dinas = orang('subag.umum', 'admin'), fo = orang('pelayanan', 'fo');
  for (const aksi of ['surat.buat', 'agenda.buat', 'nomor.awal', 'nomor.awalHapus', 'pegawai.hapus']) assert.equal(kirimAsli(aksi, umum(), admin).jenis, 'HAK', aksi);
  const f = umum(); ya('surat.buat', f, dinas); ya('surat.ubah', { ...f, tahun: 2027, pihak: 'Dikoreksi' }, admin);
  ya('kop.simpan', { baris: ['A', 'B'] }, admin);

  tidak('akun.buat', { username: 'amd.udin', nama: 'X', peran: 'petugas', sandi: acak('x') }, dinas, /akun baku/);
  tidak('akun.ubah', { username: 'pelayanan', nama: 'P', peran: 'petugas', aktif: 'ya' }, dinas, /akun baku/);
  tidak('akun.pindah', { username: 'pelayanan', bidang: 'depan', nama: 'P', sandi: acak('x') }, dinas, /tidak dapat diganti/);
  const baru = ya('akun.pindah', { username: 'admin', bidang: 'amd.udin', nama: 'Udin', sandi: acak('n') }, admin).token;
  assert.equal(ya('awal', {}, baru).pengguna.peran, 'super');

  const gambar = nama => ({ nama, isi: 'data:image/png;base64,AAAA' });
  tidak('gambar.simpan', gambar('lambang'), dinas, /super admin/); ya('gambar.simpan', gambar('lambang'), baru); ya('gambar.simpan', gambar('logo'), dinas);
  for (const t of [dinas, fo]) tidak('kode.hapus', { kode: '420' }, t, t === fo ? /hak/ : /sudah punya surat/);
});

test('pemasangan baru membuat ketiga akun baku', () => {
  const s = buatServer();
  s.keadaan.sekarang = jam('2027-03-01T09:00:00');
  const r = s.kirim('pasang', { kode: s.keadaan.prop.KODE_PASANG, username: 'amd.udin', nama: 'Udin', sandi: acak('a'), baku: { ...baku(), penyusup: { sandi: acak('x') } } });
  assert.ok(r.ok, r.pesan);
  assert.deepEqual(s.kirim('akun.daftar', {}, r.data.token).data.map(a => [a.username, a.peran]), [['amd.udin', 'super'], ['subag.umum', 'admin'], ['pelayanan', 'fo']]);
  const t = s.kirim('masuk', { username: 'pelayanan', sandi: acak('p') }).data.token;
  assert.equal(s.kirim('surat.daftar', { tahun: 2027 }, t).jenis, 'GANTI_SANDI');
});

test('hapus kode, pegawai, dan nomor lama hanya bila belum terpakai', () => {
  const { ya, tidak, admin, orang, konteks } = siap();
  const dinas = orang('subag.umum', 'admin');
  ya('nomor.awal', { kode: '420', urut: 120 }, dinas); ya('nomor.awal', { kode: '020', urut: 7 }, dinas);
  ya('nomor.awalHapus', { kode: '420' }, dinas); tidak('nomor.awalHapus', { kode: '420' }, dinas, /tidak ditemukan/);
  assert.equal(ya('surat.buat', umum(), dinas).nomor, '420/01/DISDIK/2027');
  assert.equal(ya('surat.buat', umum({ kode: '020' }), dinas).nomor, '020/08/DISDIK/2027');
  tidak('nomor.awalHapus', { kode: '020' }, dinas, /sudah punya nomor/);

  tidak('kode.hapus', { kode: '420' }, dinas, /sudah punya surat/);
  ya('nomor.awal', { kode: '900', urut: 5 }, dinas); ya('kode.hapus', { kode: '900' }, admin);
  const awal = ya('awal', {}, dinas); assert.ok(!awal.kode.some(k => k.kode === '900')); assert.equal(awal.awal['900'], undefined);

  const [a, b] = ['198501012010012001', '198001012005011002'];
  for (const nip of [a, b]) ya('pegawai.simpan', { nip, nama: 'P' + nip, aktif: 'ya', baru: true }, dinas);
  ya('cuti.saldo', { nip: a, tahun: 2027, awal: 12 }, dinas);
  tidak('pegawai.hapus', { nip: a }, dinas, /punya catatan cuti/); ya('pegawai.hapus', { nip: b }, dinas);
  assert.deepEqual(ya('pegawai.daftar', {}, dinas).map(x => x[0]), [a]);
});

test('siapkan melupakan akun lama super admin tanpa menyentuh surat dan akun lain', () => {
  const { ya, admin, orang, konteks } = siap();
  const dinas = orang('subag.umum', 'admin'), f = umum(); orang('sekre', 'petugas');
  ya('surat.buat', f, dinas); ya('surat.ubah', { ...f, tahun: 2027, pihak: 'Dikoreksi' }, admin);
  ya('akun.pindah', { username: 'sekre', bidang: 'sekretariat', nama: 'S', sandi: acak('s') }, dinas);
  const baru = ya('akun.pindah', { username: 'admin', bidang: 'amd.udin', nama: 'Udin', sandi: acak('n') }, admin).token;
  konteks.siapkan(); konteks.siapkan();
  const akun = ya('akun.daftar', {}, baru);
  assert.ok(!akun.some(a => a.username === 'admin')); assert.deepEqual(akun.find(a => a.username === 'amd.udin').lama, []); assert.deepEqual(akun.find(a => a.username === 'sekretariat').lama, ['sekre']);
  assert.deepEqual(ya('log.daftar', {}, baru).filter(l => l.aksi === 'Pindahkan akun').map(l => l.rincian), ['sekre menjadi sekretariat']);
  assert.equal(ya('surat.daftar', { tahun: 2027 }, dinas).baris[0].pihak, 'Dikoreksi'); ya('masuk', { username: 'amd.udin', sandi: acak('n') });
});
