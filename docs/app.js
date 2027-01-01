'use strict';

/* ---------- Alat bantu ---------- */

const $ = s => document.querySelector(s);
const dialog = $('#dialog');
// Akun ditulis opd@bidang. Akun lama tanpa awalan, tautan tanpa ?opd=, dan QR tanpa akhiran memakai OPD utama.
const OPD_UTAMA = window.SINUDIN_OPD_UTAMA;
function opdTautan() {
  if (location.hash.startsWith('#cek=')) return location.hash.split('.')[3] || OPD_UTAMA;
  return new URLSearchParams(location.search).get('opd');
}
const opdSah = o => o && /^[a-z0-9]{2,20}$/.test(o) ? o : OPD_UTAMA;
let banyakOpd = false; // diisi server
// Satu-satunya akun tanpa awalan OPD: di atas semua OPD, dengan satu sesi yang berlaku di OPD mana pun.
const SUPER = 'amd.udin';
const kunciSesi = (o = opd) => o === OPD_UTAMA ? 'sinudin' : 'sinudin-sesi-' + o;
let opd = opdSah(opdTautan() ?? localStorage.getItem('sinudin-opd'));
let sesi = localStorage.getItem(kunciSesi()) || '';
const akunLengkap = (bidang, o = opd) => bidang === SUPER ? SUPER : `${o}@${bidang}`;
function pilihOpd(baru) {
  opd = baru;
  localStorage.setItem('sinudin-opd', opd);
  sesi = localStorage.getItem(kunciSesi()) || '';
}
let D = null; // data awal dari server
let kabarWaktu;

// Semua teks masuk lewat textContent, sehingga isi surat tidak pernah dibaca sebagai HTML.
function h(tag, atribut, ...isi) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atribut || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...isi.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  return el;
}
// Logo bergerak, diam bila perangkat meminta gerakan dikurangi.
const logo = alt => h('picture', { class: 'logo' }, h('source', { media: '(prefers-reduced-motion: reduce)', srcset: 'gambar/sinudin.png?2' }), h('img', { src: 'gambar/sinudin.webp', alt }));
const ikon = (nama, isi) => h('i', { class: `${isi ? 'ph-fill' : 'ph'} ph-${nama}`, 'aria-hidden': 'true' });
const tombol = (teks, klik, { gaya = '', i, tipe = 'button' } = {}) => h('button', { type: tipe, class: 'tombol ' + gaya, onclick: klik }, i && ikon(i), teks);
const tombolIkon = (i, label, klik) => h('button', { type: 'button', class: 'tombol ikon', 'aria-label': label, title: label, onclick: klik }, ikon(i));
const isian = (label, el, bantuan) => h('label', { class: 'isian' }, h('span', {}, label), el, bantuan && h('small', {}, bantuan));
const input = (name, lain) => h('input', { name, required: true, ...lain });
// Label dipasang lewat for, bukan membungkus, agar tombol mata tidak ikut terbaca sebagai nama isian.
function isianSandi(label, name, lain, bantuan) {
  const id = 'isian-' + name, el = input(name, { id, type: 'password', ...lain });
  const mata = tombolIkon('eye', 'Lihat password', () => {
    const lihat = el.type === 'password', nama = lihat ? 'Sembunyikan password' : 'Lihat password';
    el.type = lihat ? 'text' : 'password';
    mata.replaceChildren(ikon(lihat ? 'eye-slash' : 'eye'));
    mata.title = nama; mata.setAttribute('aria-label', nama);
  });
  return h('div', { class: 'isian' }, h('span', {}, h('label', { for: id }, label)), h('div', { class: 'sandi' }, el, mata), bantuan && h('small', {}, bantuan));
}
const pilih = (name, daftar, nilai, lain) => {
  const el = h('select', { name, ...lain }, daftar.map(([v, t]) => h('option', { value: v }, t)));
  if (nilai !== undefined) el.value = nilai;
  return el;
};

// Tanggal riwayat yang salah tulis di Sheet lama ditampilkan apa adanya.
const tgl = (t, bulan = 'short') => t && !/^\d{4}-\d\d-\d\d/.test(t) ? t : t ? new Date(t.slice(0, 10) + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: bulan, year: 'numeric', timeZone: 'UTC' }) : '';
// Sebelum login, situs yang dipakai banyak OPD tidak menyebut satu dinas.
const namaOpd = () => D?.profil?.nama || (banyakOpd ? 'Pemerintah Daerah' : 'Dinas Pendidikan');
const hakCipta = () => '\u00a9 Disdik 2023\u20132027 | Pemerintah Daerah Kabupaten Solok Selatan';
const sabtuKerja = () => D.profil?.sabtu !== 'tidak';
const PERAN = { super: 'Super admin', admin: 'Admin dinas', petugas: 'Operator bidang (surat keluar)', fo: 'Operator pelayanan (surat keluar dan masuk)', tamu: 'Tamu pemeriksa' };
// Akun yang selalu ada di tiap OPD, sama dengan AKUN_BAKU di server.
const AKUN_BAKU = { [SUPER]: ['super', 'Super Admin'], 'subag.umum': ['admin', 'Subbagian Umum'], pelayanan: ['fo', 'Pelayanan'] };
const KELOMPOK = { get Dinas() { return namaOpd(); }, PTK: 'Pendidik dan Tenaga Kependidikan' };

const tenang = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Pergantian isi dengan perpindahan halus. Browser lama langsung berganti tanpa animasi.
function ganti(kerja) {
  if (!document.startViewTransition || tenang()) return kerja();
  document.startViewTransition(kerja).ready.catch(() => {});
}

// Angka berputar seperti stempel nomor otomatis, lalu menjadi teks biasa yang dapat disalin.
function rodaNomor(nomor) {
  const el = h('output', { 'aria-label': nomor }, nomor);
  if (tenang()) return el;
  let ke = 0;
  const putaran = [];
  // Dipecah per bagian agar baris hanya putus setelah garis miring.
  el.replaceChildren(...nomor.split(/(?<=\/)/).map(bagian => h('span', { class: 'bagian-nomor' }, [...bagian].map(c => {
    if (!/\d/.test(c)) return h('span', { 'aria-hidden': 'true' }, c);
    const pita = h('span', { class: 'pita' }, [...'01234567890123456789'].slice(0, 11 + Number(c)).map(a => h('span', {}, a)));
    putaran.push([pita, ke++]);
    return h('span', { class: 'roda', 'aria-hidden': 'true' }, pita);
  }))));
  requestAnimationFrame(() => Promise.all(putaran.map(([pita, i]) => pita.animate(
    [{ transform: 'translateY(0)' }, { transform: `translateY(-${(pita.childElementCount - 1) / pita.childElementCount * 100}%)` }],
    { duration: 620 + i * 45, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' }).finished)).then(() => el.replaceChildren(nomor), () => {}));
  return el;
}

const kerangka = n => h('div', { class: 'kerangka', role: 'status', 'aria-label': 'Memuat' }, Array.from({ length: n }, () => h('span')));

const IKON_KODE = { '000': 'envelope-simple', '020': 'armchair', '050': 'chart-bar', '090': 'suitcase-rolling', 420: 'graduation-cap', '420SK': 'seal-check', 800: 'identification-card', 810: 'shopping-cart', 850: 'calendar-check', 900: 'coins' };
const ikonKode = kode => h('span', { class: 'keping' }, ikon(IKON_KODE[kode] || 'file-text'));

function kabari(teks) {
  $('#kabar').replaceChildren(h('p', {}, teks));
  clearTimeout(kabarWaktu);
  kabarWaktu = setTimeout(() => $('#kabar').replaceChildren(), 3500);
}

async function salin(teks, nama = 'Nomor') {
  try { await navigator.clipboard.writeText(teks); kabari(nama + ' disalin'); }
  catch { kabari(`Tidak bisa menyalin. Tekan lama ${nama.toLowerCase()}nya untuk menyalin.`); }
}

/* ---------- Server ---------- */

async function minta(aksi, data, batas) {
  try { return await mintaKe(opd, aksi, data, batas); } catch (err) {
    if (err.jenis === 'SESI') { keluar(err.message); }
    if (err.jenis === 'OPD') { pilihOpd(OPD_UTAMA); keluar(err.message); }
    if (err.jenis === 'GANTI_SANDI') { location.reload(); }
    throw err;
  }
}

async function mintaKe(o, aksi, data, batas = 60000) {
  if (!window.SINUDIN_SERVER) throw new Error('Alamat server belum diisi di config.js.');
  let r;
  try {
    const jawab = await fetch(window.SINUDIN_SERVER, {
      method: 'POST',
      body: JSON.stringify({ aksi, data, opd: o, token: sesi }),
      signal: AbortSignal.timeout(batas)
    });
    r = await jawab.json();
  } catch {
    throw Object.assign(new Error('Tidak terhubung ke server. Periksa internet, lalu coba lagi.'), { jenis: 'JARINGAN' });
  }
  if (r.ok) return r.data;
  throw Object.assign(new Error(r.pesan), { jenis: r.jenis });
}

async function turunkan(username, sandi) {
  const enc = new TextEncoder(), nama = username.trim().toLowerCase();
  const kunci = await crypto.subtle.importKey('raw', enc.encode(sandi), 'PBKDF2', false, ['deriveBits']);
  const bit = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 310000, salt: enc.encode('sinudin|' + nama) }, kunci, 256);
  return [...new Uint8Array(bit)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Formulir dengan pesan galat dan tombol yang terkunci selama menyimpan.
function formulir(isi, teksTombol, kirim, i) {
  const galat = h('p', { class: 'galat', role: 'alert' });
  const kirimkan = tombol(teksTombol, null, { gaya: 'utama', tipe: 'submit', i });
  return h('form', {
    class: 'formulir',
    onsubmit: async e => {
      e.preventDefault();
      if (kirimkan.disabled) return;
      galat.textContent = '';
      kirimkan.disabled = true;
      const asli = [...kirimkan.childNodes];
      kirimkan.replaceChildren('Sebentar...');
      try { await kirim(Object.fromEntries(new FormData(e.target))); }
      catch (err) { galat.textContent = err.message; }
      finally { kirimkan.disabled = false; kirimkan.replaceChildren(...asli); }
    }
  }, isi, galat, kirimkan);
}

function bukaDialog(judul, ...isi) {
  dialog.classList.remove('lebar');
  dialog.replaceChildren(h('div', { class: 'kotak' },
    h('div', { class: 'kepala' }, h('h2', { id: 'judul-dialog' }, judul), tombolIkon('x', 'Tutup', () => dialog.close())), ...isi));
  dialog.setAttribute('aria-labelledby', 'judul-dialog');
  if (!dialog.open) dialog.showModal();
}

const POLA_BIDANG = '[A-Za-z0-9._]{2,30}', KET_BIDANG = '2 sampai 30 huruf, angka, titik, atau garis bawah';
const HARI_KERJA = [['tidak', 'Senin sampai Jumat'], ['ya', 'Ada pegawai yang juga bekerja Sabtu']];

/* ---------- Masuk ---------- */

function halamanMasuk(judul, form, pesan) {
  dialog.close();
  const songket = h('canvas', { 'aria-hidden': 'true' });
  $('#app').replaceChildren(h('div', { class: 'masuk' },
    h('div', { class: 'muka' },
      h('div', { class: 'alam' }, songket, h('img', { src: 'gambar/masuk.webp?3', alt: '' })),
      h('div', { class: 'lambang' }, h('img', { src: 'gambar/solsel.png', alt: 'Logo Kabupaten Solok Selatan' }), logo('Logo SINUDIN')),
      h('div', { class: 'alas' }, h('h1', {}, 'SINUDIN'), h('p', {}, 'Sistem Numerasi Naskah Dinas', h('br'), namaOpd() + ' ', h('br', { class: 'hp' }), 'Kabupaten Solok Selatan'), h('small', {}, hakCipta()))),
    h('main', { class: 'badan' }, h('div', { class: 'formulir' }, h('h2', {}, judul), pesan && h('p', { class: 'redup' }, pesan), form))));
  tenun(songket, { sel: 8, kilau: true });
}

const sandiBaru = (label = 'Password', name = 'sandi') => isianSandi(label, name, { autocomplete: 'new-password', minlength: 8 }, 'Minimal 8 karakter');

function simpanSesi(token) { sesi = token; localStorage.setItem(kunciSesi(), token); }

function keluar(pesan) {
  sesi = ''; D = null; pegawai = null;
  Object.keys(localStorage).filter(k => k === 'sinudin' || k.startsWith('sinudin-sesi-')).forEach(k => localStorage.removeItem(k));
  formMasuk(pesan);
}

function formMasuk(pesan) {
  halamanMasuk('Masuk', formulir([
    isian('Username', input('username', { autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', placeholder: 'opd@bidang' }), `Contoh: ${akunLengkap('sekretariat')}`),
    isianSandi('Password', 'sandi', { autocomplete: 'current-password' })
  ], 'Masuk', async f => {
    const bagian = f.username.trim().toLowerCase().split('@');
    if (bagian.length > 2) throw new Error('Username ditulis opd@bidang.');
    const tujuan = bagian.length === 2 ? bagian[0] : opdSah(opdTautan()), username = bagian.at(-1);
    const { token } = await mintaKe(tujuan, 'masuk', { username, sandi: await turunkan(username, f.sandi) });
    pilihOpd(tujuan);
    simpanSesi(token);
    await mulai();
  }), pesan);
}

function formPasang() {
  halamanMasuk('Buat akun super admin', formulir([
    isian('Kode pemasangan', input('kode', { autocomplete: 'off' }), 'Tertulis di log Apps Script setelah fungsi siapkan dijalankan'),
    isian('Nama OPD', input('opd', { maxlength: 100, autocomplete: 'organization' }), 'Contoh: Dinas Kesehatan'),
    isian('Singkatan di nomor surat', input('singkatan', { maxlength: 20, autocomplete: 'off' }), 'Contoh: DINKES'),
    isian('Hari kerja', pilih('sabtu', HARI_KERJA)),
    isian('Nama', input('nama', { autocomplete: 'name' })),
    h('p', {}, 'Username: ', h('b', {}, SUPER)),
    sandiBaru()
  ], 'Buat akun', async f => {
    const [sandi, [baku, akun]] = await Promise.all([turunkan(SUPER, f.sandi), akunAwal()]);
    simpanSesi((await minta('pasang', { ...f, username: SUPER, sandi, baku })).token);
    await mulai();
    serahkanSandi(akun);
  }));
}

function formGantiSandi() {
  return formulir([
    h('input', { type: 'text', autocomplete: 'username', value: D.pengguna.username, hidden: true }),
    isianSandi('Password lama', 'lama', { autocomplete: 'current-password' }),
    sandiBaru('Password baru', 'baru'),
    isianSandi('Ulangi password baru', 'ulang', { autocomplete: 'new-password' })
  ], 'Simpan password', async f => {
    if (f.baru !== f.ulang) throw new Error('Password baru tidak sama.');
    const u = D.pengguna.username;
    const [lama, baru] = await Promise.all([turunkan(u, f.lama), turunkan(u, f.baru)]);
    simpanSesi((await minta('sandi.ganti', { lama, baru })).token);
    dialog.close();
    await mulai();
    kabari('Password diganti');
  });
}

/* ---------- Rangka ---------- */

const HALAMAN = {
  opd: { judul: 'Semua OPD', i: 'buildings', peran: ['super'], isi: halamanOpd },
  buat: { judul: 'Buat nomor', i: 'plus-circle', peran: ['admin', 'petugas', 'fo'], isi: halamanBuat },
  // Super admin tidak menerbitkan nomor. Halaman ini tetap ada baginya, di luar menu, untuk mengoreksi isi surat.
  tulis: { judul: 'Buat Surat', i: 'note-pencil', peran: ['admin', 'petugas', 'fo', 'super'], isi: halamanTulisSurat, get tersembunyi() { return superAdmin(); } },
  surat: { judul: 'Surat keluar', i: 'files', peran: ['admin', 'petugas', 'fo', 'tamu', 'super'], isi: halamanSurat },
  masuk: { judul: 'Surat masuk', i: 'tray-arrow-down', peran: ['admin', 'petugas', 'fo', 'tamu', 'super'], isi: halamanAgenda },
  cuti: { judul: 'Sisa cuti', i: 'calendar-check', peran: ['admin', 'petugas', 'fo', 'tamu', 'super'], isi: halamanCuti },
  buku: { judul: 'Buku rekap', i: 'book-open-text', peran: ['admin', 'petugas', 'fo', 'tamu', 'super'], isi: halamanBuku },
  cek: { judul: 'Cek keaslian', peran: ['admin', 'petugas', 'fo', 'tamu', 'super'], isi: halamanCek, tersembunyi: true },
  atur: { judul: 'Pengaturan', i: 'gear-six', peran: ['admin', 'super'], isi: halamanAtur }
};
const superAdmin = () => D.pengguna.peran === 'super';
const admin = () => superAdmin() || D.pengguna.peran === 'admin';

async function mulai() {
  if (!sesi) {
    const s = await minta('status');
    banyakOpd = s.banyakOpd;
    return s.perluPasang ? formPasang() : formMasuk();
  }
  D = await minta('awal');
  banyakOpd = D.banyakOpd;
  if (D.pengguna.gantiSandi) return halamanMasuk('Buat password sendiri', formGantiSandi(), 'Password dari admin hanya untuk masuk pertama kali.');
  tampil();
}

let rangkaPernah = false;

function tampil() {
  if (!D || D.pengguna.gantiSandi) return;
  const boleh = Object.entries(HALAMAN).filter(([k, x]) => x.peran.includes(D.pengguna.peran) && (k !== 'tulis' || D.naskah)); // server versi lama belum mengenal penulisan surat
  // QR pada cetakan membuka #cek=tahun.kode.tanda
  const tuju = location.hash.slice(1).split('=')[0];
  const kini = boleh.some(([k]) => k === tuju) ? tuju : boleh[0][0];
  const main = h('main', { tabindex: '-1' });
  const songket = h('canvas', { 'aria-hidden': 'true' });
  $('#app').replaceChildren(h('div', { class: 'rangka' },
    h('header', { class: 'sisi' },
      h('div', { class: 'merek' }, logo(''), 'SINUDIN'),
      h('nav', { class: 'menu', 'aria-label': 'Menu utama' }, boleh.filter(([, x]) => !x.tersembunyi).map(([k, x]) =>
        h('a', { href: '#' + k, 'aria-current': k === kini && 'page' }, k === kini && h('span', { class: 'penanda' }), ikon(x.i, k === kini), h('span', {}, x.judul)))),
      songket,
      h('div', { class: 'saya' },
        h('div', {}, h('b', {}, D.pengguna.nama), h('small', {}, akunLengkap(D.pengguna.username), superAdmin() && banyakOpd && ` di ${opd.toUpperCase()}`)),
        tombolIkon('key', 'Ganti Password', () => bukaDialog('Ganti Password', formGantiSandi())),
        tombolIkon('sign-out', 'Keluar', () => { buangDraf(); keluar(); }))),
    h('div', {},
      main, h('footer', { class: 'hak' }, hakCipta()))));
  if (!rangkaPernah) { rangkaPernah = true; tenun(songket, { sel: 4, pola: pita }); } else tenun(songket, { sel: 4, pola: pita, diam: true });
  document.title = HALAMAN[kini].judul + ' - SINUDIN';
  HALAMAN[kini].isi(main);
}
addEventListener('hashchange', () => ganti(() => { tampil(); $('main')?.focus({ preventScroll: true }); scrollTo(0, 0); }));

const KEADAAN_BERKAS = { ya: 'Sudah diunggah', dilepas: 'Diarsipkan di luar SINUDIN', '': 'Belum ada' };
// Berkas boleh menyusul untuk tahun berjalan dan tahun lalu.
const tahunIni = () => Number(D.hariIni.slice(0, 4));
const bisaDikoreksi = b => superAdmin() || (!b.sementara && b.tahun === tahunIni());
const bolehBerkas = b => (!b.sementara || superAdmin()) && b.status !== 'Batal' && (b.tahun >= tahunIni() - 1 || !D.tahun.find(t => t.tahun === b.tahun)?.terkunci);

/* ---------- Isian surat ---------- */

function isianSurat(kode, s = {}) {
  const teks = (label, name, maks, lain) => isian(label, input(name, { maxlength: maks, value: s[name] || '', autocomplete: 'off', ...lain }));
  const panjang = (label, name) => isian(label, h('textarea', { name, required: true, maxlength: 1000 }, s[name] || ''));
  const tanggal = (label, name, nilai) => isian(label, input(name, { type: 'date', value: s[name] || nilai || '' }));
  const surat = tanggal(kode.jenis === 'sk' ? 'Tanggal SK' : 'Tanggal surat', 'tanggal', D.hariIni);
  if (kode.jenis === 'sk') return [surat, panjang('Tentang', 'perihal')];
  if (kode.jenis === 'perjadin') return [surat, panjang('Yang ditugaskan', 'pihak'), panjang('Dalam rangka', 'perihal'), teks('Tempat tujuan', 'tujuan', 300),
    h('div', { class: 'dua' }, tanggal('Berangkat', 'mulai'), tanggal('Kembali', 'selesai'))];
  if (kode.jenis === 'cuti') {
    const isianNip = k => [surat, isianPegawai(s, k, mulai.querySelector('input'))];
    const radio = (v, ket) => h('label', {}, h('input', { type: 'radio', name: 'kelompok', value: v, required: true, checked: s.kelompok === v }), h('span', {}, KELOMPOK[v], h('small', {}, ket)));
    const kelompok = sabtuKerja()
      ? h('fieldset', {}, h('legend', {}, 'Kelompok pegawai'), h('div', { class: 'pilih' }, radio('Dinas', 'Senin sampai Jumat'), radio('PTK', 'Senin sampai Sabtu')))
      : h('input', { type: 'hidden', name: 'kelompok', value: 'Dinas' });
    const mulai = tanggal('Mulai', 'mulai');
    return [...isianNip(kelompok), kelompok,
      isian('Jenis cuti', pilih('jenis_cuti', [['', 'Pilih jenis cuti'], ...D.jenisCuti.map(j => [j, j])], s.jenis_cuti || '', { required: true })),
      h('p', { class: 'redup kecil' }, 'Tahunan: paling lambat 7 hari sebelum mulai. Tahunan - Tidak Terencana: paling lambat hari pertama cuti.'),
      h('div', { class: 'dua' }, mulai, tanggal('Selesai', 'selesai'))];
  }
  return [surat, teks('Penerima', 'pihak', 300), panjang('Perihal', 'perihal')];
}

// Riwayat Sheet lama: hanya isian yang memang ada, dan tanggal boleh dibiarkan kosong.
function isianRiwayat(s) {
  const kolom = { sk: ['perihal'], cuti: ['pihak'], perjadin: ['pihak', 'perihal', 'tujuan'] }[s.jenis] || ['pihak', 'perihal'];
  const nama = { pihak: s.jenis === 'cuti' ? 'Nama pegawai' : s.penugas || s.jenis === 'perjadin' ? 'Yang ditugaskan' : 'Penerima', penugas: 'Yang menugaskan', perihal: s.jenis === 'sk' ? 'Tentang' : s.jenis === 'perjadin' ? 'Dalam rangka' : 'Perihal', tujuan: 'Tujuan' };
  const tanggal = (label, k) => isian(label, input(k, { type: 'date', required: false, value: /^\d{4}-\d\d-\d\d$/.test(s[k]) ? s[k] : '' }), s[k] && !/^\d{4}-\d\d-\d\d$/.test(s[k]) && `Tertulis: ${s[k]}. Kosongkan jika tidak diubah.`);
  return [tanggal('Tanggal surat', 'tanggal'),
    ['pihak', 'penugas', 'perihal', 'tujuan'].filter(k => s[k] || kolom.includes(k)).map(k => isian(nama[k], h('textarea', { name: k, maxlength: 2000, required: !!s[k] }, s[k]))),
    (s.mulai || s.selesai || ['cuti', 'perjadin'].includes(s.jenis)) && h('div', { class: 'dua' }, tanggal('Mulai', 'mulai'), tanggal('Selesai', 'selesai'))];
}
const isianAlasan = () => isian('Alasan', input('alasan', { maxlength: 300, autocomplete: 'off' }));

const ringkas = b => b.jenis === 'cuti' ? `Cuti ${b.jenis_cuti.toLowerCase()}` : b.perihal;

/* ---------- Buat nomor ---------- */

function halamanBuat(main) {
  const kerja = h('div');
  const baru = h('section', { class: 'baru' }, h('h2', {}, h('span', {}, 'Baru dibuat')), kerangka(5));
  main.append(h('div', { class: 'kepala' }, h('h1', {}, 'Buat nomor surat')), h('div', { class: 'buat' }, kerja, baru));

  const muatBaru = async () => {
    try {
      const { baris } = await minta('surat.daftar', { tahun: Number(D.hariIni.slice(0, 4)) });
      baru.replaceChildren(h('h2', {}, h('span', {}, 'Baru dibuat')), baris.length
        ? h('ol', {}, baris.slice(0, 5).map(b => h('li', { class: b.status === 'Batal' && 'batal' }, h('span', { class: 'nomor' }, b.nomor), h('p', { class: 'redup kecil' }, [b.pihak, ringkas(b)].filter(Boolean).join(', ')))))
        : h('p', { class: 'redup kecil' }, 'Belum ada surat tahun ini.'));
    } catch (err) { baru.lastChild.replaceWith(h('p', { class: 'galat' }, err.message)); }
  };

  const pilihKode = () => kerja.replaceChildren(
    h('p', { class: 'redup' }, 'Pilih kode surat.'), h('br'),
    h('div', { class: 'kode' }, D.kode.filter(k => k.aktif === 'ya').map(k => h('button', { type: 'button', onclick: e => { e.currentTarget.classList.add('pindah'); ganti(() => isi(k)); } }, ikonKode(k.kode), h('span', {}, h('b', {}, k.kode), k.nama)))));

  const isi = k => {
    const kunci = crypto.randomUUID(); // tetap sama saat dicoba ulang, agar tidak ada nomor ganda
    kerja.replaceChildren(
      h('div', { class: 'terpilih pindah' }, h('div', { class: 'judul-kode' }, ikonKode(k.kode), h('b', {}, k.kode), k.nama), tombol('Ganti kode', () => ganti(pilihKode))),
      formulir(isianSurat(k), 'Buat nomor', async f => {
        const { nomor, cuti } = await minta('surat.buat', { ...f, kode: k.kode, kunci });
        const songket = h('canvas', { 'aria-hidden': 'true' });
        kerja.replaceChildren(h('div', { class: 'hasil', tabindex: '-1' }, songket,
          h('p', {}, 'Nomor surat sudah dibuat'), rodaNomor(nomor),
          cuti && h('p', { class: 'sisa-hasil' }, `Cuti ${cuti.lama} hari kerja. Sisa cuti ${cuti.tahun}: `, h('b', {}, `${cuti.sisa} hari`)),
          h('div', { class: 'deret' }, tombol('Salin nomor', () => salin(nomor), { gaya: 'utama', i: 'copy' }),
            tombol(`Buat ${k.kode} lagi`, () => ganti(() => isi(k))), tombol('Kode lain', () => ganti(pilihKode)))));
        tenun(songket, { sel: 5 });
        kerja.firstChild.focus();
        scrollTo(0, 0);
        muatBaru();
      }));
    kerja.querySelector('form [name=pihak], form [name=perihal], form [name=nip]').focus({ preventScroll: true });
    scrollTo(0, 0);
  };
  pilihKode();
  muatBaru();
}

function halamanTulisSurat(main) {
  if (superAdmin() && !titipan) return location.replace('#atur');
  const wadah = h('div');
  main.append(h('div', { class: 'kepala' }, h('h1', {}, titipan?.surat ? 'Tulis surat' : 'Buat Surat')), wadah);
  halamanTulis(wadah);
}

/* ---------- Daftar surat ---------- */

const saring = { tahun: '', kode: '', belum: '', cari: '', hal: 1, per: 25 };
const saringMasuk = { tahun: '', belum: '', cari: '', hal: 1, per: 25 };

// Nomor halaman tampil per sepuluh: 1-10, 11-20, dan seterusnya.
function nomorHalaman(kini, akhir, buka) {
  const awal = kini - (kini - 1) % 10;
  const panah = (i, label, ke) => h('button', { type: 'button', class: 'tombol ikon', 'aria-label': label, title: label, disabled: ke < 1 || ke > akhir, onclick: () => buka(ke) }, ikon(i));
  return h('nav', { class: 'nomor-halaman', 'aria-label': 'Halaman' },
    panah('caret-double-left', 'Sepuluh halaman sebelumnya', awal - 10), panah('caret-left', 'Mundur', kini - 1),
    h('div', { class: 'angka' }, Array.from({ length: Math.min(10, akhir - awal + 1) }, (_, n) => awal + n).map(n =>
      h('button', { type: 'button', class: 'tombol' + (n === kini ? ' utama' : ''), 'aria-label': `Halaman ${n}`, 'aria-current': n === kini && 'page', onclick: () => buka(n) }, String(n)))),
    panah('caret-right', 'Maju', kini + 1), panah('caret-double-right', 'Sepuluh halaman berikutnya', awal + 10));
}

function halamanDaftar(main, { judul, tombolKepala, aksi, saring, penyaring, petunjuk, kepala, baris, benda = 'surat', tahun = [...D.tahun.map(t => t.tahun), 'semua'] }) {
  saring.tahun ||= String(tahun[0]);
  const hasil = h('div', { 'aria-live': 'polite' });
  let urutan = 0;
  const muat = async () => {
    const ke = ++urutan;
    hasil.replaceChildren(h('div', { class: 'lembar' }, kerangka(6)));
    try {
      const r = await minta(aksi, { ...saring });
      if (ke === urutan) gambar(r);
    } catch (err) { if (ke === urutan) hasil.replaceChildren(h('p', { class: 'galat' }, err.message)); }
  };
  const ubah = k => e => { saring[k] = e.target.value; saring.hal = 1; muat(); };
  let tunda;

  const gambar = r => {
    if (!r.jumlah) return hasil.replaceChildren(h('div', { class: 'lembar' }, h('div', { class: 'kosong' }, h('img', { src: 'gambar/kosong.webp', alt: '', width: 640, height: 372 }),
      saring.cari || penyaring.some(x => saring[x.nama]) ? `Tidak ada ${benda} yang cocok. Coba kata lain atau tahun lain.` : `Belum ada ${benda} di tahun ini.`)));
    const akhir = Math.ceil(r.jumlah / r.perHalaman);
    const buka = n => { saring.hal = n; muat(); scrollTo(0, 0); };
    hasil.replaceChildren(
      h('div', { class: 'lembar' }, h('table', {}, h('thead', {}, h('tr', {}, kepala.map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, r.baris.map(b => baris(b, muat))))),
      h('div', { class: 'halaman' }, h('span', { class: 'redup kecil' }, `${r.jumlah.toLocaleString('id-ID')} ${benda}, halaman ${saring.hal} dari ${akhir}`),
        r.jumlah > 25 && h('label', { class: 'per redup kecil' }, 'Lihat', pilih('per', [25, 50, 75, 100].map(n => [n, n]), saring.per, { onchange: ubah('per') }), 'baris'),
        akhir > 1 && nomorHalaman(saring.hal, akhir, buka)));
  };

  main.append(h('div', { class: 'kepala' }, h('h1', {}, judul), tombolKepala?.(muat)),
    h('div', { class: 'saring' },
      pilih('tahun', tahun.map(t => [t, t === 'semua' ? 'Semua tahun' : `Tahun ${t}`]), saring.tahun, { 'aria-label': 'Tahun', onchange: ubah('tahun') }),
      penyaring.map(x => pilih(x.nama, x.daftar, saring[x.nama], { 'aria-label': x.label, onchange: ubah(x.nama) })),
      h('div', { class: 'cari' }, ikon('magnifying-glass'), h('input', { type: 'search', 'aria-label': `Cari ${benda}`, placeholder: petunjuk, value: saring.cari,
        oninput: e => { clearTimeout(tunda); tunda = setTimeout(() => ubah('cari')(e), 500); } }))),
    hasil);
  muat();
}

const barisSurat = (b, buka, nomor, ...sel) => h('tr', { class: 'klik' + (b.status === 'Batal' ? ' batal' : ''), onclick: buka },
  h('td', {}, h('button', { type: 'button', class: 'taut' }, nomor), b.status === 'Batal' && [' ', h('span', { class: 'tanda stop' }, 'Batal')]), ...sel);

function halamanSurat(main) {
  halamanDaftar(main, {
    judul: 'Surat keluar', aksi: 'surat.daftar', saring, petunjuk: 'Cari nomor, nama, atau perihal',
    penyaring: [{ nama: 'kode', label: 'Kode surat', daftar: [['', 'Semua kode'], ...D.kode.map(k => [k.kode, `${k.kode} ${k.nama}`])] },
      { nama: 'belum', label: 'Berkas', daftar: [['', 'Semua surat'], ['berkas', 'Belum ada berkas']] }],
    kepala: ['Nomor surat', 'Tanggal', 'Penerima / nama', 'Perihal'],
    baris: (b, muat) => barisSurat(b, () => rincian(b, muat), b.nomor,
      h('td', { class: 'tgl' }, tgl(b.tanggal), b.berkas === 'ya' && h('div', { class: 'redup kecil' }, 'Ada berkas')), h('td', {}, b.pihak),
      h('td', {}, ringkas(b), b.mulai && h('div', { class: 'redup kecil' }, `${tgl(b.mulai)} sampai ${tgl(b.selesai)}${b.lama === '' ? '' : `, ${b.lama} hari`}`)))
  });
}

const dibuat = b => [tgl(b.dibuat_pada), b.dibuat_oleh && `oleh ${b.dibuat_oleh}`].filter(Boolean).join(' ');


function rincian(b, segarkan) {
  const kode = D.kode.find(k => k.kode === b.kode) || { kode: b.kode, nama: '', jenis: b.jenis };
  const label = { sk: ['', 'Tentang'], cuti: ['Nama pegawai', ''], perjadin: ['Yang ditugaskan', 'Dalam rangka'] }[b.jenis] || [b.penugas ? 'Yang ditugaskan' : 'Penerima', 'Perihal'];
  const data = [
    ['Kode', `${kode.kode} ${kode.nama}`], ['Tanggal', tgl(b.tanggal, 'long')], [label[0], b.pihak], ['NIP', b.nip], ['Jenis naskah', b.naskah], ['Yang menugaskan', b.penugas], [label[1], b.perihal],
    ['Kelompok', sabtuKerja() ? KELOMPOK[b.kelompok] : ''], ['Jenis cuti', b.jenis_cuti], ['Tujuan', b.tujuan],
    ['Waktu', b.mulai && `${tgl(b.mulai, 'long')} sampai ${tgl(b.selesai, 'long')}`], ['Lama', b.lama !== '' && `${b.lama} hari`],
    ['Status', b.status === 'Batal' ? `Batal: ${b.alasan}` : b.status], ['Dibuat', dibuat(b)],
    ['Diubah', b.diubah_pada && `${tgl(b.diubah_pada)} oleh ${b.diubah_oleh}`], ['Nomor di Sheet lama', b.nomor_asli], ['Berkas', (b.berkas || bolehBerkas(b)) && KEADAAN_BERKAS[b.berkas]]
  ].filter(([k, v]) => k && v);
  const kunci = { tahun: b.tahun, kunci: b.kunci };
  const selesai = pesan => { dialog.close(); kabari(pesan); segarkan(); };
  const batal = b.status !== 'Batal';
  const milik = D.pengguna.peran !== 'tamu' && [D.pengguna.username, ...(D.pengguna.lama || [])].includes(b.dibuat_oleh);

  bukaDialog(b.nomor, h('dl', {}, data.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
    h('div', { class: 'deret' }, b.naskah && tombol('Lihat dan cetak surat', lihatNaskah(b), { i: 'printer' }), tombol('Salin nomor', () => salin(b.nomor), { i: 'copy' }),
      b.nip && tombol('Kartu cuti', () => bukaKartu(b.nip, Number(b.mulai.slice(0, 4))), { i: 'calendar-check' }),
      b.berkas === 'ya' && tombolAmbil('surat', kunci, b.nomor.replaceAll('/', '-')),
      D.pengguna.peran !== 'tamu' && bolehBerkas(b) && tombol(b.berkas ? 'Ganti berkas' : 'Unggah berkas', () => formBerkas({ jenis: 'surat', judul: 'Berkas ' + b.nomor, kunci,
        maks: b.jenis === 'sk' ? MAKS_BERKAS_SK : MAKS_BERKAS, ada: b.berkas, selesai }), { i: 'upload-simple' }),
      bisaDikoreksi(b) && (admin() || milik) && [
        !superAdmin() && D.naskah && !b.naskah && batal && !b.kunci.startsWith('riwayat-') && tombol('Tulis suratnya', () => bukaTulis({ surat: b }), { i: 'note-pencil' }),
        b.naskah ? batal && tombol('Ubah surat', ubahNaskah(b), { i: 'pencil-simple' }) : tombol('Ubah isi', () => bukaDialog('Ubah ' + b.nomor, formulir(b.kunci.startsWith('riwayat-') ? isianRiwayat(b) : isianSurat(kode, b), 'Simpan perubahan', async f => {
          await minta('surat.ubah', { ...f, ...kunci }); selesai('Perubahan disimpan');
        })), { i: 'pencil-simple' }),
        (batal || admin()) && tombol(batal ? 'Batalkan surat' : 'Pulihkan surat', () => bukaDialog((batal ? 'Batalkan ' : 'Pulihkan ') + b.nomor,
          batal && h('p', { class: 'redup' }, 'Nomor ini tetap tercatat dan tidak dipakai surat lain.'),
          formulir(isianAlasan(), batal ? 'Batalkan surat' : 'Pulihkan surat', async f => {
            await minta('surat.status', { ...f, ...kunci, status: batal ? 'Batal' : 'Aktif' }); selesai(batal ? 'Surat dibatalkan' : 'Surat dipulihkan');
          })), { gaya: batal ? 'bahaya' : '', i: batal ? 'prohibit' : 'arrow-counter-clockwise' })
      ]));
}

/* ---------- Surat masuk ---------- */

const pencatat = () => admin() || D.pengguna.peran === 'fo';

function halamanAgenda(main) {
  halamanDaftar(main, {
    judul: 'Surat masuk', aksi: 'agenda.daftar', saring: saringMasuk, petunjuk: 'Cari nomor, asal, perihal, atau disposisi',
    tombolKepala: muat => pencatat() && !superAdmin() && tombol('Catat surat masuk', () => formAgenda(muat), { gaya: 'utama', i: 'plus' }),
    penyaring: [{ nama: 'belum', label: 'Kelengkapan', daftar: [['', 'Semua surat'], ['disposisi', 'Belum disposisi'], ['berkas', 'Belum ada scan']] }],
    kepala: ['No. urut', 'Diterima', 'Asal dan nomor surat', 'Perihal', 'Disposisi'],
    baris: (b, muat) => barisSurat(b, () => rincianAgenda(b, muat), b.agenda,
      h('td', { class: 'tgl' }, tgl(b.diterima)), h('td', {}, b.asal, h('div', { class: 'redup kecil' }, b.nomor || 'Tanpa nomor')), h('td', {}, b.perihal),
      h('td', {}, b.disposisi || (b.status !== 'Batal' && h('span', { class: 'tanda kurang' }, 'Belum disposisi')),
        b.status !== 'Batal' && !b.berkas && h('div', { class: 'redup kecil' }, 'Belum ada scan')))
  });
}

function isianAgenda(s = {}) {
  const teks = (label, name, maks, bantuan, wajib = true) => isian(label, input(name, { maxlength: maks, value: s[name] || '', autocomplete: 'off', required: wajib }), bantuan);
  return [
    h('div', { class: 'dua' }, isian('Tanggal diterima', input('diterima', { type: 'date', max: D.hariIni, value: s.diterima || D.hariIni })),
      isian('Tanggal surat', input('tanggal', { type: 'date', max: D.hariIni, value: s.tanggal || '' }))),
    teks('Nomor surat', 'nomor', 150, 'Ketik persis seperti di surat. Kosongkan jika tidak bernomor.', false), teks('Asal surat', 'asal', 300),
    isian('Perihal', h('textarea', { name: 'perihal', required: true, maxlength: 1000 }, s.perihal || ''))
  ];
}

// Pilihan jabatan dari Pengaturan, ditambah isian bebas untuk nama di luar daftar.
function isianDisposisi(isi = '') {
  const lama = isi.split('; ').filter(Boolean);
  const daftar = [...D.penerima, ...lama.filter(n => !D.penerima.includes(n))];
  const el = h('fieldset', {}, h('legend', {}, 'Disposisi kepada'),
    h('div', { class: 'pilih banyak' }, daftar.map(n => h('label', {}, h('input', { type: 'checkbox', value: n, checked: lama.includes(n) }), h('span', {}, n)))),
    h('input', { 'aria-label': 'Penerima lain', placeholder: 'Penerima lain, jika tidak ada di daftar', maxlength: 100, autocomplete: 'off' }));
  return { el, nilai: () => [...[...el.querySelectorAll(':checked')].map(x => x.value), el.lastChild.value.trim()].filter(Boolean) };
}

function formAgenda(segarkan) {
  const kunci = crypto.randomUUID();
  const disposisi = isianDisposisi(), berkas = isianBerkas();
  const form = formulir([...isianAgenda(), berkas.el, disposisi.el,
    h('p', { class: 'redup kecil' }, 'Scan dan disposisi boleh menyusul.')], 'Simpan surat masuk', async f => {
    const isi = await berkas.isi();
    const r = await minta('agenda.buat', { ...f, kunci, disposisi: disposisi.nilai() });
    let gagal = '';
    if (isi) await unggahBerkas('agenda', { tahun: r.tahun, kunci }, isi).catch(err => { gagal = err.message; });
    segarkan();
    bukaDialog('Surat masuk tercatat', h('div', { class: 'hasil polos' }, h('p', {}, 'Nomor urut catatan'), rodaNomor(r.agenda)),
      gagal && h('p', { class: 'galat', role: 'alert' }, `Surat sudah tercatat, tetapi scan belum terunggah. ${gagal} Unggah lagi dari daftar surat masuk.`),
      h('div', { class: 'deret' }, tombol('Catat surat lain', () => formAgenda(segarkan), { gaya: 'utama', i: 'plus' }), tombol('Selesai', () => dialog.close())));
  });
  bukaDialog('Catat surat masuk', form);
}

function rincianAgenda(b, segarkan) {
  const kunci = { tahun: b.tahun, kunci: b.kunci };
  const menyusul = b.tahun >= tahunIni() - 1 || !D.tahun.find(t => t.tahun === b.tahun)?.terkunci;
  const aktif = b.status !== 'Batal';
  const selesai = pesan => { dialog.close(); kabari(pesan); segarkan(); };
  const data = [
    ['Diterima', tgl(b.diterima, 'long')], ['Tanggal surat', tgl(b.tanggal, 'long')], ['Nomor surat', b.nomor || 'Tanpa nomor'], ['Asal surat', b.asal], ['Perihal', b.perihal],
    ['Disposisi', b.disposisi ? b.disposisi.split('; ').map(n => h('div', {}, n)) : 'Belum ada'], ['Scan', KEADAAN_BERKAS[b.berkas]],
    ['Status', aktif ? 'Aktif' : `Batal: ${b.alasan}`], ['Dicatat', dibuat(b)],
    ['Diubah', b.diubah_pada && `${tgl(b.diubah_pada)} oleh ${b.diubah_oleh}`]
  ].filter(([, v]) => v);

  const formDisposisi = () => {
    const d = isianDisposisi(b.disposisi);
    bukaDialog('Disposisi surat ' + b.agenda, formulir(d.el, 'Simpan disposisi', async f => { await minta('agenda.disposisi', { ...f, ...kunci, disposisi: d.nilai() }); selesai('Disposisi disimpan'); }));
  };
  const formScan = () => formBerkas({ jenis: 'agenda', judul: 'Scan surat ' + b.agenda, kunci, ada: b.berkas, selesai });

  bukaDialog('Surat masuk ' + b.agenda, h('dl', {}, data.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
    h('div', { class: 'deret' }, D.naskah && aktif && pencatat() && tombol('Lembar disposisi', () => bukaTulis({ jenis: 'disposisi', isian: { asal: b.asal, nomor_surat: b.nomor, tanggal_surat: b.tanggal, diterima: b.diterima, agenda: b.agenda, hal: b.perihal, diteruskan: b.disposisi.split('; ').join('\n') } }), { i: 'printer' }),
      b.berkas === 'ya' && tombolAmbil('agenda', kunci, `Surat masuk ${b.agenda} - ${b.tahun}`),
      (!b.sementara || superAdmin()) && pencatat() && aktif && (menyusul || superAdmin()) && [
        tombol(b.disposisi ? 'Ubah disposisi' : 'Isi disposisi', formDisposisi, { gaya: b.disposisi ? '' : 'utama', i: 'user-switch' }),
        menyusul && tombol(b.berkas ? 'Ganti scan' : 'Unggah scan', formScan, { i: 'upload-simple' })],
      bisaDikoreksi(b) && pencatat() && tombol('Ubah isi', () => bukaDialog('Ubah surat masuk ' + b.agenda, formulir(isianAgenda(b), 'Simpan perubahan', async f => {
        await minta('agenda.ubah', { ...f, ...kunci }); selesai('Perubahan disimpan');
      })), { i: 'pencil-simple' }),
      bisaDikoreksi(b) && pencatat() && (aktif || admin()) && tombol(aktif ? 'Batalkan surat' : 'Pulihkan surat', () => bukaDialog((aktif ? 'Batalkan' : 'Pulihkan') + ' surat masuk ' + b.agenda,
        formulir(isianAlasan(), aktif ? 'Batalkan surat' : 'Pulihkan surat', async f => {
          await minta('agenda.status', { ...f, ...kunci, status: aktif ? 'Batal' : 'Aktif' }); selesai(aktif ? 'Surat dibatalkan' : 'Surat dipulihkan');
        })), { gaya: aktif ? 'bahaya' : '', i: aktif ? 'prohibit' : 'arrow-counter-clockwise' })));
}

/* ---------- Akun, tab pertama di Pengaturan ---------- */

function sandiAcak() {
  const huruf = 'abcdefghjkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint32Array(10))].map(n => huruf[n % huruf.length]).join('');
}

// Dua akun yang langsung ada di OPD baru: isi untuk server, dan daftar untuk ditampilkan.
async function akunAwal() {
  const akun = ['subag.umum', 'pelayanan'].map(u => [u, sandiAcak()]);
  return [Object.fromEntries(await Promise.all(akun.map(async ([u, s]) => [u, { sandi: await turunkan(u, s), sandi_awal: s }]))), akun];
}

const sandiSalin = s => h('span', { class: 'sandi-awal' }, h('span', { class: 'nomor' }, s), tombolIkon('copy', 'Salin password', () => salin(s, 'Password')));

function serahkanSandi(akun, o = opd) {
  bukaDialog('Serahkan data masuk ini', h('p', { class: 'redup' }, 'Password awal tersimpan dan bisa disalin lagi lewat Salin Pw di Pengaturan, Akun, sampai pemiliknya membuat password sendiri saat pertama masuk.'),
    akun.map(([username, sandi]) => h('dl', {}, h('dt', {}, 'Username'), h('dd', { class: 'nomor' }, akunLengkap(username, o)), h('dt', {}, 'Password'), h('dd', {}, sandiSalin(sandi)))),
    tombol('Selesai', () => dialog.close(), { gaya: 'utama' }));
}

async function halamanAkun(main) {
  const daftar = h('div', { class: 'lembar' }, kerangka(3)), baku = h('div', { class: 'baku' });
  main.append(h('section', { class: 'bagian' }, h('div', { class: 'kepala' }, h('div', { class: 'judul-akun' }, h('h2', {}, 'Akun'), pilihanOpd()), tombol('Tambah akun', () => form(), { gaya: 'utama', i: 'user-plus' })), baku, daftar));

  const muat = async () => {
    try {
      const akun = await minta('akun.daftar');
      // Akun super admin tersimpan di OPD utama, tetapi selalu tampil paling atas di tiap OPD.
      if (superAdmin() && !akun.some(a => a.username === D.pengguna.username)) akun.push({ ...D.pengguna, aktif: 'ya', berlaku: true, lama: null });
      akun.sort((a, b) => (b.peran === 'super') - (a.peran === 'super'));
      const kurang = Object.keys(AKUN_BAKU).filter(u => (superAdmin() || AKUN_BAKU[u][0] === 'fo') && !akun.some(a => a.username === u));
      baku.replaceChildren(...kurang.length ? [h('p', { class: 'redup kecil' }, 'Akun baku yang belum ada. Bila sudah ada akun lama untuk tugas itu, klik Edit pada akun lamanya lalu ganti namanya, agar surat lamanya ikut.'),
        h('div', { class: 'deret' }, kurang.map(u => tombol('Buat ' + akunLengkap(u), () => form(null, u), { i: 'user-plus' })))] : []);
      daftar.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, ['Nama', 'Peran', 'Status', ''].map(t => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, akun.map(baris))));
    } catch (err) { daftar.replaceChildren(h('p', { class: 'galat' }, err.message)); }
  };
  const baris = a => h('tr', {},
          h('td', {}, h('b', {}, a.nama), h('div', { class: 'redup kecil' }, akunLengkap(a.username))),
          h('td', {}, PERAN[a.peran].replace(/ \(.*/, ''), a.berakhir && h('div', { class: 'redup kecil' }, 'Sampai ' + tgl(a.berakhir))),
          h('td', {}, h('span', { class: 'tanda ' + (a.berlaku ? 'ok' : 'stop') }, a.berlaku ? 'Aktif' : a.aktif === 'ya' ? 'Berakhir' : 'Nonaktif')),
          h('td', {}, a.username === D.pengguna.username ? h('div', { class: 'aksi' }, h('span', { class: 'redup kecil' }, 'Akun Anda'), a.lama && !AKUN_BAKU[a.username] && tombol('Ganti username', () => pindahDiri(a)))
            : ['admin', 'super'].includes(a.peran) && !superAdmin() ? h('div', { class: 'aksi' }, h('span', { class: 'redup kecil' }, 'Diatur super admin'))
            : h('div', { class: 'aksi' }, tombol('Edit', () => form(a)), tombolSalin(a), tombol('Ganti Pw', () => aturUlang(a)), a.username !== SUPER && tombol('Hapus', () => hapus(a), { gaya: 'bahaya' }))));

  // Password yang dibuat pemiliknya sendiri tidak diketahui siapa pun, jadi hanya password awal yang bisa disalin.
  const tombolSalin = a => {
    const el = tombol('Salin Pw', () => salin(a.sandi_awal, 'Password'));
    if (!a.sandi_awal) { el.disabled = true; el.title = 'Tidak ada password awal yang tersimpan. Klik Ganti Pw untuk membuat yang baru.'; }
    return el;
  };
  const serahkan = (username, sandi) => { serahkanSandi([[username, sandi]]); muat(); };

  const isianBidang = (nilai, lain) => input('username', { value: nilai, autocomplete: 'off', autocapitalize: 'none', pattern: POLA_BIDANG, title: KET_BIDANG, ...lain });
  const form = (a, tetap = AKUN_BAKU[a?.username] && a.username) => {
    const berakhir = isian('Akun berlaku sampai', input('berakhir', { type: 'date', value: a?.berakhir || '' }));
    const peran = pilih('peran', Object.entries(PERAN).filter(([k]) => tetap ? k === AKUN_BAKU[tetap][0] : superAdmin() ? k !== 'super' || opd === OPD_UTAMA : !['admin', 'super'].includes(k)), a?.peran || AKUN_BAKU[tetap]?.[0] || 'petugas', { onchange: () => atur() });
    const atur = () => { const tamu = peran.value === 'tamu'; berakhir.hidden = !tamu; berakhir.querySelector('input').disabled = !tamu; };
    atur();
    bukaDialog(a ? 'Edit akun ' + akunLengkap(a.username) : 'Tambah akun', formulir([
      isian('Nama', input('nama', { value: a?.nama || AKUN_BAKU[tetap]?.[1] || '', maxlength: 100, autocomplete: 'off' })),
      isian('Bidang', isianBidang(a?.username || tetap || '', { readonly: !!tetap || (a && !(a.lama && a.aktif === 'ya')) }), tetap ? 'Nama akun baku tidak dapat diganti.' : a ? `Setelah @, menjadi ${opd}@bidang. Jika diganti, akun mendapat password baru dan surat lamanya ikut pindah.` : `Contoh: sekretariat, lalu masuk sebagai ${akunLengkap('sekretariat')}. Untuk akun per orang: sekretariat.budi`),
      isian('Peran', peran), berakhir,
      a && isian('Status', pilih('aktif', [['ya', 'Aktif'], ['tidak', 'Nonaktif']], a.aktif))
    ], a ? 'Simpan' : 'Buat akun', async f => {
      const username = f.username.trim().toLowerCase();
      if (a) {
        await minta('akun.ubah', { ...f, username: a.username });
        if (username !== a.username && f.aktif === 'ya') return pindah({ ...a, nama: f.nama }, username);
        dialog.close(); kabari('Akun disimpan'); return muat();
      }
      const sandi = sandiAcak();
      await minta('akun.buat', { ...f, username, sandi: await turunkan(username, sandi), sandi_awal: sandi });
      serahkan(username, sandi);
    }));
  };

  // Surat lama tetap milik akun barunya. Akun yang dipindahkan tidak bisa dipakai masuk lagi.
  const pindah = async (a, bidang) => {
    const sandi = sandiAcak();
    const data = { username: a.username, bidang, nama: a.nama, sandi: await turunkan(bidang, sandi), sandi_awal: sandi };
    const r = await minta('akun.pindah', data);
    if (!r.ada) return serahkan(bidang, sandi);
    bukaDialog('Gabungkan akun', h('p', {}, `${akunLengkap(bidang)} sudah ada (${r.nama}). Surat buatan ${a.nama} akan bisa dikoreksi oleh akun itu, dan ${akunLengkap(a.username)} berhenti berlaku.`),
      formulir([], 'Gabungkan', async () => { await minta('akun.pindah', { ...data, gabung: true }); dialog.close(); kabari('Akun digabungkan'); await muat(); }));
  };
  const pindahDiri = a => bukaDialog('Ganti username ' + akunLengkap(a.username), h('p', { class: 'redup' }, 'Username lama berhenti berlaku. Surat, nomor, dan QR tidak berubah.'), formulir([
    isian('Bidang', isianBidang(superAdmin() ? SUPER : a.peran === 'admin' ? 'subag.umum' : ''), superAdmin() ? `${SUPER} masuk tanpa awalan OPD` : `Setelah @, menjadi ${opd}@bidang`),
    isian('Nama', input('nama', { value: a.nama, maxlength: 100, autocomplete: 'off' })), sandiBaru('Password baru')
  ], 'Ganti username', async f => {
    const bidang = f.username.trim().toLowerCase();
    const r = await minta('akun.pindah', { username: a.username, bidang, nama: f.nama, sandi: await turunkan(bidang, f.sandi) });
    simpanSesi(r.token); dialog.close(); await mulai(); kabari('Akun Anda sekarang ' + akunLengkap(bidang));
  }));

  const aturUlang = a => bukaDialog('Ganti Password ' + akunLengkap(a.username), h('p', {}, `Password lama ${a.nama} tidak berlaku lagi dan sesi yang sedang terbuka akan berakhir.`),
    formulir([], 'Buat password baru', async () => {
      const sandi = sandiAcak();
      await minta('akun.sandi', { username: a.username, sandi: await turunkan(a.username, sandi), sandi_awal: sandi });
      serahkan(a.username, sandi);
    }));
  const hapus = a => bukaDialog('Hapus akun ' + akunLengkap(a.username), h('p', {}, `Akun ${a.nama} hilang dari daftar dan tidak bisa dipakai masuk lagi. Surat yang pernah dibuatnya tetap ada. Akun baru dengan username yang sama dapat mengoreksi surat itu.`),
    formulir([], 'Hapus akun', async () => { await minta('akun.hapus', { username: a.username }); dialog.close(); kabari('Akun dihapus'); await muat(); }, 'trash'));
  await muat();
}

/* ---------- Pengaturan ---------- */

// SKB Menag 1205/2026, Menaker 3/2026, Menpan RB 2/2026. Tambahkan tahun berikutnya setelah SKB-nya terbit.
const SKB = {
  2027: {
    '01-01': 'Tahun Baru 2027 Masehi', '01-05': 'Isra Mikraj', '02-05': 'Cuti bersama Imlek', '02-06': 'Tahun Baru Imlek 2578',
    '03-08': 'Hari Suci Nyepi', '03-09': 'Cuti bersama Idulfitri', '03-10': 'Idulfitri 1448 H', '03-11': 'Idulfitri 1448 H', '03-12': 'Cuti bersama Idulfitri', '03-15': 'Cuti bersama Idulfitri',
    '03-25': 'Cuti bersama Wafat Yesus Kristus', '03-26': 'Wafat Yesus Kristus', '03-28': 'Paskah', '05-01': 'Hari Buruh Internasional', '05-06': 'Kenaikan Yesus Kristus',
    '05-17': 'Iduladha 1448 H', '05-18': 'Cuti bersama Iduladha', '05-19': 'Cuti bersama Waisak', '05-20': 'Hari Raya Waisak 2571', '06-01': 'Hari Lahir Pancasila', '06-06': 'Tahun Baru Islam 1449 H',
    '08-15': 'Maulid Nabi Muhammad SAW', '08-17': 'Proklamasi Kemerdekaan', '12-24': 'Cuti bersama Natal', '12-25': 'Natal', '12-26': 'Isra Mikraj'
  }
};

// Klik banyak tanggal, lalu simpan sekali.
function kalenderLibur(simpan) {
  const ada = new Map(D.libur.map(l => [l.tanggal, l.keterangan])), baru = new Map(), hapus = new Set();
  const kini = Number(D.hariIni.slice(0, 4));
  let tahun = Math.max(kini, D.tahunMulai);
  const bulan = h('div', { class: 'setahun' }), skb = h('div'), ringkas = h('span', { 'aria-live': 'polite' });
  const ket = isian('Keterangan', input('keterangan', { maxlength: 100, autocomplete: 'off', required: false, placeholder: 'Contoh: Libur semester' }), 'Dipakai untuk semua tanggal baru yang Anda klik.');
  const kelas = t => hapus.has(t) ? 'dihapus' : baru.has(t) ? 'ditandai' : ada.has(t) ? 'libur' : '';
  const nama = t => `${tgl(t, 'long')}${hapus.has(t) ? ', akan dihapus' : baru.has(t) ? ', akan ditambah' : ''}${baru.get(t) || ada.get(t) ? ': ' + (baru.get(t) || ada.get(t)) : ''}`;
  const tandai = el => {
    const t = el.dataset.t;
    el.className = kelas(t);
    el.setAttribute('aria-pressed', (baru.has(t) || ada.has(t)) && !hapus.has(t));
    el.setAttribute('aria-label', nama(t)); el.title = nama(t);
  };
  const hitung = () => {
    ringkas.textContent = baru.size || hapus.size ? [baru.size && `${baru.size} ditambah`, hapus.size && `${hapus.size} dihapus`].filter(Boolean).join(', ') : 'Klik tanggal untuk menandai';
    ket.hidden = ![...baru.values()].includes('');
  };
  const klik = e => {
    const el = e.target.closest('[data-t]');
    if (!el) return;
    const t = el.dataset.t, k = ada.has(t) ? hapus : baru;
    if (k.has(t)) k.delete(t); else if (k === hapus) hapus.add(t); else baru.set(t, SKB[tahun]?.[t.slice(5)] || '');
    tandai(el); hitung();
  };
  bulan.addEventListener('click', klik);
  const gambar = () => {
    bulan.replaceChildren(...Array.from({ length: 12 }, (_, b) => {
      const awal = new Date(Date.UTC(tahun, b, 1)), n = new Date(Date.UTC(tahun, b + 1, 0)).getUTCDate();
      return h('section', {}, h('h3', {}, awal.toLocaleDateString('id-ID', { month: 'long', timeZone: 'UTC' })),
        h('div', { class: 'sebulan' }, ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'].map(x => h('span', { 'aria-hidden': 'true' }, x)),
          Array.from({ length: (awal.getUTCDay() + 6) % 7 }, () => h('span')),
          Array.from({ length: n }, (_, i) => {
            const el = h('button', { type: 'button', 'data-t': `${tahun}-${String(b + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}` }, String(i + 1));
            tandai(el);
            return el;
          })));
    }));
    const isi = Object.entries(SKB[tahun] || {}).map(([t, k]) => [`${tahun}-${t}`, k]);
    skb.replaceChildren(isi.length ? tombol(`Tandai libur nasional ${tahun}`, () => {
      for (const [t, k] of isi) if (ada.has(t)) hapus.delete(t); else baru.set(t, k);
      gambar();
    }, { i: 'magic-wand' }) : '');
    hitung();
  };
  const tahunan = [kini - 1, kini, kini + 1].filter(t => t >= Math.min(kini, D.tahunMulai));
  gambar();
  bukaDialog('Hari libur dan cuti bersama',
    h('div', { class: 'deret' }, pilih('tahun', tahunan.map(t => [t, String(t)]), tahun, { 'aria-label': 'Tahun', onchange: e => { tahun = Number(e.target.value); gambar(); } }), skb),
    bulan,
    h('div', { class: 'simpan-libur' }, formulir([ket, ringkas], 'Simpan', async f => {
      if (!baru.size && !hapus.size) throw new Error('Klik tanggalnya dulu.');
      const k = (f.keterangan || '').trim();
      if (!k && [...baru.values()].includes('')) throw new Error('Isi keterangan untuk tanggal yang Anda klik.');
      await simpan('libur.simpan', { tambah: [...baru].map(([tanggal, n]) => ({ tanggal, keterangan: n || k })), hapus: [...hapus] }, 'Hari libur disimpan');
    })));
  dialog.classList.add('lebar');
}

const JENIS = { umum: 'Umum: penerima dan perihal', sk: 'SK: tentang', cuti: 'Cuti: nama, tanggal, kelompok', perjadin: 'Perjalanan dinas: tugas, tujuan, tanggal' };

const TAB_ATUR = [['akun', 'Akun', 'users'], ['pegawai', 'Data pegawai', 'users-three'], ['kode', 'Kode surat', 'hash'], ['naskah', 'Template surat', 'note-pencil'], ['kop', 'Kop dan penandatangan', 'signature'], ['buku', 'Buku dan berkas', 'books'], ['disposisi', 'Disposisi', 'share-network'], ['libur', 'Hari libur', 'calendar-dots'], ['catatan', 'Catatan', 'clock-counter-clockwise'], ['profil', 'Profil OPD', 'buildings']];

// Bilah tab dengan panah kiri dan kanan, hanya tampil bila tabnya tidak muat.
function tabGeser(nav) {
  const panah = (i, label, arah) => tombolIkon(i, label, () => nav.scrollBy({ left: arah * nav.clientWidth * .7, behavior: tenang() ? 'auto' : 'smooth' }));
  const kiri = panah('caret-left', 'Geser tab ke kiri', -1), kanan = panah('caret-right', 'Geser tab ke kanan', 1);
  const atur = () => {
    // Diukur dari wadahnya, bukan dari nav, karena lebar nav berubah saat panah muncul.
    kiri.hidden = kanan.hidden = nav.scrollWidth <= el.clientWidth;
    kiri.disabled = nav.scrollLeft <= 1;
    kanan.disabled = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 1;
  };
  const el = h('div', { class: 'tab-geser' }, kiri, nav, kanan);
  nav.addEventListener('scroll', atur, { passive: true });
  new ResizeObserver(atur).observe(el);
  return el;
}

// Super admin berpindah antar-OPD tanpa keluar: sesinya sama, hanya OPD yang dituju berganti.
async function bukaOpd(o) {
  const lama = opd, token = sesi, pindah = x => { pilihOpd(x); simpanSesi(token); };
  pindah(o);
  pegawai = null;
  try { await mulai(); return true; } catch (err) { if (D) { pindah(lama); kabari(err.message); } }
}
const pilihanOpd = () => superAdmin() && D.opd?.length > 1 && pilih('opd', D.opd.map(o => [o, o.toUpperCase()]), opd, { 'aria-label': 'OPD', onchange: async e => { if (!await bukaOpd(e.target.value)) e.target.value = opd; } });

// Halaman pertama super admin: keadaan tiap OPD, jalan masuk ke datanya, dan tempat menambah OPD.
function halamanOpd(main) {
  const tahun = Number(D.hariIni.slice(0, 4)), lembar = h('div', { class: 'lembar' }, kerangka(3));
  const angka = n => n?.toLocaleString('id-ID') ?? '';
  const muat = () => minta('opd.daftar').then(r => lembar.replaceChildren(h('table', {},
    h('thead', {}, h('tr', {}, ['OPD', `Surat keluar ${tahun}`, `Surat masuk ${tahun}`, ''].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, r.map(baris)))),
  err => lembar.replaceChildren(h('p', { class: 'galat' }, err.message)));
  const baris = x => h('tr', {}, h('td', {}, h('b', {}, x.nama), h('div', { class: 'redup kecil' }, x.galat || x.opd.toUpperCase())),
    h('td', { class: 'nomor', 'data-nama': 'Surat keluar' }, angka(x.keluar)), h('td', { class: 'nomor', 'data-nama': 'Surat masuk' }, angka(x.masuk)), h('td', {}, h('div', { class: 'deret' },
      [['surat', 'Lihat surat', 'files'], ['atur', 'Kelola', 'gear-six']].map(([ke, teks, i]) => tombol(teks, async () => { if (x.opd === opd || await bukaOpd(x.opd)) location.hash = ke; }, { i })),
      !x.utama && x.keluar === 0 && x.masuk === 0 && tombol('Hapus', () => hapus(x), { gaya: 'bahaya' }))));

  const tambah = () => {
    const contoh = h('p', { class: 'redup kecil' });
    const tulis = nilai => { const o = nilai.toLowerCase().replace(/[^a-z0-9]/g, '') || 'dinkes'; contoh.textContent = `Akun yang langsung dibuat: ${o}@subag.umum dan ${o}@pelayanan. Awalan ${o}@ tidak bisa diganti setelah dibuat.`; };
    tulis('');
    bukaDialog('Tambah OPD', formulir([
      isian('Nama OPD', input('opd', { maxlength: 100, autocomplete: 'off' }), 'Contoh: Dinas Kesehatan'),
      isian('Singkatan di nomor surat', input('singkatan', { maxlength: 20, autocomplete: 'off', oninput: e => tulis(e.target.value) }), 'Contoh: DINKES'), contoh,
      isian('Hari kerja', pilih('sabtu', HARI_KERJA))
    ], 'Tambah OPD', async f => {
      const [baku, akun] = await akunAwal();
      const r = await minta('opd.buat', { ...f, baku }, 180000);
      D = await minta('awal');
      banyakOpd = D.banyakOpd;
      tampil();
      serahkanSandi(akun, r.opd);
    }, 'plus'));
  };
  const hapus = x => bukaDialog('Hapus ' + x.nama, h('p', {}, `Semua akun ${x.opd}@ berhenti berlaku, dan data OPD ini masuk Sampah Google Drive. OPD yang sudah punya surat tidak bisa dihapus.`),
    formulir([], 'Hapus OPD', async () => {
      await minta('opd.hapus', { opd: x.opd });
      dialog.close();
      if (x.opd === opd) await bukaOpd(OPD_UTAMA); else { D = await minta('awal'); banyakOpd = D.banyakOpd; tampil(); }
      kabari('OPD dihapus');
    }, 'trash'));

  main.append(h('div', { class: 'kepala' }, h('h1', {}, 'Semua OPD'), tombol('Tambah OPD', tambah, { gaya: 'utama', i: 'plus' })),
    h('p', { class: 'redup' }, `${akunLengkap(D.pengguna.username)} memegang semua OPD di bawah ini.`), h('br'), lembar);
  muat();
}

function halamanAtur(main) {
  const bagian = (judul, aksi, ...isi) => h('section', { class: 'bagian' }, h('div', { class: 'kepala' }, h('h2', {}, judul), aksi), ...isi);
  const tabel = (kepala, baris) => h('div', { class: 'lembar' }, h('table', {}, h('thead', {}, h('tr', {}, kepala.map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, baris)));
  const simpan = async (aksi, data, pesan) => { await minta(aksi, data); D = await minta('awal'); dialog.close(); kabari(pesan); tampil(); };
  const langsung = (...a) => simpan(...a).catch(err => kabari(err.message));

  // Memilih dari daftar mengisi Kode dan Nama; keduanya tetap bisa diubah.
  const pilihanBaku = () => {
    const ada = new Set(D.kode.map(k => k.kode)), el = h('select', { onchange: () => {
      const b = KODE_BAKU.find(x => x[0] === el.value);
      if (b) [el.form.elements.kode.value, el.form.elements.nama.value] = b;
    } }, h('option', { value: '' }, 'Ketik sendiri'), KELOMPOK_KODE.map((g, i) => {
      const isi = KODE_BAKU.filter(([kode]) => +kode[0] === i && !ada.has(kode));
      return isi.length && h('optgroup', { label: g }, isi.map(([kode, nama]) => h('option', { value: kode }, `${kode} - ${nama}`)));
    }).filter(Boolean));
    return el;
  };
  const formKode = k => bukaDialog(k ? `Ubah kode ${k.kode}` : 'Tambah kode', formulir([
    !k && isian('Pilih dari daftar kode', pilihanBaku()),
    !k && isian('Kode', input('kode', { pattern: '\\d{3}(\\.\\d{1,3}){0,5}[A-Za-z]{0,4}', title: '3 angka, boleh bertingkat dengan titik atau diikuti huruf', autocomplete: 'off' }), 'Contoh: 420, 420SK, atau 400.3.5'),
    isian('Nama', input('nama', { value: k?.nama || '', maxlength: 60, autocomplete: 'off' })),
    !k && isian('Bentuk isian', pilih('jenis', Object.entries(JENIS)), 'Tidak dapat diubah setelah dibuat'),
    isian('Status', pilih('aktif', [['ya', 'Dipakai'], ['tidak', 'Tidak dipakai lagi']], k?.aktif || 'ya'))
  ], 'Simpan', f => simpan('kode.simpan', { ...f, kode: k?.kode || f.kode, baru: !k }, 'Kode disimpan')));

  const formHapusKode = k => bukaDialog(`Hapus kode ${k.kode}`, h('p', {}, `${k.kode} ${k.nama} hilang dari pilihan. Kode yang sudah punya surat tidak bisa dihapus.`),
    formulir([], 'Hapus kode', () => simpan('kode.hapus', { kode: k.kode }, 'Kode dihapus'), 'trash'));

  const formBuka = t => bukaDialog(`Buka buku ${t}`, h('p', { class: 'redup' }, 'Buku terbuka selama 24 jam, lalu terkunci lagi dengan sendirinya. Pembukaan ini tercatat.'),
    formulir(isian('Alasan', input('alasan', { maxlength: 300 })), 'Buka 24 jam', f => simpan('tahun.buka', { ...f, tahun: t }, `Buku ${t} dibuka`)));

  const formPenerima = n => bukaDialog(n ? 'Ubah penerima disposisi' : 'Tambah penerima disposisi', formulir(
    isian('Jabatan atau nama', input('nama', { value: n || '', maxlength: 100, autocomplete: 'off' }), n && 'Surat yang sudah didisposisikan tetap memakai nama lama.'), n ? 'Simpan' : 'Tambah',
    f => n ? simpan('penerima.ubah', { nama: n, baru: f.nama }, 'Penerima disimpan') : simpan('penerima.tambah', f, 'Penerima ditambahkan')));

  const formKop = () => bukaDialog('Ubah kop surat', formulir(isian('Isi kop', h('textarea', { name: 'kop', required: true, rows: 6 }, D.kop.join('\n')),
    'Satu baris per baris kop, paling banyak 6. Baris pertama nama pemerintah daerah, baris kedua nama dinas.'), 'Simpan',
    f => simpan('kop.simpan', { baris: f.kop.split('\n') }, 'Kop surat disimpan')));

  const berkas = h('div', { class: 'lembar' }, kerangka(2)), sisa = h('p', { class: 'redup kecil' });
  const formLepas = t => bukaDialog(`Lepas berkas tahun ${t.tahun}`,
    h('ol', { class: 'langkah' }, h('li', {}, 'Buka folder di bawah dengan akun Google Dinas, lalu unduh ke komputer.', h('div', { class: 'deret' }, t.folder.map(([n, url]) => h('a', { class: 'tombol', href: url, target: '_blank', rel: 'noopener noreferrer' }, ikon('folder-open'), n)))),
      h('li', {}, 'Periksa hasil unduhan dapat dibuka, lalu simpan di tempat aman.'), h('li', {}, `Lepas ${t.ada.toLocaleString('id-ID')} berkas dari SINUDIN. Berkas masuk Sampah Drive dan terhapus permanen setelah 30 hari. Nomor dan data suratnya tetap ada.`)),
    formulir([h('label', { class: 'centang' }, h('input', { type: 'checkbox', required: true }), h('span', {}, 'Salinan berkas sudah saya unduh dan periksa')),
      isian(`Ketik ${t.tahun} untuk melanjutkan`, input('ketik', { inputmode: 'numeric', autocomplete: 'off' }))], 'Lepas berkas',
    f => simpan('berkas.lepas', { tahun: t.tahun, ketik: f.ketik, tersimpan: true }, 'Berkas dilepas')));

  const kini = Number(D.hariIni.slice(0, 4));
  const log = h('div', { class: 'lembar' }, kerangka(4));
  // Tab ada di alamat (#atur=libur), jadi tetap terbuka setelah menyimpan dan tombol kembali berfungsi.
  const diminta = location.hash.split('=')[1];
  const pilihan = TAB_ATUR.some(([k]) => k === diminta) && (D.naskah || !['naskah', 'kop'].includes(diminta)) ? diminta : 'akun';
  main.append(h('div', { class: 'kepala' }, h('h1', {}, 'Pengaturan'), pilihan !== 'akun' && pilihanOpd()),
    tabGeser(h('nav', { class: 'tab', 'aria-label': 'Bagian pengaturan' }, TAB_ATUR.filter(([k]) => (k !== 'profil' || D.profil) && (!['naskah', 'kop'].includes(k) || D.naskah)).map(([k, nama, i]) => h('a', { href: '#atur=' + k, 'aria-current': k === pilihan && 'page' }, ikon(i, k === pilihan), nama)))));
  const aktif = main.querySelector('.tab [aria-current]');
  aktif.parentNode.scrollLeft = aktif.offsetLeft - aktif.parentNode.offsetLeft - 40;

  const isi = {
    akun: () => halamanAkun(main),
    pegawai: () => aturPegawai(main, bagian),
    kode: () => main.append(bagian('Kode surat', tombol('Tambah kode', () => formKode(), { i: 'plus' }),
      tabel(['Kode', 'Nama', 'Status', ''], [...D.kode].sort((a, b) => a.kode.localeCompare(b.kode)).map(k => h('tr', {},
        h('td', { class: 'nomor' }, k.kode), h('td', {}, k.nama),
        h('td', {}, h('span', { class: 'tanda ' + (k.aktif === 'ya' ? 'ok' : '') }, k.aktif === 'ya' ? 'Dipakai' : 'Tidak dipakai')),
        h('td', {}, h('div', { class: 'deret' }, tombol('Ubah', () => formKode(k)), tombol('Hapus', () => formHapusKode(k), { gaya: 'bahaya' })))))))),
    buku: () => { main.append(bagian('Buku per tahun', null, tabel(['Tahun', 'Status', ''], D.tahun.map(t => h('tr', {},
      h('td', { class: 'nomor' }, String(t.tahun)),
      h('td', {}, h('span', { class: 'tanda ' + (t.terkunci ? '' : 'ok') }, t.terkunci ? 'Terkunci' : t.tahun === kini ? 'Berjalan' : 'Dibuka sementara'),
        !!t.bukaSampai && h('div', { class: 'redup kecil' }, 'Sampai ' + new Date(t.bukaSampai).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }))),
      h('td', {}, t.tahun < kini && t.tahun >= D.tahunMulai && (t.terkunci ? tombol('Buka sementara', () => formBuka(t.tahun), { i: 'lock-open' })
        : tombol('Kunci sekarang', () => langsung('tahun.kunci', { tahun: t.tahun }, `Buku ${t.tahun} dikunci`), { i: 'lock' }))))))),
    bagian('Berkas per tahun', null, h('p', { class: 'redup kecil' }, 'Berkas tahun berjalan dan tahun lalu disimpan di SINUDIN. Berkas yang lebih lama diunduh, lalu dilepas agar penyimpanan tidak penuh.'), sisa, h('br'), berkas),
      !D.naskah && bagian('Kop surat buku rekap', tombol('Ubah kop', formKop, { i: 'pencil-simple' }), h('div', { class: 'lembar kop-contoh' }, kopSurat())) || ''); muatBerkas(); },
    naskah: () => aturTemplate(main, { bagian, tabel, simpan, langsung }),
    kop: () => aturKop(main, { bagian, tabel, simpan, langsung, formKop }),
    disposisi: () => main.append(bagian('Penerima disposisi surat masuk', tombol('Tambah penerima', () => formPenerima(), { i: 'plus' }),
      D.penerima.length ? tabel(['Jabatan atau nama', ''], D.penerima.map(n => h('tr', {}, h('td', {}, n),
        h('td', {}, h('div', { class: 'deret' }, tombol('Ubah', () => formPenerima(n)), tombol('Hapus', () => langsung('penerima.hapus', { nama: n }, 'Penerima dihapus'), { gaya: 'bahaya' }))))))
        : h('div', { class: 'lembar' }, h('p', { class: 'kosong' }, 'Belum ada penerima.')))),
    libur: () => main.append(bagian('Hari libur dan cuti bersama', tombol('Atur di kalender', () => kalenderLibur(simpan), { i: 'calendar-dots' }),
      h('p', { class: 'redup kecil' }, 'Tanggal di sini tidak dihitung sebagai hari cuti. Minggu tidak pernah dihitung. Sabtu dihitung hanya untuk Pendidik dan Tenaga Kependidikan.'), h('br'),
      D.libur.length ? tabel(['Tanggal', 'Keterangan', ''], [...D.libur].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).map(l => h('tr', {},
        h('td', { class: 'tgl' }, tgl(l.tanggal, 'long')), h('td', {}, l.keterangan),
        h('td', {}, tombol('Hapus', () => langsung('libur.simpan', { hapus: [l.tanggal] }, 'Hari libur dihapus'), { gaya: 'bahaya' })))))
        : h('div', { class: 'lembar' }, h('p', { class: 'kosong' }, 'Belum ada hari libur.')))),
    profil: () => main.append(
      bagian('Profil OPD', null, h('p', { class: 'redup kecil' }, 'Singkatan dan pola nomor hanya berlaku untuk nomor yang dibuat sesudah disimpan.'), h('br'), formulir([
        isian('Nama OPD', input('opd', { value: D.profil.nama, maxlength: 100 })),
        isian('Singkatan di nomor surat', input('singkatan', { value: D.profil.singkatan, maxlength: 20 })),
        D.profil.nomor && [isian('Pola nomor surat', input('nomor', { value: D.profil.nomor, maxlength: 80, autocomplete: 'off', oninput: e => { contohNomor.textContent = 'Hasilnya: ' + nomorContoh(e.target.value); } }),
          'Bagian yang tersedia: {kode} {urut} {akhiran} {opd} {bulan} {tahun}. {urut:3} menulis minimal 3 angka, {akhiran} adalah huruf di kode seperti SK pada 420SK.'), contohNomor,
        isian('Tempat di surat', input('tempat', { value: D.profil.tempat, maxlength: 60, required: false }), 'Contoh: Padang Aro'),
        isian('Kepala daerah', input('kepala', { value: D.profil.kepala, maxlength: 100, required: false }), 'Tertulis di kop kepala daerah'),
        isian('Alamat di kop kepala daerah', input('alamat_kepala', { value: D.profil.alamat_kepala, maxlength: 300, required: false }))],
        isian('Hari kerja', pilih('sabtu', HARI_KERJA, D.profil.sabtu))
      ], 'Simpan profil', f => simpan('profil.simpan', f, 'Profil disimpan'))),
      !superAdmin() && bagian('Lanjutkan nomor lama', null, h('p', { class: 'redup kecil' }, `Untuk OPD yang pindah di tengah tahun: isi nomor urut terakhir yang sudah dipakai pada ${kini}. Hanya bisa sebelum kode itu punya nomor di SINUDIN.`), h('br'), formulir([
        isian('Kode', pilih('kode', D.kode.filter(k => k.aktif === 'ya').map(k => [k.kode, `${k.kode} ${k.nama}${D.awal[k.kode] ? ` (lanjut dari ${D.awal[k.kode]})` : ''}`]))),
        isian('Nomor urut terakhir', input('urut', { type: 'number', min: 0, max: 99999 }))
      ], 'Simpan nomor', f => simpan('nomor.awal', f, 'Nomor awal disimpan'))) || '',
      !superAdmin() && Object.keys(D.awal).length > 0 && bagian('Nomor lama yang sudah diisi', null, h('p', { class: 'redup kecil' }, 'Bisa dihapus selama kodenya belum punya nomor di SINUDIN tahun ini.'), h('br'),
        tabel(['Kode', 'Nomor urut terakhir', ''], Object.entries(D.awal).map(([k, n]) => h('tr', {}, h('td', { class: 'nomor' }, k), h('td', { 'data-nama': 'Nomor urut terakhir' }, String(n)),
          h('td', {}, tombol('Hapus', () => langsung('nomor.awalHapus', { kode: k }, 'Nomor lama dihapus'), { gaya: 'bahaya' })))))) || ''),
    catatan: () => { main.append(bagian('Catatan perubahan', null, log)); muatLog(); }
  };

  const nomorContoh = pola => ['', 'SK'].map(akhiran => pola.replace(/\{(\w+)(?::(\d))?\}/g, (semua, k, n) => ({ kode: '420', urut: '7', akhiran, opd: D.profil.singkatan, bulan: 'III', tahun: String(kini) }[k] ?? semua).padStart(Number(n) || 0, '0')).replace(/\/{2,}/g, '/').replace(/^\/|\/$/g, '')).join(' dan ');
  const contohNomor = h('p', { class: 'redup kecil' }, D.profil?.nomor && 'Hasilnya: ' + nomorContoh(D.profil.nomor));

  const muatBerkas = () => minta('berkas.ringkas').then(r => {
    const gb = n => (n / 1073741824).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' GB';
    sisa.textContent = `Penyimpanan Google terpakai ${gb(r.terpakai)}${r.batas > 0 ? ` dari ${gb(r.batas)}` : ''}.`;
    berkas.replaceChildren(r.tahun.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Tahun', 'Berkas', ''].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, r.tahun.map(t => h('tr', {},
      h('td', { class: 'nomor' }, String(t.tahun)), h('td', {}, [t.ada && `${t.ada.toLocaleString('id-ID')} tersimpan`, t.dilepas && `${t.dilepas.toLocaleString('id-ID')} dilepas`].filter(Boolean).join(', ')),
      h('td', {}, t.boleh && !!t.ada && tombol('Unduh dan lepas', () => formLepas(t), { i: 'box-arrow-down' }))))))
      : h('p', { class: 'kosong' }, 'Belum ada berkas.'));
  }, err => berkas.replaceChildren(h('p', { class: 'galat' }, err.message)));

  const muatLog = () => minta('log.daftar').then(r => log.replaceChildren(r.length
    ? h('table', {}, h('thead', {}, h('tr', {}, ['Waktu', 'Pelaku', 'Perubahan'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, r.map(l => h('tr', {},
      h('td', { class: 'tgl' }, `${tgl(l.waktu)} ${l.waktu.slice(11, 16)}`), h('td', { class: 'tgl' }, l.pelaku), h('td', {}, h('b', {}, l.aksi), l.rincian && h('div', { class: 'redup kecil' }, l.rincian))))))
    : h('p', { class: 'kosong' }, 'Belum ada perubahan.')), err => log.replaceChildren(h('p', { class: 'galat' }, err.message)));
  isi[pilihan]();
}

/* ---------- Mulai ---------- */

dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
mulai().catch(err => {
  if ($('.masuk')) return;
  $('#app').replaceChildren(h('div', { class: 'muat' }, h('p', {}, err.message), h('br'), tombol('Coba lagi', () => location.reload())));
});
