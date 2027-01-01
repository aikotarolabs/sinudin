'use strict';

/* Buku rekap tahunan: daftar, cetak A4, dan pemeriksaan QR. Memakai alat bantu dari app.js. */

// Urutan isi baris dari server: nomor, tanggal, pihak, penugas, perihal, tujuan, mulai, selesai, lama, status.
const NOMOR = 0, TANGGAL = 1, PIHAK = 2, PENUGAS = 3, PERIHAL = 4, TUJUAN = 5, MULAI = 6, SELESAI = 7, LAMA = 8, STATUS = 9;
const KOLOM_REKAP = {
  umum: [['Tanggal', TANGGAL, 'tgl'], ['Penerima', PIHAK, 'pihak'], ['Perihal', PERIHAL]],
  sk: [['Tanggal SK', TANGGAL, 'tgl'], ['Tentang', PERIHAL]],
  cuti: [['Tanggal', TANGGAL, 'tgl'], ['Nama', PIHAK], ['Mulai', MULAI, 'tgl'], ['Selesai', SELESAI, 'tgl'], ['Lama (hari)', LAMA, 'lama']],
  perjadin: [['Yang Ditugaskan', PIHAK, 'pihak'], ['Dalam Rangka', PERIHAL], ['Tujuan', TUJUAN], ['Berangkat', MULAI, 'tgl'], ['Kembali', SELESAI, 'tgl'], ['Lama (hari)', LAMA, 'lama']],
  tugas: [['Tanggal', TANGGAL, 'tgl'], ['Yang Ditugaskan', PIHAK, 'pihak'], ['Yang Menugaskan', PENUGAS], ['Tempat', TUJUAN], ['Perihal', PERIHAL]]
};
const lanskap = b => ['perjadin', 'tugas'].includes(b.jenis);
const tglAngka = t => /^\d{4}-\d\d-\d\d$/.test(t) ? t.split('-').reverse().join('/') : t;
const angka = n => n.toLocaleString('id-ID');

const kopSurat = (isi = D.kop) => h('div', { class: 'kop' }, h('img', { src: D.naskah?.gambar.logo || 'logo.png', alt: '' }),
  h('div', {}, isi.map((b, i) => i < 2 ? h('b', {}, b) : h('span', {}, i > 2 && h('br'), b))), D.naskah?.gambar.logo2 && h('img', { src: D.naskah.gambar.logo2, alt: '' }));

function tabelRekap(b, t) {
  // Lama hari baru dihitung mulai buku 2027.
  const kolom = KOLOM_REKAP[b.jenis].filter(k => k[1] !== LAMA || t >= D.tahunMulai);
  return h('table', {},
    h('colgroup', {}, h('col', { class: 'l-no' }), h('col', { class: 'l-nomor' }), kolom.map(k => h('col', { class: k[2] && 'l-' + k[2] }))),
    h('thead', {}, h('tr', {}, ['No', 'Nomor Surat', ...kolom.map(k => k[0])].map(j => h('th', { scope: 'col' }, j)))),
    h('tbody', {}, b.baris.map((r, i) => h('tr', {}, h('td', { class: 'tengah' }, String(i + 1)), h('td', {}, r[NOMOR], r[STATUS] === 'Batal' && ' (BATAL)'),
      kolom.map(([, k, gaya]) => h('td', { class: gaya && gaya !== 'pihak' && 'tengah' }, gaya === 'tgl' ? tglAngka(r[k]) : String(r[k])))))));
}

function gambarQr(isi) {
  const q = qrcode(0, 'M');
  q.addData(isi);
  q.make();
  const n = q.getModuleCount(), ns = 'http://www.w3.org/2000/svg';
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  const svg = document.createElementNS(ns, 'svg'), garis = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', `0 0 ${n + 8} ${n + 8}`);
  garis.setAttribute('d', d);
  svg.append(garis);
  return svg;
}
// Titik di kode bertingkat ditulis garis bawah, karena titik memisahkan bagian QR.
const tautCek = (t, b) => `${location.origin}${location.pathname}#cek=${t}.${b.kode.replaceAll('.', '_')}.${b.tanda}${opd === OPD_UTAMA ? '' : '.' + opd}`;

function rekapKode(buku, b) {
  return h('section', { class: lanskap(b) && 'lanskap' }, kopSurat(),
    h('h2', {}, 'REKAP NOMOR SURAT', h('br'), `KODE ${b.kode} ${b.nama.toUpperCase()}`, h('br'), `TAHUN ${buku.tahun}`),
    tabelRekap(b, buku.tahun),
    h('div', { class: 'akhir' }, b.tanda && gambarQr(tautCek(buku.tahun, b)),
      h('div', {}, h('b', {}, `Jumlah: ${angka(b.jumlah)} surat. Nomor terakhir: ${b.terakhir}`), h('br'),
        b.tanda ? `Dikunci ${tgl(buku.dikunci, 'long')}. Pindai QR lalu masuk ke SINUDIN untuk mencocokkan rekap kode ${b.kode} tahun ${buku.tahun} dengan data aslinya.`
          : 'DRAF. QR keaslian terbit setelah buku tahun ini dikunci.')));
}

// Songket sampul digambar sebagai vektor agar tetap tajam saat dicetak. Satu sel 2 mm.
function songketCetak(lebar, tinggi) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), benang = { 1: '', 2: '' };
  for (let y = 0; y < tinggi; y++) for (let x = 0; x < lebar; x++) { const v = motif(x, y); if (v) benang[v] += `M${x} ${tinggi - y - 1}h.88v.5h-.88z`; }
  svg.setAttribute('viewBox', `0 0 ${lebar} ${tinggi}`);
  for (const v of [1, 2]) { const g = document.createElementNS(ns, 'path'); g.setAttribute('class', 'benang' + v); g.setAttribute('d', benang[v]); svg.append(g); }
  return svg;
}

function sampul(buku) {
  return [
    h('section', { class: 'sampul' }, songketCetak(105, 126), h('img', { class: 'alam', src: 'gambar/masuk.webp?3', alt: '' }),
      h('div', { class: 'instansi' }, h('img', { src: 'gambar/solsel.png', alt: '' }), h('p', {}, D.kop[0], h('br'), h('b', {}, D.kop[1]))),
      h('div', { class: 'judul' }, h('h1', {}, 'Buku Rekap', h('br'), 'Nomor Surat'), h('p', {}, 'Tahun ', h('b', {}, String(buku.tahun)))),
      h('div', { class: 'alas' }, h('img', { src: 'gambar/sobek.svg', alt: '' }), h('img', { class: 'logo-buku', src: 'gambar/logo-cetak.png', alt: '' }), h('div', {}, h('b', {}, 'SINUDIN'), h('p', {}, 'Sistem Numerasi Naskah Dinas')))),
    h('section', {}, h('h2', {}, 'RINGKASAN', h('br'), `TAHUN ${buku.tahun}`),
      h('table', {}, h('colgroup', {}, h('col', { class: 'l-tgl' }), h('col'), h('col', { class: 'l-tgl' }), h('col', { class: 'l-pihak' }), h('col', { class: 'l-pihak' })),
        h('thead', {}, h('tr', {}, ['Kode', 'Nama', 'Jumlah', 'Nomor Pertama', 'Nomor Terakhir'].map(j => h('th', { scope: 'col' }, j)))),
        h('tbody', {}, buku.bagian.map(b => h('tr', {}, h('td', { class: 'tengah' }, b.kode), h('td', {}, b.nama), h('td', { class: 'tengah' }, angka(b.jumlah)), h('td', {}, b.pertama), h('td', {}, b.terakhir))),
          h('tr', {}, h('th', { colspan: 2 }, 'Jumlah'), h('th', {}, angka(buku.bagian.reduce((n, b) => n + b.jumlah, 0))), h('th', { colspan: 2 })))))
  ];
}

async function cetakIsi(isi, namaBerkas) {
  const wadah = $('#cetak');
  wadah.replaceChildren(...isi);
  await Promise.all([...wadah.querySelectorAll('img')].map(g => g.decode().catch(() => {})));
  // Judul halaman menjadi nama berkas saat disimpan sebagai PDF.
  const judul = document.title;
  document.title = namaBerkas;
  addEventListener('afterprint', () => { document.title = judul; wadah.replaceChildren(); }, { once: true });
  print();
}

async function cetakBuku(tahun, kode) {
  const buku = await minta('buku.isi', { tahun, kode });
  await cetakIsi([...(kode ? [] : sampul(buku)), ...buku.bagian.map(b => rekapKode(buku, b)), ...(buku.terkunci ? [] : [h('div', { class: 'draf' }, 'DRAF')])],
    kode ? `Rekap ${kode} tahun ${tahun}` : `Buku rekap nomor surat ${tahun}`);
}

function halamanBuku(main) {
  let tahun = D.tahun[0].tahun;
  const isi = h('div', { 'aria-live': 'polite' });
  const cetak = kode => async e => {
    const t = e.currentTarget, asli = [...t.childNodes];
    t.disabled = true;
    t.replaceChildren('Menyiapkan...');
    try { await cetakBuku(tahun, kode); } catch (err) { kabari(err.message); }
    t.disabled = false;
    t.replaceChildren(...asli);
  };
  const muat = async () => {
    const ini = tahun;
    isi.replaceChildren(h('div', { class: 'lembar' }, kerangka(6)));
    try {
      const b = await minta('buku.isi', { tahun, ringkas: true });
      if (ini !== tahun) return;
      if (!b.bagian.length) return isi.replaceChildren(h('div', { class: 'lembar' }, h('div', { class: 'kosong' }, h('img', { src: 'gambar/kosong.webp', alt: '', width: 640, height: 372 }), 'Belum ada surat di tahun ini.')));
      isi.replaceChildren(
        h('div', { class: 'kepala' }, h('p', { class: 'redup' }, b.terkunci ? `Buku ${tahun} terkunci sejak ${tgl(b.dikunci, 'long')}. Cetakan memuat QR keaslian.` : `Buku ${tahun} masih berjalan. Cetakan bertanda DRAF tanpa QR.`),
          tombol('Cetak seluruh buku', cetak(''), { gaya: 'utama', i: 'printer' })),
        h('div', { class: 'lembar' }, h('table', {}, h('thead', {}, h('tr', {}, ['Kode', 'Nama', 'Jumlah', 'Nomor terakhir', ''].map(j => h('th', { scope: 'col' }, j)))),
          h('tbody', {}, b.bagian.map(x => h('tr', {}, h('td', { class: 'nomor' }, x.kode), h('td', {}, x.nama), h('td', {}, `${angka(x.jumlah)} surat`), h('td', {}, x.terakhir),
            h('td', {}, tombol('Cetak', cetak(x.kode), { i: 'printer' }))))))),
        h('p', { class: 'redup kecil petunjuk' }, 'Pilih "Simpan sebagai PDF" di jendela cetak jika hanya perlu berkasnya. Matikan "Header dan footer" di jendela cetak.'));
    } catch (err) { isi.replaceChildren(h('p', { class: 'galat' }, err.message)); }
  };
  main.append(h('div', { class: 'kepala' }, h('h1', {}, 'Buku Rekap'),
    h('div', { class: 'pilih-tahun' }, pilih('tahun', D.tahun.map(t => [t.tahun, `Tahun ${t.tahun}`]), tahun, { 'aria-label': 'Tahun buku', onchange: e => { tahun = Number(e.target.value); muat(); } }))), isi);
  muat();
}

function halamanCek(main) {
  const [tahun, kode, tanda] = location.hash.slice(5).split('.');
  const isi = h('div', { 'aria-live': 'polite' }, h('div', { class: 'lembar' }, kerangka(5)));
  main.append(h('div', { class: 'kepala' }, h('h1', {}, 'Cek keaslian rekap')), isi);
  minta('buku.cek', { tahun, kode: (kode || '').replaceAll('_', '.'), tanda }).then(r => {
    const b = r.bagian[0];
    isi.replaceChildren(
      h('div', { class: 'status-cek' + (r.sah ? '' : ' beda') }, ikon(r.sah ? 'seal-check' : 'warning', true), h('div', {},
        h('h2', {}, r.sah ? 'Cetakan ini asli' : 'Tidak cocok dengan data SINUDIN'),
        h('p', {}, r.sah ? 'QR diterbitkan SINUDIN dan datanya belum berubah sejak dicetak. Cocokkan isi cetakan dengan rekap di bawah.'
          : 'QR ini tidak diterbitkan SINUDIN, atau data berubah setelah buku dicetak. Pakai rekap di bawah sebagai acuan dan cetak ulang bukunya.'),
        h('dl', {}, [['Rekap', `Kode ${b.kode} ${b.nama}, tahun ${r.tahun}`], ['Jumlah surat', angka(b.jumlah)], ['Nomor terakhir', b.terakhir], ['Status buku', r.terkunci ? `Terkunci ${tgl(r.dikunci, 'long')}` : 'Masih berjalan']]
          .map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])))),
      h('div', { class: 'lembar gulir' }, tabelRekap(b, r.tahun)));
  }, err => isi.replaceChildren(h('p', { class: 'galat' }, err.message)));
}
