/**
 * SINUDIN - server (Google Apps Script)
 * Pemasangan: jalankan fungsi siapkan() satu kali, lalu Deploy sebagai aplikasi web.
 */

var ZONA = 'Asia/Jakarta';
// Sebelum tahun ini, aplikasi berjalan sebagai masa uji: buku terpisah dan nomor berawalan UJI.
var TAHUN_MULAI = 2027;
var UMUR_SESI_JAM = 12;
var BATAS_GAGAL = 5;
var KUNCI_AKUN_MENIT = 15;
var BARIS_PER_HALAMAN = 50;

var KOLOM = {
  surat: ['kunci', 'kode', 'urut', 'nomor', 'tanggal', 'pihak', 'perihal', 'tujuan', 'mulai', 'selesai',
    'kelompok', 'jenis_cuti', 'status', 'alasan', 'dibuat_oleh', 'dibuat_pada', 'diubah_oleh', 'diubah_pada'],
  akun: ['username', 'nama', 'peran', 'aktif', 'berakhir', 'garam', 'sandi', 'ganti_sandi', 'versi', 'gagal', 'terkunci_sampai'],
  kode: ['kode', 'nama', 'jenis', 'aktif'],
  libur: ['tanggal', 'keterangan'],
  agenda: ['kunci', 'agenda', 'diterima', 'tanggal', 'nomor', 'asal', 'perihal', 'disposisi', 'berkas', 'status', 'alasan',
    'dibuat_oleh', 'dibuat_pada', 'diubah_oleh', 'diubah_pada'],
  penerima: ['nama'],
  log: ['waktu', 'pelaku', 'aksi', 'rincian']
};

var KODE_AWAL = [
  ['000', 'Umum', 'umum', 'ya'], ['020', 'Aset', 'umum', 'ya'], ['050', 'Perencanaan', 'umum', 'ya'],
  ['090', 'Perjalanan Dinas', 'perjadin', 'ya'], ['420', 'Kependidikan', 'umum', 'ya'], ['420SK', 'SK Dinas', 'sk', 'ya'],
  ['600', 'Kode lama', 'umum', 'tidak'], ['800', 'Kepegawaian', 'umum', 'ya'], ['800NT', 'Nota Tugas', 'umum', 'tidak'],
  ['810', 'Pengadaan', 'umum', 'ya'], ['850', 'Cuti', 'cuti', 'ya'], ['890', 'Kode lama', 'umum', 'tidak'],
  ['900', 'Keuangan', 'umum', 'ya']
];

var JENIS_CUTI = ['Tahunan', 'Sakit', 'Alasan Penting', 'Melahirkan', 'Besar', 'Di Luar Tanggungan Negara'];
var CUTI_KALENDER = ['Melahirkan', 'Besar', 'Di Luar Tanggungan Negara'];
var PENERIMA_AWAL = ['Sekdis', 'Kabid PAUD PNF', 'Kabid SD', 'Kabid SMP', 'Kabid Pembinaan DIKDAS',
  'Kasi Sarana Prasarana DIKDAS', 'Kasubag Umum dan Kepegawaian'];
var MAKS_BERKAS = 1048576;
var SEMUA = ['admin', 'petugas', 'fo', 'tamu'];

// Setiap aksi wajib menyebut perannya. Aksi tanpa peran dapat dipanggil tanpa login.
var AKSI = {
  'status': { jalan: statusAplikasi },
  'pasang': { jalan: pasangAdmin },
  'masuk': { jalan: masuk },
  'awal': { peran: SEMUA, jalan: dataAwal },
  'sandi.ganti': { peran: SEMUA, jalan: gantiSandi, saatWajibGanti: true },
  'surat.daftar': { peran: SEMUA, jalan: suratDaftar },
  'surat.buat': { peran: ['admin', 'petugas', 'fo'], jalan: suratBuat },
  'surat.kelompok': { peran: ['admin', 'petugas', 'fo'], jalan: suratKelompok },
  'surat.ubah': { peran: ['admin'], jalan: suratUbah },
  'surat.status': { peran: ['admin'], jalan: suratStatus },
  'agenda.daftar': { peran: SEMUA, jalan: agendaDaftar },
  'agenda.berkas': { peran: SEMUA, jalan: agendaBerkas },
  'agenda.buat': { peran: ['admin', 'fo'], jalan: agendaBuat },
  'agenda.ubah': { peran: ['admin', 'fo'], jalan: agendaUbah },
  'agenda.disposisi': { peran: ['admin', 'fo'], jalan: agendaDisposisi },
  'agenda.unggah': { peran: ['admin', 'fo'], jalan: agendaUnggah },
  'agenda.status': { peran: ['admin'], jalan: agendaStatus },
  'akun.daftar': { peran: ['admin'], jalan: akunDaftar },
  'akun.buat': { peran: ['admin'], jalan: akunBuat },
  'akun.ubah': { peran: ['admin'], jalan: akunUbah },
  'akun.sandi': { peran: ['admin'], jalan: akunSandi },
  'kode.simpan': { peran: ['admin'], jalan: kodeSimpan },
  'libur.simpan': { peran: ['admin'], jalan: liburSimpan },
  'penerima.tambah': { peran: ['admin'], jalan: penerimaTambah },
  'penerima.ubah': { peran: ['admin'], jalan: penerimaUbah },
  'penerima.hapus': { peran: ['admin'], jalan: penerimaHapus },
  'tahun.buka': { peran: ['admin'], jalan: tahunBuka },
  'tahun.kunci': { peran: ['admin'], jalan: tahunKunci },
  'log.daftar': { peran: ['admin'], jalan: logDaftar }
};

/* ---------- Pintu masuk ---------- */

function doGet() {
  return balas({ ok: true, data: 'Server SINUDIN aktif' });
}

function doPost(e) {
  try {
    var p = JSON.parse(e.postData.contents);
    var aksi = Object.prototype.hasOwnProperty.call(AKSI, p.aksi) ? AKSI[p.aksi] : null;
    if (!aksi) throw galat('Aksi tidak dikenal.');
    var pengguna = null;
    if (aksi.peran) {
      pengguna = periksaSesi(p.token);
      if (aksi.peran.indexOf(pengguna.peran) < 0) throw galat('Akun Anda tidak punya hak untuk tindakan ini.', 'HAK');
      if (pengguna.ganti_sandi === 'ya' && !aksi.saatWajibGanti && p.aksi !== 'awal') {
        throw galat('Ganti password dulu sebelum melanjutkan.', 'GANTI_SANDI');
      }
    }
    return balas({ ok: true, data: aksi.jalan(p.data || {}, pengguna) });
  } catch (err) {
    if (err && err.untukPengguna) return balas({ ok: false, jenis: err.jenis, pesan: err.message });
    console.error(err && err.stack ? err.stack : err);
    return balas({ ok: false, jenis: 'SERVER', pesan: 'Server sedang bermasalah. Coba lagi sebentar.' });
  }
}

function balas(isi) {
  return ContentService.createTextOutput(JSON.stringify(isi)).setMimeType(ContentService.MimeType.JSON);
}

function galat(pesan, jenis) {
  var err = new Error(pesan);
  err.untukPengguna = true;
  err.jenis = jenis || 'ISIAN';
  return err;
}

function denganKunci(kerja) {
  var kunci = LockService.getScriptLock();
  if (!kunci.tryLock(25000)) throw galat('Server sedang ramai. Tekan simpan sekali lagi.', 'RAMAI');
  try {
    var hasil = kerja();
    SpreadsheetApp.flush();
    return hasil;
  } finally {
    kunci.releaseLock();
  }
}

/* ---------- Penyimpanan ---------- */

function prop() { return PropertiesService.getScriptProperties(); }

function buku() {
  var id = prop().getProperty('SHEET_ID');
  if (!id) throw galat('Server belum disiapkan. Jalankan fungsi siapkan() di Apps Script.', 'SIAPKAN');
  return SpreadsheetApp.openById(id);
}

function tab(nama, kolom, buat) {
  var b = buku();
  var s = b.getSheetByName(nama);
  if (!s && buat) {
    s = b.insertSheet(nama);
    s.getRange(1, 1, s.getMaxRows(), kolom.length).setNumberFormat('@');
    s.getRange(1, 1, 1, kolom.length).setValues([kolom]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
  return s;
}

function baca(s, kolom, banyakKolom) {
  if (!s || s.getLastRow() < 2) return [];
  var n = banyakKolom || kolom.length;
  return s.getRange(2, 1, s.getLastRow() - 1, n).getValues().map(function (nilai, i) {
    var o = { _baris: i + 2 };
    for (var k = 0; k < n; k++) o[kolom[k]] = String(nilai[k]);
    return o;
  });
}

function tulis(s, kolom, o, baris) {
  if (baris > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 500);
  var nilai = kolom.map(function (k) { return o[k] === undefined || o[k] === null ? '' : String(o[k]); });
  s.getRange(baris, 1, 1, kolom.length).setNumberFormat('@').setValues([nilai]);
}

function tambah(s, kolom, o) { tulis(s, kolom, o, s.getLastRow() + 1); }

function tabAkun() { return tab('Akun', KOLOM.akun); }
function tabKode() { return tab('Kode', KOLOM.kode); }
function tabLibur() { return tab('Libur', KOLOM.libur); }
function tabPenerima() { return tab('Penerima Disposisi', KOLOM.penerima); }

function catat(pelaku, aksi, rincian) {
  tambah(tab('Log', KOLOM.log), KOLOM.log, { waktu: sekarang(), pelaku: pelaku, aksi: aksi, rincian: rincian });
}

/* ---------- Waktu dan isian ---------- */

function sekarang() { return Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm:ss'); }
function hariIni() { return sekarang().slice(0, 10); }
function tahunKini() { return Number(sekarang().slice(0, 4)); }

function teks(nilai, nama, maks, wajib) {
  // Tanda = di awal dibuang karena Sheet akan menjalankannya sebagai rumus.
  var t = String(nilai === undefined || nilai === null ? '' : nilai).replace(/\s+/g, ' ').replace(/^[\s=]+/, '').trim();
  if (wajib && !t) throw galat(nama + ' harus diisi.');
  if (t.length > maks) throw galat(nama + ' paling banyak ' + maks + ' huruf.');
  return t;
}

function tanggal(nilai, nama) {
  var t = String(nilai || '');
  var d = /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(t + 'T00:00:00Z') : null;
  if (!d || isNaN(d) || d.toISOString().slice(0, 10) !== t) throw galat(nama + ' tidak benar.');
  return t;
}

function pilihan(nilai, daftar, nama) {
  if (daftar.indexOf(nilai) < 0) throw galat('Pilih ' + nama + '.');
  return nilai;
}

/* ---------- Pemasangan ---------- */

function siapkan() {
  var p = prop();
  if (!p.getProperty('SHEET_ID')) {
    p.setProperty('SHEET_ID', SpreadsheetApp.create('SINUDIN - Data Pusat').getId());
  }
  if (!p.getProperty('RAHASIA')) p.setProperty('RAHASIA', Utilities.getUuid() + Utilities.getUuid());
  tab('Akun', KOLOM.akun, true);
  tab('Libur', KOLOM.libur, true);
  tab('Log', KOLOM.log, true);
  var kode = tab('Kode', KOLOM.kode, true);
  if (kode.getLastRow() < 2) {
    KODE_AWAL.forEach(function (k) {
      tambah(kode, KOLOM.kode, { kode: k[0], nama: k[1], jenis: k[2], aktif: k[3] });
    });
  }
  if (!tabPenerima()) {
    var penerima = tab('Penerima Disposisi', KOLOM.penerima, true);
    PENERIMA_AWAL.forEach(function (n) { tambah(penerima, KOLOM.penerima, { nama: n }); });
  }
  var ada = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'tugasHarian'; });
  if (!ada) ScriptApp.newTrigger('tugasHarian').timeBased().everyDays(1).atHour(0).create();
  if (baca(tabAkun(), KOLOM.akun).length === 0) {
    if (!p.getProperty('KODE_PASANG')) {
      p.setProperty('KODE_PASANG', Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase());
    }
    console.log('Kode pemasangan untuk membuat akun admin pertama: ' + p.getProperty('KODE_PASANG'));
  } else {
    console.log('SINUDIN sudah siap.');
  }
}

function statusAplikasi() {
  return { perluPasang: !!prop().getProperty('KODE_PASANG') };
}

function pasangAdmin(p) {
  return denganKunci(function () {
    var kode = prop().getProperty('KODE_PASANG');
    if (!kode || baca(tabAkun(), KOLOM.akun).length) throw galat('Akun admin pertama sudah dibuat.');
    if (!samaPersis(String(p.kode || '').trim().toUpperCase(), kode)) throw galat('Kode pemasangan salah.');
    var a = akunBaru(p, 'admin', 'tidak');
    tambah(tabAkun(), KOLOM.akun, a);
    prop().deleteProperty('KODE_PASANG');
    catat(a.username, 'Pasang', 'Akun admin pertama dibuat');
    return { token: buatToken(a) };
  });
}

/* ---------- Login ---------- */

// Browser mengirim turunan PBKDF2 dari password, bukan password aslinya. Di sini diacak lagi dengan garam dan rahasia server.
function acakSandi(turunan, garam) {
  if (!/^[0-9a-f]{64}$/.test(String(turunan || ''))) throw galat('Password tidak terbaca. Muat ulang halaman.');
  return tandaTangan(garam + ':' + turunan);
}

function tandaTangan(isi) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(isi, prop().getProperty('RAHASIA')));
}

function samaPersis(a, b) {
  if (a.length !== b.length) return false;
  var beda = 0;
  for (var i = 0; i < a.length; i++) beda |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return beda === 0;
}

function buatToken(a) {
  var isi = Utilities.base64EncodeWebSafe(JSON.stringify({
    u: a.username, v: a.versi, s: Date.now() + UMUR_SESI_JAM * 3600000
  }));
  return isi + '.' + tandaTangan('sesi:' + isi);
}

function periksaSesi(token) {
  var habis = galat('Sesi berakhir. Silakan masuk lagi.', 'SESI');
  var b = String(token || '').split('.');
  if (b.length !== 2 || !samaPersis(b[1], tandaTangan('sesi:' + b[0]))) throw habis;
  var isi = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b[0])).getDataAsString());
  if (isi.s < Date.now()) throw habis;
  var a = cariAkun(isi.u);
  if (!a || a.versi !== isi.v || !akunBerlaku(a)) throw habis;
  return a;
}

function cariAkun(username) {
  return baca(tabAkun(), KOLOM.akun).filter(function (a) { return a.username === username; })[0] || null;
}

function akunBerlaku(a) {
  return a.aktif === 'ya' && (!a.berakhir || a.berakhir >= hariIni());
}

function masuk(p) {
  var username = String(p.username || '').trim().toLowerCase();
  var turunan = String(p.sandi || '');
  return denganKunci(function () {
    var salah = galat('Username atau password salah.');
    var a = cariAkun(username);
    if (!a) throw salah;
    if (Number(a.terkunci_sampai) > Date.now()) {
      throw galat('Terlalu banyak percobaan. Coba lagi dalam ' + KUNCI_AKUN_MENIT + ' menit.');
    }
    if (!samaPersis(acakSandi(turunan, a.garam), a.sandi)) {
      a.gagal = Number(a.gagal || 0) + 1;
      if (a.gagal >= BATAS_GAGAL) {
        a.gagal = 0;
        a.terkunci_sampai = Date.now() + KUNCI_AKUN_MENIT * 60000;
        catat(a.username, 'Akun terkunci', BATAS_GAGAL + ' kali salah password');
      }
      tulis(tabAkun(), KOLOM.akun, a, a._baris);
      throw salah;
    }
    if (!akunBerlaku(a)) throw galat('Akun ini sudah tidak aktif. Hubungi admin.');
    if (Number(a.gagal) || a.terkunci_sampai) {
      a.gagal = 0;
      a.terkunci_sampai = '';
      tulis(tabAkun(), KOLOM.akun, a, a._baris);
    }
    return { token: buatToken(a) };
  });
}

function gantiSandi(p, u) {
  return denganKunci(function () {
    var a = cariAkun(u.username);
    if (!samaPersis(acakSandi(p.lama, a.garam), a.sandi)) throw galat('Password lama salah.');
    if (p.lama === p.baru) throw galat('Password baru harus berbeda dari yang lama.');
    pasangSandi(a, p.baru, 'tidak');
    tulis(tabAkun(), KOLOM.akun, a, a._baris);
    catat(u.username, 'Ganti password', '');
    return { token: buatToken(a) };
  });
}

function pasangSandi(a, turunan, wajibGanti) {
  a.garam = Utilities.getUuid();
  a.sandi = acakSandi(turunan, a.garam);
  a.ganti_sandi = wajibGanti;
  a.versi = Utilities.getUuid().slice(0, 8);
  a.gagal = 0;
  a.terkunci_sampai = '';
}

/* ---------- Data awal ---------- */

function dataAwal(p, u) {
  var kini = tahunKini();
  return {
    pengguna: { username: u.username, nama: u.nama, peran: u.peran, gantiSandi: u.ganti_sandi === 'ya' },
    hariIni: hariIni(),
    masaUji: kini < TAHUN_MULAI,
    tahunMulai: TAHUN_MULAI,
    tahun: daftarTahun().map(function (t) {
      return { tahun: t, terkunci: !tahunTerbuka(t), bukaSampai: t < kini ? bukaSampai(t) : 0 };
    }),
    kode: baca(tabKode(), KOLOM.kode).map(bersih),
    libur: baca(tabLibur(), KOLOM.libur).map(bersih),
    jenisCuti: JENIS_CUTI,
    penerima: baca(tabPenerima(), KOLOM.penerima).map(function (x) { return x.nama; })
  };
}

function bersih(o) { delete o._baris; return o; }

/* ---------- Tahun ---------- */

// Selama masa uji, surat percobaan tahun berjalan dipisahkan dari buku resmi.
function masaUji(t) { return t < TAHUN_MULAI && t === tahunKini(); }
function namaTab(t) { return (masaUji(t) ? 'Uji ' : 'Surat ') + t; }

function daftarTahun() {
  var kini = tahunKini();
  var ada = buku().getSheets().map(function (s) { return /^Surat (\d{4})$/.exec(s.getName()); })
    .filter(Boolean).map(function (m) { return Number(m[1]); });
  if (ada.indexOf(kini) < 0) ada.push(kini);
  return ada.sort(function (a, b) { return b - a; });
}

function bukaSampai(t) {
  var s = Number(prop().getProperty('BUKA_' + t) || 0);
  return s > Date.now() ? s : 0;
}

// Status kunci dihitung dari tanggal, jadi pergantian tahun tidak menunggu pemicu otomatis.
function tahunTerbuka(t) {
  var kini = tahunKini();
  return t === kini || (t < kini && t >= TAHUN_MULAI && bukaSampai(t) > 0);
}

function wajibTerbuka(t) {
  if (t > tahunKini()) throw galat('Tahun ' + t + ' belum dimulai. Periksa tanggal surat.');
  if (!tahunTerbuka(t)) throw galat('Buku ' + t + ' sudah dikunci. Minta admin membukanya sementara, atau periksa tanggal surat.', 'KUNCI');
}

function tahunBuka(p, u) {
  var t = Number(p.tahun);
  if (daftarTahun().indexOf(t) < 0 || t >= tahunKini() || t < TAHUN_MULAI) throw galat('Tahun ini tidak dapat dibuka.');
  var alasan = teks(p.alasan, 'Alasan', 300, true);
  return denganKunci(function () {
    prop().setProperty('BUKA_' + t, String(Date.now() + 24 * 3600000));
    catat(u.username, 'Buka buku ' + t, 'Selama 24 jam. ' + alasan);
    return {};
  });
}

function tahunKunci(p, u) {
  var t = Number(p.tahun);
  return denganKunci(function () {
    prop().deleteProperty('BUKA_' + t);
    catat(u.username, 'Kunci buku ' + t, '');
    return {};
  });
}

/* ---------- Surat ---------- */

function nomorSurat(kode, urut, t) {
  var akhiran = kode.slice(3);
  return (masaUji(t) ? 'UJI-' : '') + kode.slice(0, 3) + '/0' + urut + (akhiran ? '/' + akhiran : '') + '/DISDIK/' + t;
}

function cariKode(kode) {
  var k = baca(tabKode(), KOLOM.kode).filter(function (x) { return x.kode === kode; })[0];
  if (!k) throw galat('Pilih kode surat.');
  return k;
}

function isianSurat(p, jenis) {
  var o = { tanggal: tanggal(p.tanggal, 'Tanggal surat'), pihak: '', perihal: '', tujuan: '', mulai: '', selesai: '', kelompok: '', jenis_cuti: '' };
  if (jenis === 'sk') {
    o.perihal = teks(p.perihal, 'Tentang', 1000, true);
  } else if (jenis === 'cuti') {
    o.pihak = teks(p.pihak, 'Nama pegawai', 300, true);
    o.kelompok = pilihan(p.kelompok, ['Dinas', 'PTK'], 'kelompok pegawai');
    o.jenis_cuti = pilihan(p.jenis_cuti, JENIS_CUTI, 'jenis cuti');
  } else if (jenis === 'perjadin') {
    o.pihak = teks(p.pihak, 'Yang ditugaskan', 1000, true);
    o.perihal = teks(p.perihal, 'Dalam rangka', 1000, true);
    o.tujuan = teks(p.tujuan, 'Tempat tujuan', 300, true);
  } else {
    o.pihak = teks(p.pihak, 'Penerima', 300, true);
    o.perihal = teks(p.perihal, 'Perihal', 1000, true);
  }
  if (jenis === 'cuti' || jenis === 'perjadin') {
    o.mulai = tanggal(p.mulai, 'Tanggal mulai');
    o.selesai = tanggal(p.selesai, 'Tanggal selesai');
    if (o.selesai < o.mulai) throw galat('Tanggal selesai lebih awal dari tanggal mulai.');
    var t = Number(o.tanggal.slice(0, 4));
    if (Number(o.mulai.slice(0, 4)) < t - 1 || Number(o.selesai.slice(0, 4)) > t + 4) {
      throw galat('Tahun pada tanggal mulai atau selesai tidak wajar. Periksa lagi.');
    }
  }
  return o;
}

function suratBuat(p, u) {
  var k = cariKode(p.kode);
  if (k.aktif !== 'ya') throw galat('Kode ' + k.kode + ' sudah tidak dipakai.');
  var o = isianSurat(p, k.jenis);
  // Kunci isian mencegah nomor ganda bila tombol simpan terkirim dua kali.
  if (!/^[0-9a-f-]{36}$/.test(String(p.kunci || ''))) throw galat('Formulir tidak terbaca. Muat ulang halaman.');
  var t = Number(o.tanggal.slice(0, 4));
  return denganKunci(function () {
    wajibTerbuka(t);
    var s = tab(namaTab(t), KOLOM.surat, true);
    var urut = 0;
    var lama = null;
    baca(s, KOLOM.surat, 3).forEach(function (r) {
      if (r.kunci === p.kunci) lama = r;
      if (r.kode === k.kode) urut = Math.max(urut, Number(r.urut));
    });
    if (lama) return { nomor: nomorSurat(lama.kode, Number(lama.urut), t) };
    o.kunci = p.kunci;
    o.kode = k.kode;
    o.urut = urut + 1;
    o.nomor = nomorSurat(k.kode, o.urut, t);
    o.status = 'Aktif';
    o.dibuat_oleh = u.username;
    o.dibuat_pada = sekarang();
    tambah(s, KOLOM.surat, o);
    return { nomor: o.nomor };
  });
}

// shortcut: setiap pencarian membaca seluruh tab tahun terkait, tambah CacheService bila satu tahun lewat 20 ribu surat
function suratDaftar(p) {
  var tahun = p.tahun === 'semua' ? daftarTahun() : [Number(p.tahun)];
  var kata = String(p.cari || '').toLowerCase().split(/\s+/).filter(Boolean);
  var libur = petaLibur();
  var jenis = {};
  baca(tabKode(), KOLOM.kode).forEach(function (k) { jenis[k.kode] = k.jenis; });
  var hasil = [];
  tahun.forEach(function (t) {
    if (!t) throw galat('Pilih tahun.');
    baca(tab(namaTab(t), KOLOM.surat), KOLOM.surat).reverse().forEach(function (r) {
      if (p.kode && r.kode !== p.kode) return;
      var isi = [r.nomor, r.pihak, r.perihal, r.tujuan].join(' ').toLowerCase();
      if (!kata.every(function (w) { return isi.indexOf(w) >= 0; })) return;
      r.tahun = t;
      hasil.push(r);
    });
  });
  return halaman(hasil, p.hal, function (r) {
    r.jenis = jenis[r.kode] || 'umum';
    r.lama = lamaHari(r, r.jenis, libur);
  });
}

function halaman(hasil, ke, lengkapi) {
  var hal = Math.max(1, Number(ke) || 1);
  return {
    jumlah: hasil.length,
    perHalaman: BARIS_PER_HALAMAN,
    baris: hasil.slice((hal - 1) * BARIS_PER_HALAMAN, hal * BARIS_PER_HALAMAN).map(function (r) {
      if (lengkapi) lengkapi(r);
      return bersih(r);
    })
  };
}

function suratKelompok(p) {
  var nama = teks(p.nama, 'Nama', 300).toLowerCase();
  var kini = tahunKini();
  for (var t = kini; t >= kini - 1; t--) {
    var r = baca(tab(namaTab(t), KOLOM.surat), KOLOM.surat).reverse().filter(function (x) {
      return x.kelompok && x.pihak.toLowerCase() === nama;
    })[0];
    if (r) return { kelompok: r.kelompok };
  }
  return { kelompok: '' };
}

function cariSurat(p) {
  var t = Number(p.tahun);
  wajibTerbuka(t);
  var s = tab(namaTab(t), KOLOM.surat);
  var r = baca(s, KOLOM.surat).filter(function (x) { return x.kunci === p.kunci; })[0];
  if (!r) throw galat('Surat tidak ditemukan.');
  return { s: s, r: r, t: t };
}

function suratUbah(p, u) {
  return denganKunci(function () {
    var c = cariSurat(p);
    var baru = isianSurat(p, cariKode(c.r.kode).jenis);
    if (Number(baru.tanggal.slice(0, 4)) !== c.t) throw galat('Tanggal surat harus tetap di tahun ' + c.t + '.');
    var beda = Object.keys(baru).filter(function (k) { return baru[k] !== c.r[k]; }).map(function (k) {
      var teksnya = k + ': "' + c.r[k] + '" menjadi "' + baru[k] + '"';
      c.r[k] = baru[k];
      return teksnya;
    });
    if (!beda.length) return {};
    simpanSurat(c, u);
    catat(u.username, 'Ubah ' + c.r.nomor, beda.join('; '));
    return {};
  });
}

function suratStatus(p, u) {
  var status = pilihan(p.status, ['Aktif', 'Batal'], 'status');
  var alasan = teks(p.alasan, 'Alasan', 300, true);
  return denganKunci(function () {
    var c = cariSurat(p);
    c.r.status = status;
    c.r.alasan = status === 'Batal' ? alasan : '';
    simpanSurat(c, u);
    catat(u.username, (status === 'Batal' ? 'Batalkan ' : 'Pulihkan ') + c.r.nomor, alasan);
    return {};
  });
}

function simpanSurat(c, u) {
  c.r.diubah_oleh = u.username;
  c.r.diubah_pada = sekarang();
  tulis(c.s, KOLOM.surat, c.r, c.r._baris);
}

/* ---------- Surat masuk ---------- */

// Tahun surat masuk mengikuti tanggal diterima, bukan tanggal surat.
function tabAgenda(t) { return (masaUji(t) ? 'Uji Masuk ' : 'Masuk ') + t; }

function isianAgenda(p) {
  var o = {
    diterima: tanggal(p.diterima, 'Tanggal diterima'),
    tanggal: tanggal(p.tanggal, 'Tanggal surat'),
    nomor: teks(p.nomor, 'Nomor surat', 150),
    asal: teks(p.asal, 'Asal surat', 300, true),
    perihal: teks(p.perihal, 'Perihal', 1000, true)
  };
  if (o.diterima > hariIni()) throw galat('Tanggal diterima belum terjadi. Periksa lagi.');
  if (o.tanggal > o.diterima) throw galat('Tanggal surat lebih akhir dari tanggal diterima. Periksa lagi.');
  if (Number(o.tanggal.slice(0, 4)) < Number(o.diterima.slice(0, 4)) - 1) throw galat('Tahun pada tanggal surat tidak wajar. Periksa lagi.');
  return o;
}

function isianDisposisi(daftar) {
  if (!Array.isArray(daftar) || daftar.length > 10) throw galat('Pilih paling banyak 10 penerima disposisi.');
  return daftar.map(function (n) { return teks(n, 'Penerima disposisi', 100).replace(/;/g, ','); })
    .filter(function (n, i, semua) { return n && semua.indexOf(n) === i; }).join('; ');
}

function agendaBuat(p, u) {
  var o = isianAgenda(p);
  o.disposisi = isianDisposisi(p.disposisi || []);
  if (!/^[0-9a-f-]{36}$/.test(String(p.kunci || ''))) throw galat('Formulir tidak terbaca. Muat ulang halaman.');
  var t = Number(o.diterima.slice(0, 4));
  return denganKunci(function () {
    wajibTerbuka(t);
    var s = tab(tabAgenda(t), KOLOM.agenda, true);
    var urut = 0;
    var lama = null;
    baca(s, KOLOM.agenda, 2).forEach(function (r) {
      if (r.kunci === p.kunci) lama = r;
      urut = Math.max(urut, Number(r.agenda.replace('UJI-', '')));
    });
    if (lama) return { agenda: lama.agenda, tahun: t };
    o.kunci = p.kunci;
    o.agenda = (masaUji(t) ? 'UJI-' : '') + '0' + (urut + 1);
    o.status = 'Aktif';
    o.dibuat_oleh = u.username;
    o.dibuat_pada = sekarang();
    tambah(s, KOLOM.agenda, o);
    return { agenda: o.agenda, tahun: t };
  });
}

function agendaDaftar(p) {
  var tahun = p.tahun === 'semua' ? daftarTahun() : [Number(p.tahun)];
  var kata = String(p.cari || '').toLowerCase().split(/\s+/).filter(Boolean);
  var hasil = [];
  tahun.forEach(function (t) {
    if (!t) throw galat('Pilih tahun.');
    baca(tab(tabAgenda(t), KOLOM.agenda), KOLOM.agenda).reverse().forEach(function (r) {
      if (p.belum && (r.status === 'Batal' || r[p.belum === 'berkas' ? 'berkas' : 'disposisi'])) return;
      var isi = [r.agenda, r.nomor, r.asal, r.perihal, r.disposisi].join(' ').toLowerCase();
      if (!kata.every(function (w) { return isi.indexOf(w) >= 0; })) return;
      r.tahun = t;
      hasil.push(r);
    });
  });
  // Id berkas Drive tidak dikirim ke browser, cukup ada atau tidaknya.
  return halaman(hasil, p.hal, function (r) { r.berkas = r.berkas ? 'ya' : ''; });
}

function cariAgenda(p) {
  var t = Number(p.tahun);
  var s = tab(tabAgenda(t), KOLOM.agenda);
  var r = baca(s, KOLOM.agenda).filter(function (x) { return x.kunci === p.kunci; })[0];
  if (!r) throw galat('Surat tidak ditemukan.');
  return { s: s, r: r, t: t };
}

// Disposisi dan scan surat akhir Desember boleh menyusul di tahun berikutnya.
function wajibBolehMenyusul(t) {
  if (t !== tahunKini() - 1) wajibTerbuka(t);
}

function simpanAgenda(c, u) {
  c.r.diubah_oleh = u.username;
  c.r.diubah_pada = sekarang();
  tulis(c.s, KOLOM.agenda, c.r, c.r._baris);
}

function agendaUbah(p, u) {
  var baru = isianAgenda(p);
  return denganKunci(function () {
    var c = cariAgenda(p);
    wajibTerbuka(c.t);
    if (Number(baru.diterima.slice(0, 4)) !== c.t) throw galat('Tanggal diterima harus tetap di tahun ' + c.t + '.');
    var beda = Object.keys(baru).filter(function (k) { return baru[k] !== c.r[k]; }).map(function (k) {
      var teksnya = k + ': "' + c.r[k] + '" menjadi "' + baru[k] + '"';
      c.r[k] = baru[k];
      return teksnya;
    });
    if (!beda.length) return {};
    simpanAgenda(c, u);
    catat(u.username, 'Ubah surat masuk ' + c.r.agenda, beda.join('; '));
    return {};
  });
}

function agendaDisposisi(p, u) {
  var disposisi = isianDisposisi(p.disposisi);
  return denganKunci(function () {
    var c = cariAgenda(p);
    wajibBolehMenyusul(c.t);
    if (disposisi === c.r.disposisi) return {};
    var lama = c.r.disposisi;
    c.r.disposisi = disposisi;
    simpanAgenda(c, u);
    catat(u.username, 'Disposisi surat masuk ' + c.r.agenda, (lama ? '"' + lama + '" menjadi ' : '') + '"' + disposisi + '"');
    return {};
  });
}

function agendaStatus(p, u) {
  var status = pilihan(p.status, ['Aktif', 'Batal'], 'status');
  var alasan = teks(p.alasan, 'Alasan', 300, true);
  return denganKunci(function () {
    var c = cariAgenda(p);
    wajibTerbuka(c.t);
    c.r.status = status;
    c.r.alasan = status === 'Batal' ? alasan : '';
    simpanAgenda(c, u);
    catat(u.username, (status === 'Batal' ? 'Batalkan' : 'Pulihkan') + ' surat masuk ' + c.r.agenda, alasan);
    return {};
  });
}

/* ---------- Berkas surat masuk ---------- */

function folderAnak(kunci, nama, induk) {
  var id = prop().getProperty(kunci);
  if (id) return DriveApp.getFolderById(id);
  var f = induk ? induk.createFolder(nama) : DriveApp.createFolder(nama);
  prop().setProperty(kunci, f.getId());
  return f;
}

function agendaUnggah(p, u) {
  var isi = String(p.isi || '');
  if (isi.length > Math.ceil(MAKS_BERKAS / 3) * 4) throw galat('Berkas lebih dari 1 MB.');
  var bita = Utilities.base64Decode(isi);
  if (bita.length > MAKS_BERKAS) throw galat('Berkas lebih dari 1 MB.');
  if ([37, 80, 68, 70].some(function (b, i) { return bita[i] !== b; })) throw galat('Berkas harus berupa PDF atau foto.');
  return denganKunci(function () {
    var c = cariAgenda(p);
    wajibBolehMenyusul(c.t);
    var folder = folderAnak('FOLDER_MASUK_' + c.t, 'Surat masuk ' + c.t, folderAnak('FOLDER_BERKAS', 'SINUDIN - Berkas Surat'));
    var lama = c.r.berkas;
    c.r.berkas = folder.createFile(Utilities.newBlob(bita, 'application/pdf', 'Surat masuk ' + c.r.agenda + ' - ' + c.t + '.pdf')).getId();
    simpanAgenda(c, u);
    if (lama) DriveApp.getFileById(lama).setTrashed(true);
    catat(u.username, (lama ? 'Ganti' : 'Unggah') + ' scan surat masuk ' + c.r.agenda, '');
    return {};
  });
}

function agendaBerkas(p) {
  var r = cariAgenda(p).r;
  if (!r.berkas) throw galat('Scan surat ini belum diunggah.');
  return { isi: Utilities.base64Encode(DriveApp.getFileById(r.berkas).getBlob().getBytes()) };
}

/* ---------- Lama hari ---------- */

function petaLibur() {
  var peta = {};
  baca(tabLibur(), KOLOM.libur).forEach(function (l) { peta[l.tanggal] = true; });
  return peta;
}

function lamaHari(r, jenis, libur) {
  if (!r.mulai || !r.selesai) return '';
  var satuHari = 86400000;
  var a = Date.parse(r.mulai + 'T00:00:00Z');
  var z = Date.parse(r.selesai + 'T00:00:00Z');
  if (jenis !== 'cuti' || CUTI_KALENDER.indexOf(r.jenis_cuti) >= 0) return (z - a) / satuHari + 1;
  var n = 0;
  for (var d = a; d <= z; d += satuHari) {
    var hari = new Date(d).getUTCDay();
    if (hari === 0 || (hari === 6 && r.kelompok === 'Dinas')) continue;
    if (!libur[new Date(d).toISOString().slice(0, 10)]) n++;
  }
  return n;
}

/* ---------- Akun ---------- */

function akunBaru(p, peran, wajibGanti) {
  var a = {
    username: String(p.username || '').trim().toLowerCase(),
    nama: teks(p.nama, 'Nama', 100, true),
    peran: peran,
    aktif: 'ya',
    berakhir: peran === 'tamu' ? tanggal(p.berakhir, 'Tanggal berakhir') : ''
  };
  if (!/^[a-z0-9._]{3,30}$/.test(a.username)) throw galat('Username 3 sampai 30 huruf kecil, angka, titik, atau garis bawah.');
  pasangSandi(a, p.sandi, wajibGanti);
  return a;
}

function akunDaftar() {
  return baca(tabAkun(), KOLOM.akun).map(function (a) {
    return { username: a.username, nama: a.nama, peran: a.peran, aktif: a.aktif, berakhir: a.berakhir, berlaku: akunBerlaku(a) };
  });
}

function akunBuat(p, u) {
  var a = akunBaru(p, pilihan(p.peran, SEMUA, 'peran'), 'ya');
  return denganKunci(function () {
    if (cariAkun(a.username)) throw galat('Username ' + a.username + ' sudah dipakai.');
    tambah(tabAkun(), KOLOM.akun, a);
    catat(u.username, 'Buat akun', a.username + ' sebagai ' + a.peran);
    return {};
  });
}

function akunLain(p, u) {
  if (p.username === u.username) throw galat('Akun sendiri tidak dapat diubah dari sini.');
  var a = cariAkun(p.username);
  if (!a) throw galat('Akun tidak ditemukan.');
  return a;
}

function akunUbah(p, u) {
  return denganKunci(function () {
    var a = akunLain(p, u);
    a.nama = teks(p.nama, 'Nama', 100, true);
    a.peran = pilihan(p.peran, SEMUA, 'peran');
    a.aktif = pilihan(p.aktif, ['ya', 'tidak'], 'status akun');
    a.berakhir = a.peran === 'tamu' ? tanggal(p.berakhir, 'Tanggal berakhir') : '';
    tulis(tabAkun(), KOLOM.akun, a, a._baris);
    catat(u.username, 'Ubah akun', a.username + ': ' + a.peran + ', ' + (a.aktif === 'ya' ? 'aktif' : 'nonaktif'));
    return {};
  });
}

function akunSandi(p, u) {
  return denganKunci(function () {
    var a = akunLain(p, u);
    pasangSandi(a, p.sandi, 'ya');
    tulis(tabAkun(), KOLOM.akun, a, a._baris);
    catat(u.username, 'Atur ulang password', a.username);
    return {};
  });
}

/* ---------- Pengaturan ---------- */

function kodeSimpan(p, u) {
  var kode = String(p.kode || '').trim().toUpperCase();
  if (!/^\d{3}[A-Z]{0,4}$/.test(kode)) throw galat('Kode terdiri dari 3 angka, boleh diikuti huruf. Contoh: 420 atau 420SK.');
  var nama = teks(p.nama, 'Nama kode', 60, true);
  var aktif = pilihan(p.aktif, ['ya', 'tidak'], 'status kode');
  return denganKunci(function () {
    var s = tabKode();
    var k = baca(s, KOLOM.kode).filter(function (x) { return x.kode === kode; })[0];
    if (p.baru && k) throw galat('Kode ' + kode + ' sudah ada.');
    if (!p.baru && !k) throw galat('Kode tidak ditemukan.');
    if (k) {
      k.nama = nama;
      k.aktif = aktif;
      tulis(s, KOLOM.kode, k, k._baris);
    } else {
      tambah(s, KOLOM.kode, { kode: kode, nama: nama, jenis: pilihan(p.jenis, ['umum', 'sk', 'cuti', 'perjadin'], 'bentuk isian'), aktif: aktif });
    }
    catat(u.username, 'Simpan kode', kode + ' ' + nama + ', ' + (aktif === 'ya' ? 'aktif' : 'nonaktif'));
    return {};
  });
}

function liburSimpan(p, u) {
  var masuk = Array.isArray(p.tambah) ? p.tambah : [];
  var keluar = Array.isArray(p.hapus) ? p.hapus.map(String) : [];
  if (!masuk.length && !keluar.length) throw galat('Belum ada tanggal yang diubah.');
  if (masuk.length > 366 || keluar.length > 366) throw galat('Paling banyak 366 tanggal sekali simpan.');
  masuk = masuk.map(function (l) {
    return { tanggal: tanggal(l && l.tanggal, 'Tanggal libur'), keterangan: teks(l.keterangan, 'Keterangan', 100, true) };
  });
  return denganKunci(function () {
    var s = tabLibur();
    var ada = petaLibur();
    // Dari bawah ke atas agar nomor baris tidak bergeser saat dihapus.
    var buang = baca(s, KOLOM.libur).filter(function (l) { return keluar.indexOf(l.tanggal) >= 0; }).reverse();
    var baru = masuk.filter(function (l) { return ada[l.tanggal] ? false : (ada[l.tanggal] = true); });
    buang.forEach(function (l) { s.deleteRow(l._baris); });
    if (baru.length) {
      var baris = s.getLastRow() + 1;
      if (baris + baru.length > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 500);
      s.getRange(baris, 1, baru.length, 2).setNumberFormat('@').setValues(baru.map(function (l) { return [l.tanggal, l.keterangan]; }));
    }
    if (baru.length) catat(u.username, 'Tambah hari libur', baru.map(function (l) { return l.tanggal + ' ' + l.keterangan; }).join('; '));
    if (buang.length) catat(u.username, 'Hapus hari libur', buang.map(function (l) { return l.tanggal + ' ' + l.keterangan; }).join('; '));
    return {};
  });
}

function penerimaTambah(p, u) {
  var nama = teks(p.nama, 'Nama penerima', 100, true).replace(/;/g, ',');
  return denganKunci(function () {
    var ada = baca(tabPenerima(), KOLOM.penerima).some(function (x) { return x.nama.toLowerCase() === nama.toLowerCase(); });
    if (ada) throw galat('Penerima itu sudah ada di daftar.');
    tambah(tabPenerima(), KOLOM.penerima, { nama: nama });
    catat(u.username, 'Tambah penerima disposisi', nama);
    return {};
  });
}

// Surat yang sudah didisposisikan tetap memakai nama lama, sesuai keadaan saat dicatat.
function penerimaUbah(p, u) {
  var baru = teks(p.baru, 'Nama penerima', 100, true).replace(/;/g, ',');
  return denganKunci(function () {
    var daftar = baca(tabPenerima(), KOLOM.penerima);
    var x = daftar.filter(function (y) { return y.nama === p.nama; })[0];
    if (!x) throw galat('Penerima tidak ditemukan.');
    if (daftar.some(function (y) { return y !== x && y.nama.toLowerCase() === baru.toLowerCase(); })) throw galat('Penerima itu sudah ada di daftar.');
    tulis(tabPenerima(), KOLOM.penerima, { nama: baru }, x._baris);
    catat(u.username, 'Ubah penerima disposisi', x.nama + ' menjadi ' + baru);
    return {};
  });
}

function penerimaHapus(p, u) {
  return denganKunci(function () {
    var x = baca(tabPenerima(), KOLOM.penerima).filter(function (y) { return y.nama === p.nama; })[0];
    if (!x) throw galat('Penerima tidak ditemukan.');
    tabPenerima().deleteRow(x._baris);
    catat(u.username, 'Hapus penerima disposisi', x.nama);
    return {};
  });
}

function logDaftar() {
  var s = tab('Log', KOLOM.log);
  var akhir = s.getLastRow();
  if (akhir < 2) return [];
  var awal = Math.max(2, akhir - 99);
  return s.getRange(awal, 1, akhir - awal + 1, KOLOM.log.length).getValues().reverse().map(function (r) {
    return { waktu: String(r[0]), pelaku: String(r[1]), aksi: String(r[2]), rincian: String(r[3]) };
  });
}

/* ---------- Pemicu otomatis ---------- */

// Berjalan setiap dini hari: membuka buku tahun baru, cadangan akhir tahun, dan cadangan mingguan.
function tugasHarian() {
  denganKunci(function () {
    var t = tahunKini();
    if (t >= TAHUN_MULAI) {
      tab(namaTab(t), KOLOM.surat, true);
      tab(tabAgenda(t), KOLOM.agenda, true);
    }
    var p = prop();
    if (t > TAHUN_MULAI && p.getProperty('CADANGAN_TAHUN') !== String(t - 1)) {
      cadangkan('SINUDIN - Cadangan akhir tahun ' + (t - 1));
      p.setProperty('CADANGAN_TAHUN', String(t - 1));
    }
    if (Date.now() - Number(p.getProperty('CADANGAN_MINGGU') || 0) > 6.5 * 86400000) {
      var id = cadangkan('SINUDIN - Cadangan ' + hariIni());
      p.setProperty('CADANGAN_MINGGU', String(Date.now()));
      var daftar = JSON.parse(p.getProperty('DAFTAR_CADANGAN') || '[]').concat(id);
      while (daftar.length > 8) DriveApp.getFileById(daftar.shift()).setTrashed(true);
      p.setProperty('DAFTAR_CADANGAN', JSON.stringify(daftar));
    }
  });
}

function cadangkan(nama) {
  SpreadsheetApp.flush();
  return DriveApp.getFileById(prop().getProperty('SHEET_ID')).makeCopy(nama).getId();
}
