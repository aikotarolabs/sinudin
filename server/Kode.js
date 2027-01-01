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
var PILIHAN_BARIS = [25, 50, 75, 100];

var KOLOM = {
  surat: ['kunci', 'kode', 'urut', 'nomor', 'tanggal', 'pihak', 'perihal', 'tujuan', 'mulai', 'selesai',
    'kelompok', 'jenis_cuti', 'status', 'alasan', 'dibuat_oleh', 'dibuat_pada', 'diubah_oleh', 'diubah_pada',
    'penugas', 'nomor_asli', 'berkas', 'nip', 'naskah'],
  pegawai: ['nip', 'nama', 'jabatan', 'aktif', 'pangkat'],
  saldo: ['tahun', 'nip', 'awal', 'dasar', 'berkas', 'dibuat_oleh', 'dibuat_pada', 'diubah_oleh', 'diubah_pada'],
  akun: ['username', 'nama', 'peran', 'aktif', 'berakhir', 'garam', 'sandi', 'ganti_sandi', 'versi', 'gagal', 'terkunci_sampai', 'lama', 'sandi_awal'],
  kode: ['kode', 'nama', 'jenis', 'aktif'],
  libur: ['tanggal', 'keterangan'],
  agenda: ['kunci', 'agenda', 'diterima', 'tanggal', 'nomor', 'asal', 'perihal', 'disposisi', 'berkas', 'status', 'alasan',
    'dibuat_oleh', 'dibuat_pada', 'diubah_oleh', 'diubah_pada'],
  penerima: ['nama'],
  berkasLama: ['kode', 'urut', 'tanggal', 'asal', 'salinan'],
  template: ['id', 'nama', 'isi', 'aktif', 'diubah_oleh', 'diubah_pada'],
  penandatangan: ['id', 'jabatan', 'nama', 'pangkat', 'nip', 'kop', 'aktif'],
  naskah: ['kunci', 'jenis', 'isi', 'diubah_oleh', 'diubah_pada'],
  gambar: ['nama', 'isi'],
  log: ['waktu', 'pelaku', 'aksi', 'rincian']
};

var KODE_AWAL = [
  ['000', 'Umum', 'umum', 'ya'], ['020', 'Aset', 'umum', 'ya'], ['050', 'Perencanaan', 'umum', 'ya'],
  ['090', 'Perjalanan Dinas', 'perjadin', 'ya'], ['420', 'Kependidikan', 'umum', 'ya'], ['420SK', 'SK Dinas', 'sk', 'ya'],
  ['600', 'Kode lama', 'umum', 'tidak'], ['800', 'Kepegawaian', 'umum', 'ya'], ['800NT', 'Nota Tugas', 'umum', 'tidak'],
  ['810', 'Pengadaan', 'umum', 'ya'], ['850', 'Cuti', 'cuti', 'ya'], ['890', 'Kode lama', 'umum', 'tidak'],
  ['900', 'Keuangan', 'umum', 'ya']
];

// Keduanya mengurangi jatah cuti tahunan. Angkanya: paling lambat berapa hari sebelum mulai nomor diminta (SIMPEG Solok Selatan).
var TENGGAT_CUTI = { 'Tahunan': 7, 'Tahunan - Tidak Terencana': 0 };
// Peraturan BKN 24/2017 (PNS) dan 7/2022 (PPPK): 12 hari kerja, 18 dengan sisa tahun lalu, 24 bila dua tahun tidak dipakai atau ditangguhkan.
var HAK_CUTI = 12;
var DASAR_SALDO = { 'Sisa cuti tahun lalu': 18, 'Tidak dipakai 2 tahun atau ditangguhkan': 24 };
var JENIS_CUTI = ['Tahunan', 'Tahunan - Tidak Terencana', 'Sakit', 'Alasan Penting', 'Melahirkan', 'Besar', 'Di Luar Tanggungan Negara'];
var CUTI_KALENDER = ['Melahirkan', 'Besar', 'Di Luar Tanggungan Negara'];
var PENERIMA_AWAL = ['Sekdis', 'Kabid PAUD PNF', 'Kabid SD', 'Kabid SMP', 'Kabid Pembinaan DIKDAS',
  'Kasi Sarana Prasarana DIKDAS', 'Kasubag Umum dan Kepegawaian'];
var KOP_AWAL = ['PEMERINTAH KABUPATEN SOLOK SELATAN', 'DINAS PENDIDIKAN',
  'Jl. Poros 2 Jalur Depan Kantor Bupati, Jorong Timbulun, Padang Aro | Kode Pos : 27778',
  'Telp : (0755)5830951 | Email : disdik@solselkab.go.id | Website : disdik.solselkab.go.id'];
// Pemasangan Disdik yang sudah jalan tidak menyimpan profil, jadi nilai ini yang berlaku untuknya.
// {kode} angka klasifikasi, {akhiran} huruf di belakangnya (SK pada 420SK), {urut:3} berarti minimal 3 angka.
var POLA_NOMOR = '{kode}/0{urut}/{akhiran}/{opd}/{tahun}';
var PROFIL_AWAL = { nama: 'Dinas Pendidikan', singkatan: 'DISDIK', sabtu: 'ya', nomor: POLA_NOMOR, tempat: 'Padang Aro', kepala: 'BUPATI SOLOK SELATAN', alamat_kepala: '' };
var MAKS_SEL = 45000; // satu sel Sheet memuat paling banyak 50.000 huruf
// Permendagri 1/2023 Pasal 58: isi naskah berklasifikasi ini hanya untuk pembuatnya dan admin.
var SIFAT_TERTUTUP = ['Terbatas', 'Rahasia', 'Sangat Rahasia'];
var MAKS_BERKAS = 1048576;
var MAKS_BERKAS_SK = 100 * 1048576;
var POTONGAN = 2 * 1048576; // berkas besar dikirim dan diambil per potongan, wajib kelipatan 256 KB
var SEMUA = ['admin', 'petugas', 'fo', 'tamu'];
// Super admin (amd.udin) mengatur dan memeriksa, tidak menerbitkan nomor: boleh semua aksi kecuali yang bertanda tanpaSuper. Hanya ia yang mengelola akun admin.
var PERAN_TINGGI = ['admin', 'super'];
// Akun baku tiap OPD. Namanya terikat pada perannya dan tidak dipindahkan.
var AKUN_BAKU = { 'amd.udin': ['super', 'Super Admin'], 'subag.umum': ['admin', 'Subbagian Umum'], 'pelayanan': ['fo', 'Pelayanan'] };

// Satu server melayani semua OPD. OPD utama memakai properti dan Sheet yang sudah ada sejak awal; OPD lain punya Sheet, folder, dan properti berawalan sendiri.
var OPD_UTAMA = 'disdik';
var OPD_AKTIF = ''; // OPD yang sedang dilayani permintaan ini, kosong berarti OPD utama

// Setiap aksi wajib menyebut perannya. Aksi tanpa peran dapat dipanggil tanpa login.
var AKSI = {
  'status': { jalan: statusAplikasi },
  'pasang': { jalan: pasangAdmin },
  'masuk': { jalan: masuk },
  'awal': { peran: SEMUA, jalan: dataAwal },
  'sandi.ganti': { peran: SEMUA, jalan: gantiSandi, saatWajibGanti: true },
  'surat.daftar': { peran: SEMUA, jalan: suratDaftar },
  'surat.buat': { peran: ['admin', 'petugas', 'fo'], jalan: suratBuat, tanpaSuper: true },
  'naskah.isi': { peran: SEMUA, jalan: naskahIsi },
  'template.simpan': { peran: ['admin'], jalan: templateSimpan },
  'template.hapus': { peran: ['admin'], jalan: templateHapus },
  'penandatangan.simpan': { peran: ['admin'], jalan: penandatanganSimpan },
  'penandatangan.hapus': { peran: ['admin'], jalan: penandatanganHapus },
  'gambar.simpan': { peran: ['admin'], jalan: gambarSimpan },
  'surat.ubah': { peran: ['admin', 'petugas', 'fo'], jalan: suratUbah },
  'surat.status': { peran: ['admin', 'petugas', 'fo'], jalan: suratStatus },
  'surat.unggah': { peran: ['admin', 'petugas', 'fo'], jalan: suratUnggah },
  'surat.unggahBesar': { peran: ['admin', 'petugas', 'fo'], jalan: suratUnggahBesar },
  'surat.berkas': { peran: SEMUA, jalan: suratBerkas },
  'pegawai.daftar': { peran: ['admin', 'petugas', 'fo'], jalan: pegawaiDaftar },
  'pegawai.simpan': { peran: ['admin'], jalan: pegawaiSimpan },
  'pegawai.hapus': { peran: ['admin'], jalan: pegawaiHapus, tanpaSuper: true },
  'pegawai.impor': { peran: ['admin'], jalan: pegawaiImpor },
  'cuti.daftar': { peran: SEMUA, jalan: cutiDaftar },
  'cuti.sisa': { peran: SEMUA, jalan: cutiSisa },
  'cuti.saldo': { peran: ['admin', 'petugas', 'fo'], jalan: cutiSaldo },
  'cuti.berkas': { peran: SEMUA, jalan: cutiBerkas },
  'agenda.daftar': { peran: SEMUA, jalan: agendaDaftar },
  'agenda.berkas': { peran: SEMUA, jalan: agendaBerkas },
  'agenda.buat': { peran: ['admin', 'fo'], jalan: agendaBuat, tanpaSuper: true },
  'agenda.ubah': { peran: ['admin', 'fo'], jalan: agendaUbah },
  'agenda.disposisi': { peran: ['admin', 'fo'], jalan: agendaDisposisi },
  'agenda.unggah': { peran: ['admin', 'fo'], jalan: agendaUnggah },
  'agenda.status': { peran: ['admin', 'fo'], jalan: agendaStatus },
  'akun.daftar': { peran: ['admin'], jalan: akunDaftar },
  'akun.buat': { peran: ['admin'], jalan: akunBuat },
  'akun.ubah': { peran: ['admin'], jalan: akunUbah },
  'akun.pindah': { peran: ['admin'], jalan: akunPindah },
  'akun.sandi': { peran: ['admin'], jalan: akunSandi },
  'akun.hapus': { peran: ['admin'], jalan: akunHapus },
  'kode.simpan': { peran: ['admin'], jalan: kodeSimpan },
  'kode.hapus': { peran: ['admin'], jalan: kodeHapus },
  'libur.simpan': { peran: ['admin'], jalan: liburSimpan },
  'penerima.tambah': { peran: ['admin'], jalan: penerimaTambah },
  'penerima.ubah': { peran: ['admin'], jalan: penerimaUbah },
  'penerima.hapus': { peran: ['admin'], jalan: penerimaHapus },
  'berkas.ringkas': { peran: ['admin'], jalan: berkasRingkas },
  'berkas.lepas': { peran: ['admin'], jalan: berkasLepas },
  'buku.isi': { peran: SEMUA, jalan: bukuIsi },
  'buku.cek': { peran: SEMUA, jalan: bukuCek },
  'profil.simpan': { peran: ['admin'], jalan: profilSimpan },
  'nomor.awal': { peran: ['admin'], jalan: nomorAwal, tanpaSuper: true },
  'nomor.awalHapus': { peran: ['admin'], jalan: nomorAwalHapus, tanpaSuper: true },
  'kop.simpan': { peran: ['admin'], jalan: kopSimpan },
  'tahun.buka': { peran: ['admin'], jalan: tahunBuka },
  'tahun.kunci': { peran: ['admin'], jalan: tahunKunci },
  'log.daftar': { peran: ['admin'], jalan: logDaftar },
  // Hanya super admin.
  'opd.daftar': { peran: ['super'], jalan: opdDaftar },
  'opd.buat': { peran: ['super'], jalan: opdBuat },
  'opd.hapus': { peran: ['super'], jalan: opdHapus }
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
    // Situs versi lama tidak mengirim opd dan hanya mengenal OPD utama.
    OPD_AKTIF = '';
    if (p.opd && p.opd !== OPD_UTAMA) {
      if (daftarOpd().indexOf(p.opd) < 0) throw galat('OPD "' + teks(p.opd, 'OPD', 50) + '" tidak dikenal. Periksa tulisan sebelum tanda @.', 'OPD');
      OPD_AKTIF = p.opd;
    }
    if (aksi.peran) {
      pengguna = periksaSesi(p.token);
      if (pengguna.peran === 'super' ? aksi.tanpaSuper : aksi.peran.indexOf(pengguna.peran) < 0) throw galat('Akun Anda tidak punya hak untuk tindakan ini.', 'HAK');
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

// shortcut: kunci ini satu untuk semua OPD, pisahkan per OPD bila pesan "Server sedang ramai" sering muncul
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

function prop() {
  var p = PropertiesService.getScriptProperties();
  if (!OPD_AKTIF) return p;
  var awalan = 'OPD_' + OPD_AKTIF + '_';
  return {
    getProperty: function (k) { return p.getProperty(awalan + k); },
    setProperty: function (k, v) { p.setProperty(awalan + k, v); },
    deleteProperty: function (k) { p.deleteProperty(awalan + k); },
    getProperties: function () {
      var semua = p.getProperties(), milik = {};
      Object.keys(semua).forEach(function (k) { if (k.indexOf(awalan) === 0) milik[k.slice(awalan.length)] = semua[k]; });
      return milik;
    }
  };
}

function diOpd(opd, kerja) {
  var semula = OPD_AKTIF;
  OPD_AKTIF = opd === OPD_UTAMA ? '' : opd;
  try { return kerja(); } finally { OPD_AKTIF = semula; }
}

function buku() {
  var id = prop().getProperty('SHEET_ID');
  if (!id) throw galat('Server belum disiapkan. Jalankan fungsi siapkan() di Apps Script.', 'SIAPKAN');
  return SpreadsheetApp.openById(id);
}

function tab(nama, kolom, buat) {
  var b = buku();
  var s = b.getSheetByName(nama);
  if (!s && buat) {
    try {
      s = b.insertSheet(nama);
    } catch (err) {
      // Tab dibuat proses lain setelah Sheet ini dibuka, jadi belum terlihat di sini.
      s = SpreadsheetApp.openById(b.getId()).getSheetByName(nama);
      if (!s) throw galat('Buku baru sedang disiapkan. Tekan simpan sekali lagi.', 'RAMAI');
      return s;
    }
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

// Sheet, rahasia, dan tab awal untuk OPD yang sedang aktif. Aman diulang: yang sudah ada tidak diubah.
function siapkanData(nama) {
  var p = prop();
  if (!p.getProperty('SHEET_ID')) p.setProperty('SHEET_ID', SpreadsheetApp.create(nama).getId());
  if (!p.getProperty('RAHASIA')) p.setProperty('RAHASIA', Utilities.getUuid() + Utilities.getUuid());
  tab('Akun', KOLOM.akun, true);
  tab('Libur', KOLOM.libur, true);
  tab('Log', KOLOM.log, true);
  var kode = tab('Kode', KOLOM.kode, true);
  if (kode.getLastRow() < 2) {
    tulisBanyak(kode, KOLOM.kode, KODE_AWAL.map(function (k) { return { kode: k[0], nama: k[1], jenis: k[2], aktif: k[3] }; }));
  }
  if (!tabPenerima()) {
    var penerima = tab('Penerima Disposisi', KOLOM.penerima, true);
    if (!OPD_AKTIF) tulisBanyak(penerima, KOLOM.penerima, PENERIMA_AWAL.map(function (n) { return { nama: n }; }));
  }
}

// Kolom baru diberi judul di tab dan buku yang sudah ada.
function rapikanKolom() {
  denganKunci(function () {
    [['Akun', KOLOM.akun], ['Pegawai', KOLOM.pegawai]].forEach(function (x) {
      var l = tab(x[0], x[1]);
      if (l) l.getRange(1, 1, 1, x[1].length).setValues([x[1]]);
    });
    buku().getSheets().filter(function (l) { return /^(Uji|Surat) \d{4}$/.test(l.getName()); }).forEach(function (l) {
      l.getRange(1, 1, 1, KOLOM.surat.length).setValues([KOLOM.surat]);
    });
  });
}

function siapkan() {
  var p = prop();
  siapkanData('SINUDIN - Data Pusat');
  rapikanKolom();
  daftarOpd().forEach(function (o) { diOpd(o, rapikanKolom); });
  var ada = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'tugasHarian'; });
  if (!ada) ScriptApp.newTrigger('tugasHarian').timeBased().everyDays(1).atHour(0).create();
  // Pemasangan dari sebelum ada super admin: akun pertama adalah pemilik aplikasi.
  var akun = baca(tabAkun(), KOLOM.akun);
  if (akun.length && !akun.some(function (a) { return a.peran === 'super'; })) {
    if (akun[0].peran !== 'admin' || akun[0].aktif !== 'ya') throw new Error('Akun pertama bukan admin aktif. Isi peran "super" pada satu akun di tab Akun.');
    denganKunci(function () {
      akun[0].peran = 'super';
      tulis(tabAkun(), KOLOM.akun, akun[0], akun[0]._baris);
      catat('sistem', 'Ubah akun', akun[0].username + ': super, aktif');
    });
    console.log('Super admin: ' + akun[0].username);
  }
  lupakanSuperLama();
  if (akun.length === 0) {
    if (!p.getProperty('KODE_PASANG')) {
      p.setProperty('KODE_PASANG', Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase());
    }
    console.log('Kode pemasangan untuk membuat akun admin pertama: ' + p.getProperty('KODE_PASANG'));
  } else {
    console.log('SINUDIN sudah siap.');
  }
  rapikanDrive();
}

// Super admin boleh mengoreksi semua surat, jadi tidak memerlukan nama lamanya: akun lama yang sudah nonaktif dan catatan pergantiannya dihapus. Surat tidak disentuh.
function lupakanSuperLama() {
  denganKunci(function () {
    var s = tabAkun(), l = tab('Log', KOLOM.log);
    baca(s, KOLOM.akun).filter(function (a) { return a.peran === 'super' && a.lama; }).forEach(function (a) {
      var lama = namaLama(a), ganti = lama.map(function (n) { return n + ' menjadi ' + a.username; });
      a.lama = '';
      tulis(s, KOLOM.akun, a, a._baris);
      baca(l, KOLOM.log).reverse().forEach(function (x) { if (x.aksi === 'Pindahkan akun' && ganti.indexOf(x.rincian) >= 0) l.deleteRow(x._baris); });
      lama.forEach(function (n) {
        var x = cariAkun(n);
        if (x && x.aktif !== 'ya') s.deleteRow(x._baris);
      });
    });
  });
}

// Dua akun yang langsung ada di setiap OPD. Isi baku: { 'subag.umum': { sandi, sandi_awal }, pelayanan: {...} }.
function akunAwal(baku) {
  return ['subag.umum', 'pelayanan'].map(function (n) {
    var b = baku && baku[n] || {};
    return akunBaru({ username: n, nama: AKUN_BAKU[n][1], sandi: b.sandi, sandi_awal: b.sandi_awal }, AKUN_BAKU[n][0], 'ya');
  });
}

function statusAplikasi() {
  return { perluPasang: !!prop().getProperty('KODE_PASANG'), banyakOpd: daftarOpd().length > 0 };
}

function pasangAdmin(p) {
  return denganKunci(function () {
    var kode = prop().getProperty('KODE_PASANG');
    if (!kode || baca(tabAkun(), KOLOM.akun).length) throw galat('Akun admin pertama sudah dibuat.');
    if (!samaPersis(String(p.kode || '').trim().toUpperCase(), kode)) throw galat('Kode pemasangan salah.');
    var a = akunBaru(p, 'super', 'tidak');
    if (p.opd || p.singkatan) pasangOpd(p);
    [a].concat(p.baku ? akunAwal(p.baku) : []).forEach(function (x) { tambah(tabAkun(), KOLOM.akun, x); });
    prop().deleteProperty('KODE_PASANG');
    catat(a.username, 'Pasang', 'Akun admin pertama dibuat');
    return { token: buatToken(a) };
  });
}

/* ---------- Daftar OPD, dikelola super admin ---------- */

// OPD selain OPD utama. Inisialnya menjadi awalan akun dan ikut tercetak di QR, jadi tidak pernah diganti.
function daftarOpd() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('DAFTAR_OPD') || '[]'); }
function simpanDaftarOpd(daftar) { PropertiesService.getScriptProperties().setProperty('DAFTAR_OPD', JSON.stringify(daftar)); }

// shortcut: membuka Sheet tiap OPD satu per satu, simpan jumlahnya di CacheService bila OPD lewat 40
function opdDaftar() {
  var t = tahunKini();
  var jumlah = function (masuk) { return tabSemua(t, masuk).reduce(function (n, s) { return n + Math.max(0, s.getLastRow() - 1); }, 0); };
  return [OPD_UTAMA].concat(daftarOpd()).map(function (o) {
    return diOpd(o, function () {
      var x = { opd: o, nama: profil().nama, utama: o === OPD_UTAMA };
      // Satu Sheet yang bermasalah tidak boleh menutup daftar OPD lain.
      try { x.keluar = jumlah(); x.masuk = jumlah(true); } catch (err) { console.error(o + ': ' + err); x.galat = 'Data tidak dapat dibuka'; }
      return x;
    });
  });
}

// OPD baru langsung siap dipakai: Sheet dan folder sendiri, lalu akun subag.umum dan pelayanan.
function opdBuat(p, u) {
  var opd = String(p.singkatan || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return denganKunci(function () {
    var baru = profilBaru(p);
    var daftar = daftarOpd();
    if (opd.length < 2) throw galat('Singkatan OPD minimal 2 huruf.');
    [OPD_UTAMA].concat(daftar).forEach(function (o) {
      if (o === opd || diOpd(o, profil).singkatan === baru.singkatan) throw galat('Singkatan ' + baru.singkatan + ' sudah dipakai ' + diOpd(o, profil).nama + '.');
    });
    var libur = diOpd(OPD_UTAMA, function () { return baca(tabLibur(), KOLOM.libur); });
    diOpd(opd, function () {
      siapkanData('SINUDIN - Data ' + baru.singkatan);
      DriveApp.getFileById(prop().getProperty('SHEET_ID')).moveTo(folderAplikasi());
      pasangOpd(p);
      tulisBanyak(tabLibur(), KOLOM.libur, libur);
      tulisBanyak(tabAkun(), KOLOM.akun, akunAwal(p.baku));
      catat(u.username, 'Tambah OPD', baru.nama);
    });
    // Didaftarkan paling akhir. Bila terputus di tengah, OPD belum muncul dan bisa dibuat ulang dengan singkatan yang sama.
    simpanDaftarOpd(daftar.concat(opd));
    diOpd(OPD_UTAMA, function () { catat(u.username, 'Tambah OPD', opd + ': ' + baru.nama); });
    return { opd: opd };
  });
}

// Untuk salah buat. OPD yang sudah punya surat tidak bisa dihapus.
function opdHapus(p, u) {
  return denganKunci(function () {
    var daftar = daftarOpd();
    if (daftar.indexOf(p.opd) < 0) throw galat('OPD ini tidak dapat dihapus.');
    var nama = diOpd(p.opd, function () {
      var isi = buku().getSheets().some(function (s) { return /^(Uji |Surat |Masuk )/.test(s.getName()) && s.getLastRow() > 1; });
      if (isi) throw galat('OPD ini sudah punya surat, jadi tidak dapat dihapus.');
      return profil().nama;
    });
    simpanDaftarOpd(daftar.filter(function (o) { return o !== p.opd; }));
    diOpd(p.opd, function () {
      var milik = prop();
      folderAplikasi().setTrashed(true); // Sheet-nya ikut, 30 hari di Sampah Drive
      Object.keys(milik.getProperties()).forEach(function (k) { milik.deleteProperty(k); });
    });
    diOpd(OPD_UTAMA, function () { catat(u.username, 'Hapus OPD', p.opd + ': ' + nama); });
    return {};
  });
}

/* ---------- Profil OPD ---------- */

function profil() { return Object.assign({}, PROFIL_AWAL, JSON.parse(prop().getProperty('PROFIL') || '{}')); }

function profilBaru(p) {
  var singkatan = String(p.singkatan || '').trim().toUpperCase();
  if (!/^[A-Z0-9.\-]{2,20}$/.test(singkatan)) throw galat('Singkatan di nomor surat terdiri dari 2 sampai 20 huruf atau angka, tanpa spasi. Contoh: BKPSDM.');
  var lama = profil();
  // Isian yang tidak dikirim memakai nilai yang berlaku sekarang.
  var isi = function (k, nama, maks) { return p[k] === undefined ? lama[k] : teks(p[k], nama, maks); };
  return {
    nama: teks(p.opd, 'Nama OPD', 100, true), singkatan: singkatan, sabtu: pilihan(p.sabtu || 'tidak', ['ya', 'tidak'], 'hari kerja'),
    nomor: polaNomor(p.nomor === undefined ? lama.nomor : p.nomor), tempat: isi('tempat', 'Tempat surat', 60),
    kepala: isi('kepala', 'Jabatan kepala daerah', 100), alamat_kepala: isi('alamat_kepala', 'Alamat kepala daerah', 300)
  };
}

function polaNomor(nilai) {
  var pola = teks(nilai, 'Pola nomor', 80, true);
  var kenal = ['kode', 'urut', 'akhiran', 'opd', 'bulan', 'tahun'];
  var ada = [];
  var sisa = pola.replace(/\{(\w+)(:[1-6])?\}/g, function (semua, nama) { ada.push(nama); return kenal.indexOf(nama) < 0 ? '{' : ''; });
  if (!/^[\w.\/ \-]*$/.test(sisa)) throw galat('Pola nomor hanya memakai huruf, angka, garis, titik, dan {' + kenal.join('} {') + '}.');
  ['kode', 'urut', 'akhiran', 'tahun'].forEach(function (k) {
    // Tanpa keempatnya, dua surat berbeda bisa bernomor sama.
    if (ada.indexOf(k) < 0) throw galat('Pola nomor harus memuat {' + k + '}.');
  });
  return pola;
}

// OPD selain Disdik tidak memakai isian awal Disdik.
function pasangOpd(p) {
  var baru = profilBaru(p);
  prop().setProperty('PROFIL', JSON.stringify(baru));
  if (baru.singkatan === PROFIL_AWAL.singkatan) return;
  prop().setProperty('KOP', JSON.stringify([KOP_AWAL[0], baru.nama.toUpperCase()]));
  var s = tabPenerima();
  for (var b = s.getLastRow(); b > 1; b--) s.deleteRow(b);
}

function profilSimpan(p, u) {
  var baru = profilBaru(p);
  return denganKunci(function () {
    prop().setProperty('PROFIL', JSON.stringify(baru));
    catat(u.username, 'Ubah profil OPD', [baru.nama, baru.singkatan, baru.nomor, baru.tempat, baru.kepala].join(' / '));
    return {};
  });
}

// Nomor terakhir sebelum pindah ke SINUDIN, per kode per tahun.
function awalNomor(t) { return JSON.parse(prop().getProperty('AWAL_' + t) || '{}'); }

function nomorAwal(p, u) {
  var k = cariKode(p.kode);
  var urut = Number(p.urut);
  if (!(urut >= 0 && urut <= 99999 && Math.floor(urut) === urut)) throw galat('Nomor terakhir berupa angka 0 sampai 99999.');
  return denganKunci(function () {
    var t = tahunKini();
    var ada = bacaSemua(t).some(function (r) { return r.kode === k.kode; });
    if (ada) throw galat('Kode ' + k.kode + ' sudah punya nomor di tahun ' + t + ', jadi nomor awalnya tidak dapat diubah.');
    var awal = awalNomor(t);
    awal[k.kode] = urut;
    prop().setProperty('AWAL_' + t, JSON.stringify(awal));
    catat(u.username, 'Nomor awal ' + t, k.kode + ': ' + urut);
    return {};
  });
}

// Untuk salah isi. Sesudah kodenya punya nomor, nomor awal sudah terpakai dan tidak bisa ditarik lagi.
function nomorAwalHapus(p, u) {
  return denganKunci(function () {
    var t = tahunKini();
    var awal = awalNomor(t);
    if (!Object.prototype.hasOwnProperty.call(awal, p.kode)) throw galat('Nomor awal kode itu tidak ditemukan.');
    if (bacaSemua(t).some(function (r) { return r.kode === p.kode; })) throw galat('Kode ' + p.kode + ' sudah punya nomor di tahun ' + t + ', jadi nomor awalnya tidak dapat dihapus.');
    var urut = awal[p.kode];
    delete awal[p.kode];
    prop().setProperty('AWAL_' + t, JSON.stringify(awal));
    catat(u.username, 'Hapus nomor awal ' + t, p.kode + ': ' + urut);
    return {};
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

function akunSesi(token) {
  var b = String(token || '').split('.');
  if (b.length !== 2 || !samaPersis(b[1], tandaTangan('sesi:' + b[0]))) return null;
  var isi = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b[0])).getDataAsString());
  var a = isi.s < Date.now() ? null : cariAkun(isi.u);
  return a && a.versi === isi.v && akunBerlaku(a) ? a : null;
}

// Rahasia tiap OPD berbeda, jadi sesi satu OPD tidak berlaku di OPD lain. Kecuali super admin, yang akunnya hanya ada di OPD utama.
function periksaSesi(token) {
  var a = akunSesi(token);
  if (!a && OPD_AKTIF) {
    a = diOpd(OPD_UTAMA, function () { return akunSesi(token); });
    if (a && a.peran !== 'super') a = null;
  }
  if (!a) throw galat('Sesi berakhir. Silakan masuk lagi.', 'SESI');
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
  if (akunBaku(username) && akunBaku(username)[0] === 'super') OPD_AKTIF = ''; // satu akun untuk semua OPD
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
  if (u.peran === 'super') OPD_AKTIF = '';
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

// Password awal disimpan terbaca agar bisa disalin lagi oleh pengelola akun, hanya sampai pemiliknya membuat password sendiri.
function pasangSandi(a, turunan, wajibGanti, awal) {
  a.sandi_awal = wajibGanti === 'ya' && /^[a-z0-9]{8,20}$/.test(String(awal || '')) ? awal : '';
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
    pengguna: { username: u.username, nama: u.nama, peran: u.peran, lama: namaLama(u), gantiSandi: u.ganti_sandi === 'ya' },
    hariIni: hariIni(),
    opd: u.peran === 'super' ? [OPD_UTAMA].concat(daftarOpd()) : undefined,
    banyakOpd: daftarOpd().length > 0,
    masaUji: kini < TAHUN_MULAI,
    tahunMulai: TAHUN_MULAI,
    tahun: daftarTahun().map(function (t) {
      return { tahun: t, terkunci: !tahunTerbuka(t), bukaSampai: t < kini ? bukaSampai(t) : 0 };
    }),
    kode: baca(tabKode(), KOLOM.kode).map(bersih),
    libur: baca(tabLibur(), KOLOM.libur).map(bersih),
    jenisCuti: JENIS_CUTI,
    dasarSaldo: DASAR_SALDO,
    penerima: baca(tabPenerima(), KOLOM.penerima).map(function (x) { return x.nama; }),
    kop: kop(),
    profil: profil(),
    awal: awalNomor(kini),
    naskah: pengaturanNaskah()
  };
}

function bersih(o) { delete o._baris; return o; }

/* ---------- Tahun ---------- */

// Selama masa uji, surat percobaan tahun berjalan dipisahkan dari buku resmi.
function masaUji(t) { return t < TAHUN_MULAI && t === tahunKini(); }
function namaTab(t) { return (masaUji(t) ? 'Uji ' : 'Surat ') + t; }

// Tab yang dibaca untuk satu tahun. Selama masa uji: salinan sementara dari Sheet lama, lalu surat percobaan.
function tabSemua(t, masuk) {
  var resmi = masuk ? 'Masuk ' + t : 'Surat ' + t;
  var aktif = masuk ? tabAgenda(t) : namaTab(t);
  var kolom = masuk ? KOLOM.agenda : KOLOM.surat;
  return (aktif === resmi ? [resmi] : [resmi, aktif]).map(function (n) { return tab(n, kolom); }).filter(Boolean);
}
function bacaSemua(t, masuk) {
  return tabSemua(t, masuk).reduce(function (hasil, s) { return hasil.concat(baca(s, masuk ? KOLOM.agenda : KOLOM.surat)); }, []);
}
function cariBaris(p, masuk) {
  var t = Number(p.tahun);
  var daftar = tabSemua(t, masuk);
  for (var i = 0; i < daftar.length; i++) {
    var r = baca(daftar[i], masuk ? KOLOM.agenda : KOLOM.surat).filter(function (x) { return x.kunci === p.kunci; })[0];
    if (r) return { s: daftar[i], r: r, t: t };
  }
  throw galat('Surat tidak ditemukan.');
}

// Data sementara masih ditimpa dari Sheet lama setiap dini hari. Hanya super admin yang boleh mengoreksinya; koreksinya dipertahankan saat ditimpa.
function sementara(t, masuk) {
  var sumber = masuk ? (typeof SUMBER_MASUK === 'undefined' ? {} : SUMBER_MASUK) : (typeof SUMBER === 'undefined' ? {} : SUMBER);
  return t < TAHUN_MULAI && !!sumber[t] && !prop().getProperty('IMPOR_' + (masuk ? 'MASUK_' : 'SURAT_') + t);
}
function dariRiwayat(r) { return r.kunci.indexOf('riwayat-') === 0; }
function wajibFinal(c, masuk, u) {
  if (u.peran !== 'super' && dariRiwayat(c.r) && sementara(c.t, masuk)) throw galat('Surat ini tidak dapat diubah.', 'KUNCI');
}

function daftarTahun() {
  var kini = tahunKini();
  var ada = buku().getSheets().map(function (s) { return /^Surat (\d{4})$/.exec(s.getName()); })
    .filter(Boolean).map(function (m) { return Number(m[1]); }).filter(function (t) { return t <= kini; });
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
    if (bukaSampai(t)) prop().setProperty('BUKA_' + t, String(Date.now()));
    catat(u.username, 'Kunci buku ' + t, '');
    return {};
  });
}

/* ---------- Surat ---------- */

function nomorSurat(kode, urut, tanggalSurat) {
  var t = Number(tanggalSurat.slice(0, 4));
  var k = /^([\d.]+)(.*)$/.exec(kode);
  var isi = { kode: k[1], akhiran: k[2], urut: String(urut), opd: profil().singkatan, tahun: String(t),
    bulan: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][Number(tanggalSurat.slice(5, 7)) - 1] };
  var nomor = profil().nomor.replace(/\{(\w+)(?::(\d))?\}/g, function (semua, nama, n) { return isi[nama].padStart(Number(n) || 0, '0'); });
  // Bagian yang kosong, misalnya {akhiran}, ikut menghilangkan garis miringnya.
  return (masaUji(t) ? 'UJI-' : '') + nomor.replace(/\/{2,}/g, '/').replace(/^\/|\/$/g, '');
}

function cariKode(kode) {
  var k = baca(tabKode(), KOLOM.kode).filter(function (x) { return x.kode === kode; })[0];
  if (!k) throw galat('Pilih kode surat.');
  return k;
}

function isianSurat(p, jenis, lama) {
  var o = { tanggal: tanggal(p.tanggal, 'Tanggal surat'), pihak: '', perihal: '', tujuan: '', mulai: '', selesai: '', kelompok: '', jenis_cuti: '', nip: '' };
  if (jenis === 'sk') {
    o.perihal = teks(p.perihal, 'Tentang', 1000, true);
  } else if (jenis === 'cuti') {
    o.nip = String(p.nip || '').replace(/\s/g, '');
    // Nama pada surat lama tidak ikut berubah saat data pegawai diperbarui.
    o.pihak = lama && lama.nip === o.nip && o.nip ? lama.pihak : cariPegawai(o.nip, true).nama;
    o.kelompok = profil().sabtu === 'ya' ? pilihan(p.kelompok, ['Dinas', 'PTK'], 'kelompok pegawai') : 'Dinas';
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
    if (potongJatah(o) && o.mulai.slice(0, 4) !== o.selesai.slice(0, 4)) {
      throw galat('Cuti tahunan yang melewati pergantian tahun dibuat dua nomor, karena jatahnya dihitung per tahun.');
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
  var naskah = p.naskah ? isiNaskah(p.naskah) : null;
  return denganKunci(function () {
    wajibTerbuka(t);
    var s = tab(namaTab(t), KOLOM.surat, true);
    var urut = awalNomor(t)[k.kode] || 0;
    var lama = null;
    baca(s, KOLOM.surat, 4).forEach(function (r) {
      if (r.kunci === p.kunci) lama = r;
      if (r.kode === k.kode) urut = Math.max(urut, Number(r.urut));
    });
    o.kunci = p.kunci;
    if (lama) {
      // Percobaan pertama bisa terputus setelah nomor terbit, sebelum isi suratnya tersimpan.
      if (naskah && !cariNaskah(t, o.kunci)) {
        var c = cariSurat({ tahun: t, kunci: o.kunci });
        if (milik(c.r, u)) { simpanNaskah(t, o.kunci, naskah, u); c.r.naskah = naskah.jenis; tulis(c.s, KOLOM.surat, c.r, c.r._baris); }
      }
      return { nomor: lama.nomor, cuti: potongJatah(o) ? wajibSisa(o) : null };
    }
    var cuti = null;
    if (potongJatah(o)) {
      wajibTenggat(o);
      cuti = wajibSisa(o);
    }
    o.kode = k.kode;
    o.urut = urut + 1;
    o.nomor = nomorSurat(k.kode, o.urut, o.tanggal);
    o.status = 'Aktif';
    o.dibuat_oleh = u.username;
    o.dibuat_pada = sekarang();
    o.naskah = naskah ? naskah.jenis : '';
    tambah(s, KOLOM.surat, o);
    if (naskah) simpanNaskah(t, o.kunci, naskah, u);
    return { nomor: o.nomor, cuti: cuti };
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
    var belumFinal = sementara(t);
    bacaSemua(t).reverse().forEach(function (r) {
      if (p.kode && r.kode !== p.kode) return;
      if (p.belum && (r.status === 'Batal' || r.berkas)) return;
      var isi = [r.nomor, r.pihak, r.perihal, r.tujuan, r.nip].join(' ').toLowerCase();
      if (!kata.every(function (w) { return isi.indexOf(w) >= 0; })) return;
      r.tahun = t;
      r.sementara = belumFinal && dariRiwayat(r);
      hasil.push(r);
    });
  });
  return halaman(hasil, p, function (r) {
    r.jenis = jenis[r.kode] || 'umum';
    r.lama = lamaHari(r, r.jenis, libur, r.tahun);
    r.berkas = keadaanBerkas(r.berkas);
  });
}

function halaman(hasil, p, lengkapi) {
  var hal = Math.max(1, Number(p.hal) || 1);
  var per = PILIHAN_BARIS.indexOf(Number(p.per)) >= 0 ? Number(p.per) : BARIS_PER_HALAMAN;
  return {
    jumlah: hasil.length,
    perHalaman: per,
    baris: hasil.slice((hal - 1) * per, hal * per).map(function (r) {
      if (lengkapi) lengkapi(r);
      return bersih(r);
    })
  };
}

// Super admin boleh mengoreksi semua surat. Peran lain hanya surat tahun berjalan, walau bukunya sedang dibuka sementara.
function wajibBolehKoreksi(c, u, hanyaMilik) {
  if (u.peran === 'super') return;
  if (c.t !== tahunKini()) throw galat('Surat ini tidak dapat diubah.', 'KUNCI');
  if (hanyaMilik && PERAN_TINGGI.indexOf(u.peran) < 0 && !milik(c.r, u)) {
    throw galat('Anda hanya dapat mengoreksi surat yang Anda buat sendiri. Hubungi admin.', 'HAK');
  }
}

function wajibBolehStatus(status, r, u) {
  if (status === r.status) throw galat('Surat ini sudah berstatus ' + status + '.');
  if (status === 'Aktif' && PERAN_TINGGI.indexOf(u.peran) < 0) throw galat('Surat batal hanya dapat dipulihkan admin.', 'HAK');
}

function terapkan(r, baru) {
  return Object.keys(baru).filter(function (k) { return baru[k] !== r[k]; }).map(function (k) {
    var teksnya = k + ': "' + r[k] + '" menjadi "' + baru[k] + '"';
    r[k] = baru[k];
    return teksnya;
  });
}

// Riwayat dari Sheet lama tidak selalu lengkap: hanya isian yang dikirim yang diganti, tanggal kosong berarti tetap.
function isianRiwayat(p, r) {
  var o = {};
  ['pihak', 'penugas', 'perihal', 'tujuan'].forEach(function (k) { if (p[k] !== undefined) o[k] = teks(p[k], 'Isian ' + k, 2000, !!r[k]); });
  ['tanggal', 'mulai', 'selesai'].forEach(function (k) { if (p[k] && p[k] !== r[k]) o[k] = tanggal(p[k], 'Tanggal'); });
  if ((o.mulai || o.selesai) && (o.selesai || r.selesai) < (o.mulai || r.mulai)) throw galat('Tanggal selesai lebih awal dari tanggal mulai.');
  return o;
}

function cariSurat(p) {
  return cariBaris(p, false);
}

function suratUbah(p, u) {
  var naskah = p.naskah ? isiNaskah(p.naskah) : null;
  return denganKunci(function () {
    var c = cariSurat(p);
    wajibBolehKoreksi(c, u, true);
    wajibFinal(c, false, u);
    var baru = dariRiwayat(c.r) ? isianRiwayat(p, c.r) : isianSurat(p, cariKode(c.r.kode).jenis, c.r);
    if (baru.tanggal && Number(baru.tanggal.slice(0, 4)) !== c.t) throw galat('Tanggal surat harus tetap di tahun ' + c.t + '.');
    if (!dariRiwayat(c.r)) wajibBolehUbahCuti(c.r, baru, u);
    if (naskah) {
      if (dariRiwayat(c.r)) throw galat('Surat dari Sheet lama tidak dapat ditulis di SINUDIN.');
      if (c.r.status === 'Batal') throw galat('Surat ini sudah dibatalkan.');
      baru.naskah = naskah.jenis;
    }
    var beda = terapkan(c.r, baru);
    if (naskah && simpanNaskah(c.t, c.r.kunci, naskah, u)) beda.push('isi surat');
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
    wajibBolehKoreksi(c, u, true);
    wajibBolehStatus(status, c.r, u);
    if (potongJatah(c.r) && c.r.nip) {
      if (status === 'Aktif') wajibSisa(c.r);
      else if (hariIni() >= c.r.mulai && PERAN_TINGGI.indexOf(u.peran) < 0) throw galat('Cuti ini sudah dimulai. Pembatalannya hanya oleh admin.', 'HAK');
    }
    c.r.status = status;
    c.r.alasan = status === 'Batal' ? alasan : '';
    simpanSurat(c, u);
    catat(u.username, (status === 'Batal' ? 'Batalkan ' : 'Pulihkan ') + c.r.nomor, alasan);
    return {};
  });
}

function simpanSurat(c, u) {
  wajibFinal(c, false, u);
  c.r.diubah_oleh = u.username;
  c.r.diubah_pada = sekarang();
  tulis(c.s, KOLOM.surat, c.r, c.r._baris);
}

/* ---------- Naskah ---------- */

// Isi surat disimpan bersama salinan template dan kopnya, jadi surat lama tidak berubah saat pengaturan diubah.
function tabNaskah(t, buat) { return tab((masaUji(t) ? 'Uji ' : '') + 'Naskah ' + t, KOLOM.naskah, buat); }

function isiNaskah(n) {
  if (!n.t || typeof n.t !== 'object' || !n.v || typeof n.v !== 'object') throw galat('Isi surat tidak terbaca. Muat ulang halaman.');
  var isi = JSON.stringify({ t: n.t, v: n.v, s: n.s || null, k: n.k || null, p: n.p || null });
  if (isi.length > MAKS_SEL) throw galat('Isi surat terlalu panjang. Pindahkan sebagian ke lampiran.');
  return { jenis: teks(n.t.nama, 'Jenis naskah', 100, true), isi: isi };
}

function cariNaskah(t, kunci) {
  return baca(tabNaskah(t), KOLOM.naskah).filter(function (x) { return x.kunci === kunci; })[0] || null;
}

function simpanNaskah(t, kunci, naskah, u) {
  var s = tabNaskah(t, true);
  var lama = cariNaskah(t, kunci);
  if (lama && lama.isi === naskah.isi) return false;
  var o = { kunci: kunci, jenis: naskah.jenis, isi: naskah.isi, diubah_oleh: u.username, diubah_pada: sekarang() };
  if (lama) tulis(s, KOLOM.naskah, o, lama._baris); else tambah(s, KOLOM.naskah, o);
  return true;
}

function naskahIsi(p, u) {
  var c = cariSurat(p);
  var n = cariNaskah(c.t, c.r.kunci);
  if (!n) throw galat('Isi surat ini tidak ditemukan.');
  var isi = JSON.parse(n.isi);
  if (SIFAT_TERTUTUP.indexOf(isi.v.sifat) >= 0 && PERAN_TINGGI.indexOf(u.peran) < 0 && !milik(c.r, u)) {
    throw galat('Surat ini bersifat ' + isi.v.sifat.toLowerCase() + '. Hanya pembuatnya dan admin yang dapat membukanya.', 'HAK');
  }
  return isi;
}

/* ---------- Pengaturan naskah ---------- */

function tabTemplate(buat) { return tab('Template', KOLOM.template, buat); }
function tabPenandatangan(buat) { return tab('Penandatangan', KOLOM.penandatangan, buat); }
function tabGambar(buat) { return tab('Gambar', KOLOM.gambar, buat); }

// Template bawaan ada di situs. Di sini hanya yang diubah atau ditambah OPD ini.
function pengaturanNaskah() {
  var gambar = {};
  baca(tabGambar(), KOLOM.gambar).forEach(function (g) { gambar[g.nama] = g.isi; });
  return {
    template: baca(tabTemplate(), KOLOM.template).map(function (r) { return Object.assign(JSON.parse(r.isi), { id: r.id, nama: r.nama, aktif: r.aktif }); }),
    penandatangan: baca(tabPenandatangan(), KOLOM.penandatangan).map(bersih),
    gambar: gambar
  };
}

function simpanBerId(s, kolom, o) {
  var lama = baca(s, kolom).filter(function (x) { return x.id === o.id; })[0];
  if (lama) tulis(s, kolom, o, lama._baris); else tambah(s, kolom, o);
  return !lama;
}

function hapusBerId(s, kolom, id) {
  var x = baca(s, kolom).filter(function (y) { return y.id === id; })[0];
  if (!x) throw galat('Data tidak ditemukan. Muat ulang halaman.');
  s.deleteRow(x._baris);
  return x;
}

function wajibId(id) {
  if (!/^[a-z0-9-]{2,40}$/.test(String(id || ''))) throw galat('Formulir tidak terbaca. Muat ulang halaman.');
  return id;
}

function templateSimpan(p, u) {
  var t = p.template || {};
  var isian = Array.isArray(t.isian) ? t.isian : [];
  var ada = {};
  isian.forEach(function (x) {
    if (!x || !/^[a-z][a-z0-9_]{0,40}$/.test(String(x.id))) throw galat('Nama isian harus diawali huruf.');
    if (ada[x.id]) throw galat('Isian "' + x.label + '" tertulis dua kali.');
    ada[x.id] = true;
  });
  if (!String(t.isi || '').trim()) throw galat('Isi template harus diisi.');
  var isi = {};
  ['kelompok', 'kertas', 'kop', 'kode', 'pihak', 'perihal', 'tujuan', 'isi'].forEach(function (k) { isi[k] = String(t[k] || ''); });
  isi.isian = isian;
  var o = { id: wajibId(p.id), nama: teks(p.nama, 'Nama template', 100, true), isi: JSON.stringify(isi), aktif: pilihan(p.aktif, ['ya', 'tidak'], 'status template'),
    diubah_oleh: u.username, diubah_pada: sekarang() };
  if (o.isi.length > 20000) throw galat('Template terlalu panjang.');
  return denganKunci(function () {
    simpanBerId(tabTemplate(true), KOLOM.template, o);
    catat(u.username, 'Simpan template surat', o.nama + (o.aktif === 'ya' ? '' : ', disembunyikan'));
    return {};
  });
}

function templateHapus(p, u) {
  return denganKunci(function () {
    var x = hapusBerId(tabTemplate(), KOLOM.template, p.id);
    catat(u.username, 'Hapus template surat', x.nama);
    return {};
  });
}

function penandatanganSimpan(p, u) {
  // Jabatan boleh dua baris: "a.n. Kepala Dinas" lalu "Sekretaris".
  var jabatan = String(p.jabatan || '').split('\n').slice(0, 5).map(function (b) { return teks(b, 'Jabatan', 150); }).filter(Boolean).join('\n');
  if (!jabatan) throw galat('Jabatan harus diisi.');
  var o = { id: wajibId(p.id), jabatan: jabatan, nama: teks(p.nama, 'Nama', 150, true), pangkat: teks(p.pangkat, 'Pangkat', 100), nip: teks(p.nip, 'NIP', 30),
    kop: pilihan(p.kop, ['opd', 'kepala'], 'kop surat'), aktif: pilihan(p.aktif, ['ya', 'tidak'], 'status penandatangan') };
  return denganKunci(function () {
    simpanBerId(tabPenandatangan(true), KOLOM.penandatangan, o);
    catat(u.username, 'Simpan penandatangan', o.nama + ', ' + jabatan.replace(/\n/g, ' '));
    return {};
  });
}

function penandatanganHapus(p, u) {
  return denganKunci(function () {
    var x = hapusBerId(tabPenandatangan(), KOLOM.penandatangan, p.id);
    catat(u.username, 'Hapus penandatangan', x.nama);
    return {};
  });
}

function gambarSimpan(p, u) {
  var nama = pilihan(p.nama, ['logo', 'logo2', 'lambang'], 'gambar');
  var isi = String(p.isi || '');
  if (isi && !/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(isi)) throw galat('Berkas harus berupa gambar.');
  if (nama === 'lambang' && u.peran !== 'super') throw galat('Lambang negara hanya diatur super admin.', 'HAK');
  if (isi.length > MAKS_SEL) throw galat('Gambar terlalu besar.');
  return denganKunci(function () {
    var s = tabGambar(true);
    var lama = baca(s, KOLOM.gambar).filter(function (x) { return x.nama === nama; })[0];
    if (!isi) { if (lama) s.deleteRow(lama._baris); }
    else if (lama) tulis(s, KOLOM.gambar, { nama: nama, isi: isi }, lama._baris);
    else tambah(s, KOLOM.gambar, { nama: nama, isi: isi });
    catat(u.username, (isi ? 'Ganti' : 'Hapus') + ' gambar kop', nama);
    return {};
  });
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
    var belumFinal = sementara(t, true);
    bacaSemua(t, true).reverse().forEach(function (r) {
      if (p.belum && (r.status === 'Batal' || r[p.belum === 'berkas' ? 'berkas' : 'disposisi'])) return;
      var isi = [r.agenda, r.nomor, r.asal, r.perihal, r.disposisi].join(' ').toLowerCase();
      if (!kata.every(function (w) { return isi.indexOf(w) >= 0; })) return;
      r.tahun = t;
      r.sementara = belumFinal && dariRiwayat(r);
      hasil.push(r);
    });
  });
  return halaman(hasil, p, function (r) { r.berkas = keadaanBerkas(r.berkas); });
}

function cariAgenda(p) {
  return cariBaris(p, true);
}

// Disposisi dan scan surat akhir Desember boleh menyusul di tahun berikutnya.
function wajibBolehMenyusul(t) {
  if (t !== tahunKini() - 1) wajibTerbuka(t);
}

function simpanAgenda(c, u) {
  wajibFinal(c, true, u);
  c.r.diubah_oleh = u.username;
  c.r.diubah_pada = sekarang();
  tulis(c.s, KOLOM.agenda, c.r, c.r._baris);
}

function agendaUbah(p, u) {
  var baru = isianAgenda(p);
  return denganKunci(function () {
    var c = cariAgenda(p);
    wajibBolehKoreksi(c, u);
    if (Number(baru.diterima.slice(0, 4)) !== c.t) throw galat('Tanggal diterima harus tetap di tahun ' + c.t + '.');
    var beda = terapkan(c.r, baru);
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
    if (u.peran !== 'super') wajibBolehMenyusul(c.t);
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
    wajibBolehKoreksi(c, u);
    wajibBolehStatus(status, c.r, u);
    c.r.status = status;
    c.r.alasan = status === 'Batal' ? alasan : '';
    simpanAgenda(c, u);
    catat(u.username, (status === 'Batal' ? 'Batalkan' : 'Pulihkan') + ' surat masuk ' + c.r.agenda, alasan);
    return {};
  });
}

/* ---------- Berkas ---------- */

// Id berkas Drive tidak dikirim ke browser, cukup keadaannya.
function keadaanBerkas(b) { return !b ? '' : b.indexOf('DILEPAS') === 0 ? 'dilepas' : 'ya'; }

function folderAnak(kunci, nama, induk) {
  var id = prop().getProperty(kunci);
  if (id) return DriveApp.getFolderById(id);
  var f = induk ? induk.createFolder(nama) : DriveApp.createFolder(nama);
  prop().setProperty(kunci, f.getId());
  return f;
}

function folderAplikasi() {
  if (!OPD_AKTIF) return folderAnak('FOLDER_APLIKASI', 'SINUDIN WEB APP');
  return folderAnak('FOLDER_APLIKASI', 'SINUDIN - ' + OPD_AKTIF.toUpperCase(), diOpd(OPD_UTAMA, folderAplikasi));
}
function folderInduk() { return folderAnak('FOLDER_BERKAS', 'SINUDIN - Berkas Surat', folderAplikasi()); }

// Hanya berkas buatan aplikasi ini yang dipindahkan. ID-nya tetap, jadi tautan dan data tidak berubah.
function rapikanDrive() {
  var p = prop();
  var f = folderAplikasi();
  var pindah = function (benda) {
    try { benda().moveTo(f); } catch (err) { console.error('Tidak dapat dipindahkan ke folder aplikasi: ' + err); }
  };
  [p.getProperty('SHEET_ID'), ScriptApp.getScriptId()].concat(JSON.parse(p.getProperty('DAFTAR_CADANGAN') || '[]')).forEach(function (id) {
    pindah(function () { return DriveApp.getFileById(id); });
  });
  if (p.getProperty('FOLDER_BERKAS')) pindah(folderInduk);
  console.log('Folder aplikasi: ' + f.getUrl());
}
function folderMasuk(t) { return folderAnak('FOLDER_MASUK_' + t, 'Surat masuk ' + t, folderInduk()); }
function folderKeluar(t, kode) {
  return folderAnak('FOLDER_KELUAR_' + t + '_' + kode, kode, folderAnak('FOLDER_KELUAR_' + t, 'Surat keluar ' + t, folderInduk()));
}
function namaBerkas(nomor) { return nomor.replace(/\//g, '-') + '.pdf'; }

function bacaPdf(isi, awal, maks) {
  isi = String(isi || '');
  if (isi.length > Math.ceil(maks / 3) * 4) throw galat('Berkas lebih dari 1 MB.');
  var bita = Utilities.base64Decode(isi);
  if (bita.length > maks) throw galat('Berkas lebih dari 1 MB.');
  if (awal && [37, 80, 68, 70].some(function (b, i) { return bita[i] !== b; })) throw galat('Berkas harus berupa PDF atau foto.');
  return bita;
}

function buangBerkas(id) {
  if (keadaanBerkas(id) !== 'ya') return;
  try { DriveApp.getFileById(id).setTrashed(true); } catch (err) { console.error('Berkas lama tidak dapat dibuang: ' + err); }
}

function kirimBerkas(r, p) {
  var b = keadaanBerkas(r.berkas);
  if (!b) throw galat('Scan surat ini belum diunggah.');
  if (b === 'dilepas') throw galat('Berkas surat ini sudah diarsipkan di luar SINUDIN.');
  var f = DriveApp.getFileById(r.berkas);
  var ukuran = f.getSize();
  if (ukuran <= POTONGAN) {
    var blob = f.getBlob();
    return { isi: Utilities.base64Encode(blob.getBytes()), jenis: blob.getContentType(), ukuran: ukuran };
  }
  var dari = Math.max(0, Math.floor(Number(p.dari)) || 0);
  if (dari >= ukuran) throw galat('Bagian berkas tidak ditemukan.');
  var jawab = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(r.berkas) + '?alt=media', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + dari + '-' + (Math.min(dari + POTONGAN, ukuran) - 1) },
    muteHttpExceptions: true
  });
  if (jawab.getResponseCode() !== 206) throw new Error('Drive menjawab ' + jawab.getResponseCode() + ' saat berkas diambil');
  return { isi: Utilities.base64Encode(jawab.getContent()), jenis: f.getMimeType(), ukuran: ukuran };
}

function agendaUnggah(p, u) {
  var bita = bacaPdf(p.isi, true, MAKS_BERKAS);
  return denganKunci(function () {
    var c = cariAgenda(p);
    wajibFinal(c, true, u);
    wajibBolehMenyusul(c.t);
    var lama = c.r.berkas;
    c.r.berkas = folderMasuk(c.t).createFile(Utilities.newBlob(bita, 'application/pdf', 'Surat masuk ' + c.r.agenda + ' - ' + c.t + '.pdf')).getId();
    simpanAgenda(c, u);
    buangBerkas(lama);
    catat(u.username, (lama ? 'Ganti' : 'Unggah') + ' scan surat masuk ' + c.r.agenda, '');
    return {};
  });
}

function agendaBerkas(p) { return kirimBerkas(cariAgenda(p).r, p); }
function suratBerkas(p) { return kirimBerkas(cariSurat(p).r, p); }

function suratUntukBerkas(p, u) {
  var c = cariSurat(p);
  wajibFinal(c, false, u);
  wajibBolehMenyusul(c.t);
  if (c.r.status === 'Batal') throw galat('Surat ini sudah dibatalkan.');
  return c;
}

function tautkanBerkas(c, id, u) {
  var lama = c.r.berkas;
  if (lama === id) return; // potongan terakhir terkirim ulang
  c.r.berkas = id;
  simpanSurat(c, u);
  buangBerkas(lama);
  catat(u.username, (lama ? 'Ganti' : 'Unggah') + ' berkas ' + c.r.nomor, '');
}

function suratUnggah(p, u) {
  var bita = bacaPdf(p.isi, true, MAKS_BERKAS);
  return denganKunci(function () {
    var c = suratUntukBerkas(p, u);
    tautkanBerkas(c, folderKeluar(c.t, c.r.kode).createFile(Utilities.newBlob(bita, 'application/pdf', namaBerkas(c.r.nomor))).getId(), u);
    return {};
  });
}

// SK sampai 100 MB: browser mengirim potongan, server meneruskannya ke satu sesi unggah Drive.
function suratUnggahBesar(p, u) {
  var total = Number(p.total), dari = Number(p.dari);
  if (!(total > MAKS_BERKAS && total <= MAKS_BERKAS_SK && Math.floor(total) === total)) throw galat('Berkas SK paling besar 100 MB.');
  if (!(dari >= 0 && dari < total && dari % POTONGAN === 0)) throw galat('Bagian berkas tidak terbaca. Unggah ulang.');
  var bita = bacaPdf(p.isi, dari === 0, POTONGAN);
  if (bita.length !== Math.min(POTONGAN, total - dari)) throw galat('Bagian berkas tidak lengkap. Unggah ulang.');
  var c = suratUntukBerkas(p, u);
  if (cariKode(c.r.kode).jenis !== 'sk') throw galat('Berkas lebih dari 1 MB. Hanya SK yang boleh lebih besar.');
  var ingatan = CacheService.getScriptCache();
  var kunci = 'UNGGAH_' + u.username + '_' + p.tahun + '_' + p.kunci + '_' + total;
  if (dari === 0) {
    var folder = denganKunci(function () { return folderKeluar(c.t, c.r.kode).getId(); });
    var mulai = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': 'application/pdf', 'X-Upload-Content-Length': String(total) },
      payload: JSON.stringify({ name: namaBerkas(c.r.nomor), mimeType: 'application/pdf', parents: [folder] })
    });
    if (mulai.getResponseCode() !== 200) throw new Error('Drive menjawab ' + mulai.getResponseCode() + ' saat unggahan dimulai');
    var kepala = mulai.getHeaders();
    ingatan.put(kunci, kepala.Location || kepala.location, 21600);
  }
  var alamat = ingatan.get(kunci);
  if (!alamat) throw galat('Unggahan terlalu lama terhenti. Unggah ulang dari awal.');
  var jawab = UrlFetchApp.fetch(alamat, {
    method: 'put', contentType: 'application/pdf', payload: bita, muteHttpExceptions: true, followRedirects: false,
    headers: { 'Content-Range': 'bytes ' + dari + '-' + (dari + bita.length - 1) + '/' + total }
  });
  var kodeJawab = jawab.getResponseCode();
  if (kodeJawab === 308) return { selesai: false };
  if (kodeJawab !== 200 && kodeJawab !== 201) throw new Error('Drive menjawab ' + kodeJawab + ' pada bagian ' + dari);
  var id = JSON.parse(jawab.getContentText()).id;
  denganKunci(function () { tautkanBerkas(suratUntukBerkas(p, u), id, u); });
  return { selesai: true };
}

/* ---------- Pengeluaran berkas ---------- */

function bolehDilepas(t) { return t <= tahunKini() - 2; }

function tabBerkas(t) {
  return tabSemua(t).map(function (s) { return [s, KOLOM.surat]; }).concat(tabSemua(t, true).map(function (s) { return [s, KOLOM.agenda]; }));
}

function berkasRingkas() {
  var p = prop();
  var tautan = function (kunci) { var id = p.getProperty(kunci); return id ? 'https://drive.google.com/drive/folders/' + id : ''; };
  var batas = DriveApp.getStorageLimit();
  return {
    akun: Session.getEffectiveUser().getEmail(), terpakai: DriveApp.getStorageUsed(), batas: batas,
    tahun: daftarTahun().map(function (t) {
      var o = { tahun: t, ada: 0, dilepas: 0, boleh: bolehDilepas(t), folder: [['Surat keluar', tautan('FOLDER_KELUAR_' + t)], ['Surat masuk', tautan('FOLDER_MASUK_' + t)]].filter(function (x) { return x[1]; }) };
      tabBerkas(t).forEach(function (x) {
        baca(x[0], x[1]).forEach(function (r) {
          var b = keadaanBerkas(r.berkas);
          if (b === 'ya') o.ada++;
          if (b === 'dilepas') o.dilepas++;
        });
      });
      return o;
    }).filter(function (o) { return o.ada || o.dilepas; })
  };
}

// Hanya berkas yang dibuang (30 hari di sampah Drive). Data surat tidak pernah dihapus.
function berkasLepas(p, u) {
  var t = Number(p.tahun);
  if (daftarTahun().indexOf(t) < 0 || !bolehDilepas(t)) throw galat('Hanya berkas dua tahun ke belakang atau lebih lama yang dapat dilepas.');
  if (p.tersimpan !== true || String(p.ketik) !== String(t)) throw galat('Pastikan salinan sudah tersimpan, lalu ketik tahunnya.');
  return denganKunci(function () {
    var jumlah = 0;
    tabBerkas(t).forEach(function (x) {
      var s = x[0], n = s.getLastRow() - 1;
      if (n < 1) return;
      var kolom = s.getRange(2, x[1].indexOf('berkas') + 1, n, 1);
      var nilai = kolom.getValues().map(function (v) {
        if (keadaanBerkas(String(v[0])) !== 'ya') return [String(v[0])];
        jumlah++;
        return ['DILEPAS ' + hariIni()];
      });
      kolom.setNumberFormat('@').setValues(nilai);
    });
    var semua = prop().getProperties();
    ['FOLDER_KELUAR_' + t, 'FOLDER_MASUK_' + t].forEach(function (k) {
      if (semua[k]) DriveApp.getFolderById(semua[k]).setTrashed(true);
    });
    Object.keys(semua).forEach(function (k) {
      if (k === 'FOLDER_MASUK_' + t || k === 'FOLDER_KELUAR_' + t || k.indexOf('FOLDER_KELUAR_' + t + '_') === 0) prop().deleteProperty(k);
    });
    catat(u.username, 'Lepas berkas tahun ' + t, jumlah + ' berkas');
    return { jumlah: jumlah };
  });
}

/* ---------- Lama hari ---------- */

function petaLibur() {
  var peta = {};
  baca(tabLibur(), KOLOM.libur).forEach(function (l) { peta[l.tanggal] = true; });
  return peta;
}

// Buku sebelum 2027 ditampilkan apa adanya, tanpa hitungan lama hari.
function lamaHari(r, jenis, libur, t) {
  if (!r.mulai || !r.selesai || dariRiwayat(r)) return '';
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

/* ---------- Pegawai dan sisa cuti ---------- */

function tabPegawai(buat) { return tab('Pegawai', KOLOM.pegawai, buat); }
// Selama masa uji sisa cuti dicatat terpisah, jadi tahun resmi mulai dari kosong.
function tabSaldo(buat) { return tab((masaUji(tahunKini()) ? 'Uji ' : '') + 'Saldo Cuti', KOLOM.saldo, buat); }
function potongJatah(r) { return Object.prototype.hasOwnProperty.call(TENGGAT_CUTI, r.jenis_cuti); }

function wajibNip(nilai) {
  var nip = String(nilai || '').replace(/\s/g, '');
  if (!/^\d{18}$/.test(nip)) throw galat('NIP terdiri dari 18 angka.');
  return nip;
}

function cariPegawai(nilai, wajibAktif) {
  var nip = wajibNip(nilai);
  var x = baca(tabPegawai(), KOLOM.pegawai).filter(function (r) { return r.nip === nip; })[0];
  if (!x) throw galat('NIP ' + nip + ' tidak ada di data pegawai. Minta admin menambahkannya di Pengaturan.');
  if (wajibAktif && x.aktif !== 'ya') throw galat(x.nama + ' tidak aktif di data pegawai. Hubungi admin.');
  return x;
}

function pegawaiDaftar() {
  return baca(tabPegawai(), KOLOM.pegawai).map(function (r) { return [r.nip, r.nama, r.jabatan, r.aktif, r.pangkat]; });
}

function pegawaiSimpan(p, u) {
  var o = { nip: wajibNip(p.nip), nama: teks(p.nama, 'Nama', 150, true), jabatan: teks(p.jabatan, 'Jabatan', 200), aktif: pilihan(p.aktif, ['ya', 'tidak'], 'status pegawai'), pangkat: teks(p.pangkat, 'Pangkat', 100) };
  return denganKunci(function () {
    var s = tabPegawai(true);
    var x = baca(s, KOLOM.pegawai).filter(function (r) { return r.nip === o.nip; })[0];
    if (p.baru && x) throw galat('NIP itu sudah ada atas nama ' + x.nama + '.');
    if (!p.baru && !x) throw galat('Pegawai tidak ditemukan.');
    if (x) tulis(s, KOLOM.pegawai, o, x._baris); else tambah(s, KOLOM.pegawai, o);
    catat(u.username, x ? 'Ubah pegawai' : 'Tambah pegawai', o.nip + ' ' + (x && x.nama !== o.nama ? x.nama + ' menjadi ' : '') + o.nama + (o.aktif === 'ya' ? '' : ', tidak aktif'));
    return {};
  });
}

// Apakah ada surat di buku mana pun yang memakai nilai ini.
function adaSurat(kolom, nilai) {
  return buku().getSheets().some(function (l) {
    return /^(Uji|Surat) \d{4}$/.test(l.getName()) && baca(l, KOLOM.surat).some(function (r) { return r[kolom] === nilai; });
  });
}

// Hanya untuk data yang salah masuk. Pegawai yang punya catatan cuti dinonaktifkan saja, agar kartu cutinya tetap bisa dibuka.
function pegawaiHapus(p, u) {
  return denganKunci(function () {
    var x = cariPegawai(p.nip);
    if (adaSurat('nip', x.nip) || baca(tabSaldo(), KOLOM.saldo).some(function (r) { return r.nip === x.nip; })) {
      throw galat(x.nama + ' punya catatan cuti, jadi tidak dapat dihapus. Ubah statusnya menjadi Tidak aktif.');
    }
    tabPegawai().deleteRow(x._baris);
    catat(u.username, 'Hapus pegawai', x.nip + ' ' + x.nama);
    return {};
  });
}

// Pegawai dicocokkan lewat NIP. Yang tidak ada di berkas baru dinonaktifkan, bukan dihapus, jadi data cutinya tetap utuh.
function pegawaiImpor(p, u) {
  if (!Array.isArray(p.baris) || !p.baris.length) throw galat('Tidak ada data pegawai di berkas ini.');
  if (p.baris.length > 10000) throw galat('Paling banyak 10.000 pegawai.');
  var ada = {};
  var masuk = p.baris.map(function (b) {
    var o = { nip: wajibNip(b && b[0]), nama: teks(b[1], 'Nama', 150, true), jabatan: teks(b[2], 'Jabatan', 200), aktif: 'ya', pangkat: teks(b[3], 'Pangkat', 100) };
    if (ada[o.nip]) throw galat('NIP ' + o.nip + ' tertulis dua kali di berkas.');
    ada[o.nip] = true;
    return o;
  });
  return denganKunci(function () {
    var s = tabPegawai(true);
    var lama = {};
    var tertinggal = [];
    baca(s, KOLOM.pegawai).forEach(function (r) { lama[r.nip] = r; if (!ada[r.nip]) tertinggal.push(r); });
    var hasil = {
      jumlah: masuk.length,
      baru: masuk.filter(function (o) { return !lama[o.nip]; }).length,
      nama: masuk.filter(function (o) { return lama[o.nip] && lama[o.nip].nama !== o.nama; }).map(function (o) { return [o.nip, lama[o.nip].nama, o.nama]; }),
      nonaktif: tertinggal.filter(function (r) { return r.aktif === 'ya'; }).map(function (r) { return [r.nip, r.nama]; })
    };
    if (p.periksa) return hasil;
    // Berkas tanpa kolom pangkat tidak menghapus pangkat yang sudah diisi.
    masuk.forEach(function (o) { if (!o.pangkat && lama[o.nip]) o.pangkat = lama[o.nip].pangkat; });
    tertinggal.forEach(function (r) { r.aktif = 'tidak'; });
    tulisBanyak(s, KOLOM.pegawai, masuk.concat(tertinggal));
    catat(u.username, 'Perbarui data pegawai', hasil.jumlah + ' pegawai: ' + hasil.baru + ' baru, ' + hasil.nama.length + ' ganti nama, ' + hasil.nonaktif.length + ' dinonaktifkan');
    return hasil;
  });
}

// Semua cuti aktif yang dimulai pada tahun t, per NIP. Buku sebelum 2027 tidak memuat NIP.
function cutiPerNip(t) {
  var libur = petaLibur();
  var hasil = {};
  [t - 1, t, t + 1].forEach(function (x) {
    if (x < TAHUN_MULAI && !masaUji(x)) return;
    baca(tab(namaTab(x), KOLOM.surat), KOLOM.surat).forEach(function (r) {
      if (!r.nip || r.status !== 'Aktif' || Number(r.mulai.slice(0, 4)) !== t) return;
      (hasil[r.nip] = hasil[r.nip] || []).push({ kunci: r.kunci, nomor: r.nomor, jenis: r.jenis_cuti, mulai: r.mulai, selesai: r.selesai,
        kelompok: r.kelompok, lama: lamaHari(r, 'cuti', libur, x), potong: potongJatah(r) });
    });
  });
  Object.keys(hasil).forEach(function (n) { hasil[n].sort(function (a, b) { return a.mulai < b.mulai ? -1 : a.mulai > b.mulai ? 1 : 0; }); });
  return hasil;
}

function saldoTahun(t) {
  var peta = {};
  baca(tabSaldo(), KOLOM.saldo).forEach(function (r) { if (Number(r.tahun) === t) peta[r.nip] = r; });
  return peta;
}

function hitungCuti(saldo, daftar, kecuali) {
  var terpakai = (daftar || []).reduce(function (n, c) { return n + (c.potong && c.kunci !== kecuali ? c.lama : 0); }, 0);
  return { awal: saldo ? Number(saldo.awal) : null, terpakai: terpakai, sisa: saldo ? Number(saldo.awal) - terpakai : null };
}

function hitungNip(nip, t, kecuali) { return hitungCuti(saldoTahun(t)[nip], cutiPerNip(t)[nip], kecuali); }

function wajibSisa(o) {
  var t = Number(o.mulai.slice(0, 4));
  var lama = lamaHari(o, 'cuti', petaLibur(), t);
  if (!lama) throw galat('Tidak ada hari kerja pada tanggal cuti itu.');
  var h = hitungNip(o.nip, t, o.kunci);
  if (h.sisa === null) throw galat('Isi dulu sisa cuti awal tahun ' + t + ' untuk ' + o.pihak + '.');
  if (lama > h.sisa) throw galat('Sisa cuti ' + t + ' ' + o.pihak + ' tinggal ' + Math.max(0, h.sisa) + ' hari, sedangkan cuti ini ' + lama + ' hari kerja.');
  return { tahun: t, lama: lama, sisa: h.sisa - lama };
}

function wajibTenggat(o) {
  var hari = TENGGAT_CUTI[o.jenis_cuti];
  var batas = new Date(Date.parse(o.mulai + 'T00:00:00Z') - hari * 86400000).toISOString().slice(0, 10);
  if (hariIni() <= batas) return;
  throw galat(hari ? 'Nomor cuti tahunan diminta paling lambat ' + hari + ' hari sebelum mulai. Untuk keperluan mendadak, pilih Tahunan - Tidak Terencana.'
    : 'Cuti tahunan tidak terencana dicatat paling lambat pada hari pertama cuti.');
}

function wajibBolehUbahCuti(r, baru, u) {
  if (!potongJatah(r) && !potongJatah(baru)) return;
  if (!['nip', 'mulai', 'selesai', 'jenis_cuti', 'kelompok'].some(function (k) { return baru[k] !== r[k]; })) return;
  if (u.peran !== 'super') {
    // Cuti tidak terencana boleh dicatat pada hari H, jadi salah ketiknya juga boleh dibetulkan hari itu.
    var mulai = potongJatah(r) && (TENGGAT_CUTI[r.jenis_cuti] ? hariIni() >= r.mulai : hariIni() > r.mulai);
    if (mulai) throw galat('Cuti ini sudah dimulai, jadi tidak dapat diubah lagi.', 'KUNCI');
    if (potongJatah(baru) && (baru.jenis_cuti !== r.jenis_cuti || baru.nip !== r.nip || baru.mulai < r.mulai)) wajibTenggat(baru);
  }
  if (r.status === 'Aktif' && potongJatah(baru)) {
    baru.kunci = r.kunci;
    wajibSisa(baru);
  }
}

function statusPegawai(nip) { return Number(nip.slice(12, 14)) > 12 ? 'PPPK' : 'PNS'; }

function cutiSisa(p) {
  var x = cariPegawai(p.nip);
  var t = Number(p.tahun);
  if (!(t >= 2000 && t < 2100)) throw galat('Pilih tahun.');
  var saldo = saldoTahun(t)[x.nip];
  var daftar = cutiPerNip(t)[x.nip] || [];
  var h = hitungCuti(saldo, daftar);
  var guru = /^GURU\b/i.test(x.jabatan);
  var pppk = statusPegawai(x.nip) === 'PPPK';
  var ingat = [];
  if (guru && pppk) ingat.push('Guru PPPK di sekolah yang mendapat libur dianggap sudah memakai cuti tahunannya (Peraturan BKN 7/2022 Pasal 10).');
  if (!pppk && (t - 1) + '01' < x.nip.slice(8, 14)) ingat.push('Cuti tahunan diberikan setelah bekerja 1 tahun terus-menerus. Menurut NIP, pegawai ini diangkat ' + x.nip.slice(12, 14) + '/' + x.nip.slice(8, 12) + '.');
  if (!pppk && daftar.some(function (c) { return c.jenis === 'Besar'; })) ingat.push('PNS yang memakai cuti besar tidak berhak atas cuti tahunan di tahun yang sama.');
  return {
    nip: x.nip, nama: x.nama, jabatan: x.jabatan, status: statusPegawai(x.nip), tahun: t,
    kelompok: guru ? 'PTK' : daftar.length ? daftar[daftar.length - 1].kelompok : '',
    awal: h.awal, terpakai: h.terpakai, sisa: h.sisa, sisaLalu: hitungNip(x.nip, t - 1).sisa,
    dasar: saldo ? saldo.dasar : '', berkas: saldo ? keadaanBerkas(saldo.berkas) : '',
    dicatat: saldo ? { oleh: saldo.dibuat_oleh, pada: saldo.dibuat_pada } : null, cuti: daftar, ingat: ingat
  };
}

function cutiDaftar(p) {
  var t = Number(p.tahun);
  var kata = String(p.cari || '').toLowerCase().split(/\s+/).filter(Boolean);
  var saldo = saldoTahun(t);
  var cuti = cutiPerNip(t);
  var hasil = baca(tabPegawai(), KOLOM.pegawai).filter(function (r) {
    var isi = (r.nip + ' ' + r.nama).toLowerCase();
    return (r.aktif === 'ya' || saldo[r.nip]) && kata.every(function (w) { return isi.indexOf(w) >= 0; });
  }).map(function (r) {
    var h = hitungCuti(saldo[r.nip], cuti[r.nip]);
    return { nip: r.nip, nama: r.nama, jabatan: r.jabatan, awal: h.awal, terpakai: h.terpakai, sisa: h.sisa };
  }).filter(function (r) {
    return !p.belum || (p.belum === 'belum' ? r.awal === null : r.awal !== null && (p.belum === 'isi' || r.sisa <= 0));
  });
  // Yang sudah punya catatan tampil lebih dulu.
  return halaman(hasil.filter(function (r) { return r.awal !== null; }).concat(hasil.filter(function (r) { return r.awal === null; })), p);
}

function cutiBerkas(p) {
  var s = saldoTahun(Number(p.tahun))[String(p.nip)];
  if (!s) throw galat('Sisa cuti belum diisi.');
  return kirimBerkas(s, p);
}

// Petugas mengisi satu kali per pegawai per tahun. Perubahan sesudahnya hanya oleh admin, dengan alasan.
function cutiSaldo(p, u) {
  var x = cariPegawai(p.nip, true);
  var t = Number(p.tahun);
  if (t !== tahunKini() && t !== tahunKini() + 1 && u.peran !== 'super') throw galat('Sisa cuti hanya diisi untuk tahun berjalan.');
  var awal = /^\d{1,2}$/.test(String(p.awal)) ? Number(p.awal) : -1;
  if (awal < 0 || awal > 24) throw galat('Sisa cuti diisi 0 sampai 24 hari kerja.');
  var dasar = '';
  if (awal > HAK_CUTI) {
    dasar = pilihan(p.dasar, Object.keys(DASAR_SALDO), 'dasar sisa cuti lebih dari ' + HAK_CUTI + ' hari');
    if (awal > DASAR_SALDO[dasar]) throw galat(dasar + ': paling banyak ' + DASAR_SALDO[dasar] + ' hari kerja termasuk jatah tahun ini.');
  }
  var bita = p.isi ? bacaPdf(p.isi, true, MAKS_BERKAS) : null;
  return denganKunci(function () {
    var s = tabSaldo(true);
    var lama = saldoTahun(t)[x.nip];
    if (lama && PERAN_TINGGI.indexOf(u.peran) < 0) throw galat('Sisa cuti awal tahun ini sudah diisi. Perubahan hanya oleh admin.', 'HAK');
    var alasan = lama ? teks(p.alasan, 'Alasan', 300, true) : '';
    if (awal > HAK_CUTI) {
      if (!bita && !(lama && lama.berkas)) throw galat('Lampirkan dokumen cuti tahun lalu sebagai bukti sisa cuti lebih dari ' + HAK_CUTI + ' hari.');
      var lalu = hitungNip(x.nip, t - 1).sisa;
      if (lalu !== null && awal - HAK_CUTI > Math.max(0, lalu)) {
        throw galat('Menurut catatan SINUDIN, sisa cuti ' + (t - 1) + ' ' + x.nama + ' hanya ' + Math.max(0, lalu) + ' hari. Sisa awal ' + t + ' paling banyak ' + (HAK_CUTI + Math.max(0, lalu)) + ' hari.');
      }
    }
    var terpakai = hitungNip(x.nip, t).terpakai;
    if (awal < terpakai) throw galat('Cuti yang sudah dipakai ' + terpakai + ' hari, jadi sisa awal tidak boleh kurang dari itu.');
    var o = lama || { tahun: t, nip: x.nip, dibuat_oleh: u.username, dibuat_pada: sekarang() };
    var sebelum = lama ? lama.awal : '';
    var buang = lama && (bita || awal <= HAK_CUTI) ? lama.berkas : '';
    o.awal = awal;
    o.dasar = dasar;
    if (awal <= HAK_CUTI) o.berkas = '';
    else if (bita) {
      o.berkas = folderAnak('FOLDER_CUTI_' + t, 'Bukti sisa cuti ' + t, folderInduk())
        .createFile(Utilities.newBlob(bita, 'application/pdf', 'Sisa cuti ' + t + ' - ' + x.nip + '.pdf')).getId();
    }
    if (lama) {
      o.diubah_oleh = u.username;
      o.diubah_pada = sekarang();
      tulis(s, KOLOM.saldo, o, lama._baris);
    } else tambah(s, KOLOM.saldo, o);
    if (buang) buangBerkas(buang);
    catat(u.username, (lama ? 'Ubah' : 'Isi') + ' sisa cuti ' + t, x.nip + ' ' + x.nama + ': ' + (lama ? sebelum + ' menjadi ' : '') + awal + ' hari' + (alasan ? '. ' + alasan : ''));
    return {};
  });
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
  if (!/^[a-z0-9._]{2,30}$/.test(a.username)) throw galat('Nama bidang 2 sampai 30 huruf kecil, angka, titik, atau garis bawah.');
  wajibPeranBaku(a.username, peran);
  if (OPD_AKTIF && peran === 'super') throw galat('Super admin hanya satu untuk semua OPD.');
  pasangSandi(a, p.sandi, wajibGanti, p.sandi_awal);
  return a;
}

function akunBaku(username) { return Object.prototype.hasOwnProperty.call(AKUN_BAKU, username) ? AKUN_BAKU[username] : null; }
function wajibPeranBaku(username, peran) {
  var b = akunBaku(username);
  if (b && b[0] !== peran) throw galat('Akun ' + username + ' adalah akun baku dan perannya tetap ' + { super: 'Super admin', admin: 'Admin dinas', fo: 'Operator pelayanan' }[b[0]] + '.');
}

function akunDaftar(p, u) {
  return baca(tabAkun(), KOLOM.akun).map(function (a) {
    return { username: a.username, nama: a.nama, peran: a.peran, aktif: a.aktif, berakhir: a.berakhir, berlaku: akunBerlaku(a), lama: namaLama(a),
      sandi_awal: u.peran === 'super' || PERAN_TINGGI.indexOf(a.peran) < 0 ? a.sandi_awal : '' };
  });
}

function akunBuat(p, u) {
  var a = akunBaru(p, peranBoleh(p.peran, u), 'ya');
  return denganKunci(function () {
    if (cariAkun(a.username) || diwarisi(a.username)) throw galat('Username ' + a.username + ' sudah dipakai.');
    tambah(tabAkun(), KOLOM.akun, a);
    catat(u.username, 'Buat akun', a.username + ' sebagai ' + a.peran);
    return {};
  });
}

function peranBoleh(peran, u) {
  pilihan(peran, SEMUA.concat('super'), 'peran');
  if (PERAN_TINGGI.indexOf(peran) >= 0 && u.peran !== 'super') throw galat('Akun admin hanya dapat diatur super admin.', 'HAK');
  return peran;
}

function akunLain(p, u) {
  if (p.username === u.username) throw galat('Akun sendiri tidak dapat diubah dari sini.');
  var a = cariAkun(p.username);
  if (!a) throw galat('Akun tidak ditemukan.');
  peranBoleh(a.peran, u);
  return a;
}

function akunUbah(p, u) {
  return denganKunci(function () {
    var a = akunLain(p, u);
    a.nama = teks(p.nama, 'Nama', 100, true);
    a.peran = peranBoleh(p.peran, u);
    if (OPD_AKTIF && a.peran === 'super') throw galat('Super admin hanya satu untuk semua OPD.');
    wajibPeranBaku(a.username, a.peran);
    a.aktif = pilihan(p.aktif, ['ya', 'tidak'], 'status akun');
    a.berakhir = a.peran === 'tamu' ? tanggal(p.berakhir, 'Tanggal berakhir') : '';
    tulis(tabAkun(), KOLOM.akun, a, a._baris);
    catat(u.username, 'Ubah akun', a.username + ': ' + a.peran + ', ' + (a.aktif === 'ya' ? 'aktif' : 'nonaktif'));
    return {};
  });
}

function namaLama(a) { return String(a.lama || '').split(',').filter(Boolean); }
// Surat yang dibuat dengan akun lama tetap milik akun bidang penggantinya.
function milik(r, u) { return !!r.dibuat_oleh && [u.username].concat(namaLama(u)).indexOf(r.dibuat_oleh) >= 0; }

// Memindahkan akun ke nama bidang. Akun lama dinonaktifkan, bukan dihapus, agar namanya di catatan tetap jelas dan tidak dipakai lagi.
function akunPindah(p, u) {
  return denganKunci(function () {
    var diri = p.username === u.username;
    var a = diri ? cariAkun(u.username) : akunLain(p, u);
    if (a.aktif !== 'ya') throw galat('Akun ini sudah tidak aktif.');
    var bidang = String(p.bidang || '').trim().toLowerCase();
    if (akunBaku(a.username)) throw galat('Nama akun baku ' + a.username + ' tidak dapat diganti.');
    if (bidang === a.username) throw galat('Nama barunya sama dengan yang sekarang.');
    var tujuan = cariAkun(bidang);
    if (tujuan) {
      if (diri) throw galat('Akun ' + bidang + ' sudah ada. Pilih nama lain untuk akun Anda.');
      peranBoleh(tujuan.peran, u);
      if (tujuan.aktif !== 'ya') throw galat('Akun ' + bidang + ' sudah tidak aktif. Pilih nama lain.');
      if (p.gabung !== true) return { ada: true, nama: tujuan.nama };
    }
    if (!tujuan && diwarisi(bidang)) throw galat('Username ' + bidang + ' sudah dipakai.');
    var baru = tujuan || akunBaru({ username: bidang, nama: p.nama, sandi: p.sandi, sandi_awal: p.sandi_awal, berakhir: a.berakhir }, a.peran, diri ? 'tidak' : 'ya');
    baru.lama = namaLama(baru).concat(namaLama(a), a.username).join(',');
    if (tujuan) tulis(tabAkun(), KOLOM.akun, baru, baru._baris); else tambah(tabAkun(), KOLOM.akun, baru);
    a.aktif = 'tidak';
    a.sandi_awal = '';
    tulis(tabAkun(), KOLOM.akun, a, a._baris);
    catat(u.username, 'Pindahkan akun', a.username + ' menjadi ' + bidang);
    return diri ? { token: buatToken(baru) } : {};
  });
}

function akunSandi(p, u) {
  return denganKunci(function () {
    var a = akunLain(p, u);
    pasangSandi(a, p.sandi, 'ya', p.sandi_awal);
    tulis(tabAkun(), KOLOM.akun, a, a._baris);
    catat(u.username, 'Ganti password akun', a.username);
    return {};
  });
}

// Nama yang suratnya sudah diwariskan ke akun lain tidak boleh dipakai ulang walau akunnya dihapus.
function diwarisi(username) { return baca(tabAkun(), KOLOM.akun).some(function (a) { return namaLama(a).indexOf(username) >= 0; }); }

// Hanya baris akun yang dihapus. Surat dan catatannya tetap menyimpan nama pembuatnya.
function akunHapus(p, u) {
  return denganKunci(function () {
    var a = akunLain(p, u);
    if (akunBaku(a.username) && a.peran === 'super') throw galat('Akun ' + a.username + ' tidak dapat dihapus.');
    tabAkun().deleteRow(a._baris);
    catat(u.username, 'Hapus akun', a.username);
    return {};
  });
}

/* ---------- Pengaturan ---------- */

function kodeSimpan(p, u) {
  var kode = String(p.kode || '').trim().toUpperCase();
  if (!/^\d{3}(\.\d{1,3}){0,5}[A-Z]{0,4}$/.test(kode)) throw galat('Kode diawali 3 angka, boleh bertingkat dengan titik atau diikuti huruf. Contoh: 420, 420SK, atau 400.3.5.');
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

// Nomor yang sudah terbit tidak boleh kehilangan kodenya, jadi hanya kode yang belum pernah dipakai yang bisa dihapus.
function kodeHapus(p, u) {
  return denganKunci(function () {
    var k = cariKode(p.kode);
    if (adaSurat('kode', k.kode)) throw galat('Kode ' + k.kode + ' sudah punya surat, jadi tidak dapat dihapus. Ubah statusnya menjadi Tidak dipakai lagi.');
    tabKode().deleteRow(k._baris);
    var t = tahunKini();
    var awal = awalNomor(t);
    delete awal[k.kode];
    prop().setProperty('AWAL_' + t, JSON.stringify(awal));
    catat(u.username, 'Hapus kode', k.kode + ' ' + k.nama);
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

/* ---------- Buku rekap ---------- */

function kop() { return JSON.parse(prop().getProperty('KOP') || 'null') || KOP_AWAL; }

function kopSimpan(p, u) {
  var baris = (Array.isArray(p.baris) ? p.baris : []).slice(0, 6).map(function (b) { return teks(b, 'Baris kop', 200); }).filter(Boolean);
  if (baris.length < 2) throw galat('Kop berisi minimal nama pemerintah daerah dan nama dinas.');
  return denganKunci(function () {
    prop().setProperty('KOP', JSON.stringify(baris));
    catat(u.username, 'Ubah kop surat', baris.join(' / '));
    return {};
  });
}

// Saat buku terakhir terkunci: 1 Januari, atau saat pembukaan sementara berakhir.
function dikunciPada(t) {
  var waktu = Math.max(Date.parse((t + 1) + '-01-01T00:00:00+07:00'), Number(prop().getProperty('BUKA_' + t) || 0));
  return Utilities.formatDate(new Date(waktu), ZONA, 'yyyy-MM-dd HH:mm:ss');
}

function rekap(t, hanyaKode, ringkas) {
  if (daftarTahun().indexOf(t) < 0) throw galat('Buku tahun ini tidak ada.');
  var terkunci = !tahunTerbuka(t) && !sementara(t);
  var libur = petaLibur();
  var perKode = {};
  // Surat percobaan tidak masuk buku.
  baca(tab('Surat ' + t, KOLOM.surat), KOLOM.surat).forEach(function (r) {
    if (hanyaKode && r.kode !== hanyaKode) return;
    (perKode[r.kode] = perKode[r.kode] || []).push(r);
  });
  var bagian = baca(tabKode(), KOLOM.kode).filter(function (k) { return perKode[k.kode]; }).map(function (k) {
    var baris = perKode[k.kode].sort(function (a, b) { return a.urut - b.urut; }).map(function (r) {
      return [r.nomor, r.tanggal, r.pihak, r.penugas, r.perihal, r.tujuan, r.mulai, r.selesai, lamaHari(r, k.jenis, libur, t), r.status];
    });
    var o = { kode: k.kode, nama: k.nama, jenis: k.kode === '800NT' ? 'tugas' : k.jenis, jumlah: baris.length,
      pertama: baris[0][0], terakhir: baris[baris.length - 1][0], baris: [], tanda: '' };
    if (ringkas) return o;
    o.baris = baris;
    // Tanda dihitung dari isi, jadi QR lama tidak cocok lagi bila data berubah setelah dicetak.
    if (terkunci) o.tanda = tandaTangan('rekap:' + encodeURIComponent(JSON.stringify([t, k.kode, baris]))).slice(0, 20);
    return o;
  }).sort(function (a, b) { return a.kode < b.kode ? -1 : 1; });
  return { tahun: t, terkunci: terkunci, dikunci: terkunci ? dikunciPada(t) : '', bagian: bagian };
}

function bukuIsi(p) { return rekap(Number(p.tahun), String(p.kode || ''), p.ringkas === true); }

function bukuCek(p) {
  var hasil = rekap(Number(p.tahun), String(p.kode || '-'));
  var b = hasil.bagian[0];
  if (!b) throw galat('Rekap pada QR ini tidak ditemukan di SINUDIN.');
  hasil.sah = !!b.tanda && samaPersis(String(p.tanda || ''), b.tanda);
  return hasil;
}

/* ---------- Impor riwayat ---------- */

var KOLOM_ASAL = {
  pihak: ['PENERIMA', 'NAMA LENGKAP', 'YANG DITUGASKAN'], penugas: ['YANG MENUGASKAN'],
  perihal: ['PERIHAL', 'TENTANG', 'DALAM RANGKA'], tujuan: ['TEMPAT TUJUAN', 'TEMPAT'],
  mulai: ['TANGGAL MULAI', 'TANGGAL BERANGKAT'], selesai: ['TANGGAL SELESAI', 'TANGGAL KEMBALI'],
  tanggal: ['TANGGAL SURAT', 'TANGGAL SK'], nomor: ['NOMOR SURAT', 'NOMOR LENGKAP SURAT'], nomor_urut: ['NOMOR URUT', 'NOMOR URUT SURAT', 'NOMOR URUT SK'],
  asal: ['ASAL SURAT'], disposisi: ['DISPOSISI KEPADA'], berkas: ['UPLOAD SCAN SURAT', 'UPLOAD SCAN SK'],
  waktu: ['TIMESTAMP', 'STEMPEL WAKTU'], pembuat: ['EMAIL ADDRESS', 'ALAMAT EMAIL']
};

// Membaca satu Sheet lama. Sheet lama tidak pernah ditulis.
function bacaAsal(id, namaTabAsal) {
  var b = SpreadsheetApp.openById(id);
  var zona = b.getSpreadsheetTimeZone();
  var semua = namaTabAsal ? [b.getSheetByName(namaTabAsal)] : b.getSheets();
  for (var i = 0; i < semua.length; i++) {
    if (!semua[i] || semua[i].getLastRow() < 1) continue;
    var rentang = semua[i].getDataRange();
    var nilai = rentang.getValues();
    var tampak = rentang.getDisplayValues();
    var judul = tampak[0].map(function (x) { return x.trim().toUpperCase(); });
    if (!judul.some(function (x) { return x === 'PERIHAL' || x === 'NOMOR SURAT' || KOLOM_ASAL.berkas.indexOf(x) >= 0; })) continue;
    var letak = {};
    Object.keys(KOLOM_ASAL).forEach(function (k) {
      letak[k] = judul.reduce(function (ada, x, j) { return ada < 0 && KOLOM_ASAL[k].indexOf(x) >= 0 ? j : ada; }, -1);
    });
    return tampak.slice(1).map(function (baris, n) {
      var o = { _baris: n + 2 };
      Object.keys(letak).forEach(function (k) {
        var j = letak[k];
        if (j < 0) { o[k] = ''; return; }
        var v = nilai[n + 1][j];
        var tanggalAsli = Object.prototype.toString.call(v) === '[object Date]';
        o[k] = tanggalAsli ? Utilities.formatDate(v, zona, k === 'waktu' ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd') : baris[j].replace(/^[\s=]+/, '').trim();
      });
      return o;
    }).filter(function (o) { return o.pihak || o.perihal || o.tanggal || o.asal; });
  }
  throw new Error('Tab data tidak ditemukan di Sheet ' + id);
}

function asalKeSurat(o, kode, t, ke) {
  var m = /^(\d{3})\/(\d+)\/(?:([A-Z]+)\/)?DISDIK\/(\d{4})$/.exec(o.nomor);
  if (!m || m[1] + (m[3] || '') !== kode || Number(m[2]) !== ke) {
    throw new Error('Rekap ' + kode + ' tahun ' + t + ' baris ' + o._baris + ': nomor "' + o.nomor + '" bukan urutan ke-' + ke + '. Tidak ada data yang diimpor.');
  }
  var nomor = o.nomor.slice(0, -4) + t; // tahun yang salah tulis mengikuti tahun buku
  return {
    kunci: 'riwayat-' + t + '-' + kode + '-' + ke, kode: kode, urut: ke, nomor: nomor, nomor_asli: nomor === o.nomor ? '' : o.nomor,
    tanggal: o.tanggal, pihak: o.pihak, penugas: o.penugas, perihal: o.perihal, tujuan: o.tujuan, mulai: o.mulai, selesai: o.selesai,
    status: 'Aktif', dibuat_oleh: o.pembuat, dibuat_pada: o.waktu
  };
}

function tulisBanyak(s, kolom, daftar) {
  if (!daftar.length) return;
  if (daftar.length + 1 > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), daftar.length + 1 - s.getMaxRows());
  var lebih = s.getLastRow() - 1 - daftar.length;
  s.getRange(2, 1, daftar.length, kolom.length).setNumberFormat('@').setValues(daftar.map(function (o) {
    return kolom.map(function (k) { return o[k] === undefined || o[k] === null ? '' : String(o[k]); });
  }));
  if (lebih > 0) s.getRange(daftar.length + 2, 1, lebih, kolom.length).clearContent();
}

// Impor hanya boleh menimpa hasil impor sebelumnya, bukan surat yang dibuat di SINUDIN.
function tabImpor(nama, kolom) {
  var s = tab(nama, kolom, true);
  if (!baca(s, kolom, 1).every(dariRiwayat)) throw new Error('Tab "' + nama + '" berisi surat buatan SINUDIN. Impor dibatalkan.');
  return s;
}

// Koreksi super admin pada data sementara menggantikan baris dari Sheet lama.
function pertahankanKoreksi(s, kolom, daftar) {
  var koreksi = {};
  baca(s, kolom).forEach(function (r) { if (r.diubah_oleh) koreksi[r.kunci] = r; });
  return daftar.map(function (x) {
    var r = koreksi[x.kunci];
    if (!r) return x;
    r.berkas = r.berkas || x.berkas;
    return r;
  });
}

function imporSurat(t, sumber) {
  var jumlah = [];
  var semua = Object.keys(sumber).sort().reduce(function (hasil, kode) {
    var baris = bacaAsal(sumber[kode][0], sumber[kode][1]).map(function (o, i) { return asalKeSurat(o, kode, t, i + 1); });
    jumlah.push(kode + '=' + baris.length);
    return hasil.concat(baris);
  }, []);
  // Diurutkan menurut waktu agar surat terbaru tampil paling atas di daftar.
  var waktu = function (r) { return r.dibuat_pada || r.tanggal; };
  semua.sort(function (a, b) { return waktu(a) < waktu(b) ? -1 : waktu(a) > waktu(b) ? 1 : a.urut - b.urut; });
  return denganKunci(function () {
    var s = tabImpor('Surat ' + t, KOLOM.surat);
    var salinan = petaSalinan(t);
    semua.forEach(function (r) { r.berkas = salinan[r.kode + '/' + r.urut] || ''; });
    tulisBanyak(s, KOLOM.surat, pertahankanKoreksi(s, KOLOM.surat, semua));
    return 'Surat ' + t + ': ' + semua.length + ' surat. ' + jumlah.join(', ');
  });
}

function idBerkas(tautan) { var m = /[-\w]{25,}/.exec(tautan); return m ? m[0] : ''; }

// Arsip dipasangkan ke nomor urut hanya bila tanggal dan asal/perihalnya cocok dengan tepat satu surat. Sisanya tetap masuk sebagai baris ARSIP.
function imporMasuk(t, sumber) {
  var sama = function (a, b) { a = a.toLowerCase().replace(/[^a-z0-9]/g, ''); return !!a && a === b.toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var jadi = function (o, agenda) {
    return { kunci: 'riwayat-masuk-' + t + '-' + agenda, agenda: agenda, diterima: (o.waktu || o.tanggal).slice(0, 10), tanggal: o.tanggal, nomor: o.nomor,
      asal: o.asal, perihal: o.perihal, disposisi: o.disposisi, berkas: idBerkas(o.berkas), status: 'Aktif', dibuat_oleh: o.pembuat, dibuat_pada: o.waktu };
  };
  var catatan = bacaAsal(sumber[0]).map(function (o) { return jadi(o, o.nomor_urut); });
  var arsip = bacaAsal(sumber[1]);
  var calon = arsip.map(function (a) {
    var c = catatan.filter(function (x) { return x.tanggal === a.tanggal && (sama(x.asal, a.asal) || sama(x.perihal, a.perihal)); });
    return c.length === 1 ? c[0] : null;
  });
  var sisa = [];
  arsip.forEach(function (a, i) {
    var x = calon[i];
    if (!x || calon.filter(function (y) { return y === x; }).length > 1) {
      var y = jadi(a, 'ARSIP-0' + (sisa.length + 1));
      y.kunci = 'riwayat-masuk-' + t + '-arsip-' + (y.berkas || a._baris); // nomor ARSIP bisa bergeser saat diimpor ulang
      sisa.push(y);
      return;
    }
    x.nomor = a.nomor; x.disposisi = a.disposisi; x.berkas = idBerkas(a.berkas);
  });
  var salinan = {};
  baca(tab('Berkas Lama ' + t, KOLOM.berkasLama), KOLOM.berkasLama).forEach(function (r) { salinan[r.asal] = r.salinan; });
  sisa.concat(catatan).forEach(function (x) { salinArsip(x, t, salinan); });
  return denganKunci(function () {
    var s = tabImpor('Masuk ' + t, KOLOM.agenda);
    tulisBanyak(s, KOLOM.agenda, pertahankanKoreksi(s, KOLOM.agenda, sisa.concat(catatan)));
    return 'Surat masuk ' + t + ': ' + catatan.length + ' catatan, ' + (arsip.length - sisa.length) + ' arsip terpasang, ' + sisa.length + ' arsip berdiri sendiri';
  });
}

// Mengimpor tahun yang belum final. Tahun berjalan hanya salinan sementara yang ditimpa setiap dini hari;
// setelah tahunnya selesai, impor terakhir menjadi final. Aman dijalankan berulang. Alamat Sheet lama ada di berkas Sumber.gs.
function imporRiwayat() {
  if (typeof SUMBER === 'undefined') return;
  var kerja = function (jenis, daftar, jalan) {
    Object.keys(daftar).map(Number).filter(function (t) { return t <= tahunKini() && t < TAHUN_MULAI; }).forEach(function (t) {
      var kunci = 'IMPOR_' + jenis + '_' + t;
      if (prop().getProperty(kunci)) return;
      if (t === tahunKini()) {
        // Salinan sebelumnya tetap dipakai bila Sheet lama sedang bermasalah.
        try { console.log('Sementara. ' + jalan(t, daftar[t])); } catch (err) { console.error('Impor sementara gagal: ' + err); }
        return;
      }
      var pesan = jalan(t, daftar[t]);
      prop().setProperty(kunci, sekarang());
      console.log(pesan);
      denganKunci(function () { catat('sistem', 'Impor riwayat', pesan); });
    });
  };
  kerja('SURAT', SUMBER, imporSurat);
  kerja('MASUK', typeof SUMBER_MASUK === 'undefined' ? {} : SUMBER_MASUK, imporMasuk);
}

// Scan lama disalin ke folder berkas SINUDIN agar ikut terunduh saat dilepas. Berkas di sistem lama tidak disentuh.
// Yang sudah pernah disalin dicatat di tab Berkas Lama, agar impor berulang tidak menyalin lagi.
function salinArsip(x, t, salinan) {
  if (!x.berkas) return;
  if (salinan[x.berkas]) { x.berkas = salinan[x.berkas]; return; }
  try {
    var asal = x.berkas;
    x.berkas = DriveApp.getFileById(x.berkas).makeCopy('Surat masuk ' + x.agenda + ' - ' + t, folderMasuk(t)).getId();
    salinan[asal] = x.berkas;
    var baris = { kode: 'MASUK', urut: x.agenda, tanggal: x.tanggal, asal: asal, salinan: x.berkas };
    denganKunci(function () { tambah(tab('Berkas Lama ' + t, KOLOM.berkasLama, true), KOLOM.berkasLama, baris); });
  } catch (err) {
    console.error('Scan surat masuk ' + x.agenda + ' tahun ' + t + ' tidak dapat disalin: ' + err);
    x.berkas = '';
  }
}

/* ---------- Berkas surat keluar dari sistem lama ---------- */

// Menyalin scan lama ke folder SINUDIN secara bertahap, lalu menautkannya ke nomor surat setelah riwayat tahunnya diimpor.
// Pasangannya kode dan nomor urut yang diketik saat mengunggah. Aman dijalankan berulang.
function berkasLama() {
  if (typeof SUMBER_BERKAS === 'undefined') return;
  var batas = Date.now() + 200000; // satu eksekusi Apps Script paling lama 6 menit
  Object.keys(SUMBER_BERKAS).map(Number).filter(function (t) { return t < TAHUN_MULAI && t <= tahunKini() && !bolehDilepas(t); }).forEach(function (t) {
    var hasil = salinBerkasLama(t, SUMBER_BERKAS[t], batas);
    hasil.ditautkan = tautkanBerkasLama(t);
    console.log('Berkas lama ' + t + ': ' + JSON.stringify(hasil));
  });
}

function salinBerkasLama(t, sumber, batas) {
  var s = denganKunci(function () { return tab('Berkas Lama ' + t, KOLOM.berkasLama, true); });
  var ada = {};
  baca(s, KOLOM.berkasLama).forEach(function (r) { ada[r.kode + '/' + r.urut] = r; });
  var hasil = { berkas: 0, disalin: 0, sisa: 0, gagal: [], tanpaNomor: [] };
  Object.keys(sumber).sort().forEach(function (kode) {
    var pilih = {};
    bacaAsal(sumber[kode]).forEach(function (o) {
      var id = idBerkas(o.berkas);
      if (!id) return;
      if (!/^\d+$/.test(o.nomor_urut) || !Number(o.nomor_urut)) { hasil.tanpaNomor.push(kode + ' baris ' + o._baris); return; }
      pilih[Number(o.nomor_urut)] = { kode: kode, urut: Number(o.nomor_urut), tanggal: o.tanggal, asal: id }; // unggahan terakhir yang dipakai
    });
    Object.keys(pilih).forEach(function (urut) {
      var x = pilih[urut];
      var lama = ada[kode + '/' + urut];
      hasil.berkas++;
      if (lama && lama.asal === x.asal) return;
      if (Date.now() > batas) { hasil.sisa++; return; }
      try {
        var asal = DriveApp.getFileById(x.asal);
        var akhiran = /\.\w{2,5}$/.exec(asal.getName());
        x.salinan = asal.makeCopy(kode + '-0' + urut + (akhiran ? akhiran[0].toLowerCase() : ''), folderKeluar(t, kode)).getId();
        denganKunci(function () { tulis(s, KOLOM.berkasLama, x, lama ? lama._baris : s.getLastRow() + 1); });
        hasil.disalin++;
      } catch (err) {
        hasil.gagal.push(kode + '/' + urut + ': ' + err);
      }
    });
  });
  return hasil;
}

function petaSalinan(t) {
  var peta = {};
  baca(tab('Berkas Lama ' + t, KOLOM.berkasLama), KOLOM.berkasLama).forEach(function (r) { peta[r.kode + '/' + r.urut] = r.salinan; });
  return peta;
}

// Hanya mengisi surat yang belum punya berkas, jadi unggahan baru di SINUDIN tidak tertimpa.
function tautkanBerkasLama(t) {
  return denganKunci(function () {
    var surat = tab('Surat ' + t, KOLOM.surat);
    if (!surat || surat.getLastRow() < 2) return 0;
    var salinan = petaSalinan(t);
    var jumlah = 0;
    var nilai = baca(surat, KOLOM.surat).map(function (r) {
      var id = salinan[r.kode + '/' + r.urut];
      if (r.berkas || !id) return [r.berkas];
      jumlah++;
      return [id];
    });
    if (jumlah) {
      surat.getRange(2, KOLOM.surat.indexOf('berkas') + 1, nilai.length, 1).setNumberFormat('@').setValues(nilai);
      catat('sistem', 'Tautkan berkas lama ' + t, jumlah + ' berkas');
    }
    return jumlah;
  });
}

// Dijalankan dari editor. Menghapus buku masa uji beserta berkasnya; seluruh Sheet dicadangkan dulu dan berkas masuk sampah Drive.
function hapusUji() {
  denganKunci(function () {
    var t = tahunKini();
    if (!masaUji(t)) throw new Error('Masa uji sudah selesai.');
    cadangkan('SINUDIN - Cadangan sebelum hapus data uji ' + hariIni());
    var jumlah = tabBerkas(t).filter(function (x) { return x[0].getName().indexOf('Uji ') === 0; }).map(function (x) {
      var baris = baca(x[0], x[1]);
      baris.forEach(function (r) { buangBerkas(r.berkas); });
      buku().deleteSheet(x[0]);
      return baris.length;
    });
    baca(tabSaldo(), KOLOM.saldo).forEach(function (r) { buangBerkas(r.berkas); });
    if (tabSaldo()) buku().deleteSheet(tabSaldo());
    if (tabNaskah(t)) buku().deleteSheet(tabNaskah(t));
    catat('sistem', 'Hapus data uji ' + t, jumlah.join(' dan ') + ' surat');
    console.log('Data uji dihapus: ' + jumlah.join(' dan ') + ' surat');
  });
}

/* ---------- Pemicu otomatis ---------- */

// Berjalan setiap dini hari: membuka buku tahun baru, cadangan akhir tahun, dan cadangan mingguan.
function tugasHarian() {
  tugasOpd();
  // Kegagalan satu OPD tidak menghambat OPD lain.
  daftarOpd().forEach(function (o) {
    try { diOpd(o, tugasOpd); } catch (err) { console.error('Tugas harian ' + o + ' gagal: ' + err); }
  });
  // Setelah buku dibuka, agar kegagalan impor tidak menghambat tahun baru. Scan disalin dulu agar impor memakai unggahan terbaru.
  try { berkasLama(); } finally { imporRiwayat(); }
}

function tugasOpd() {
  denganKunci(function () {
    var t = tahunKini();
    // Buku tahun depan disiapkan sejak Desember, agar input pertama 1 Januari tidak berebut membuat tab.
    [t, sekarang().slice(5, 7) === '12' ? t + 1 : t].forEach(function (x) {
      if (x < TAHUN_MULAI) return;
      tab('Surat ' + x, KOLOM.surat, true);
      tab('Masuk ' + x, KOLOM.agenda, true);
    });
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
  return DriveApp.getFileById(prop().getProperty('SHEET_ID')).makeCopy(nama, folderAplikasi()).getId();
}
