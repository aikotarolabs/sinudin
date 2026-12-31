'use strict';

/* ---------- Data pegawai ---------- */

let pegawai = null; // daftar [nip, nama, jabatan, aktif], diambil sekali agar pencarian langsung muncul
const muatPegawai = () => pegawai ||= minta('pegawai.daftar').catch(err => { pegawai = null; throw err; });

const hariCuti = n => `${n} hari`;

// Isian NIP: ketik NIP atau nama, pilih orangnya, lalu nama dan sisa cutinya tampil.
function isianPegawai(s, kelompok, mulai) {
  const nip = input('nip', { value: s.nip || '', pattern: '\\d{18}', title: 'Pilih pegawai, atau ketik 18 angka NIP', autocomplete: 'off', placeholder: 'Ketik NIP atau nama' });
  const usul = h('div', { class: 'usul', hidden: true }), kartu = h('div', { 'aria-live': 'polite' });
  let urutan = 0, orang = '', tahunKartu;

  const muat = async () => {
    const ke = ++urutan;
    const tahun = tahunKartu = Number(mulai.value.slice(0, 4)) || tahunIni();
    if (!orang) return kartu.replaceChildren();
    kartu.replaceChildren(h('div', { class: 'kartu-cuti' }, kerangka(2)));
    try {
      const k = await minta('cuti.sisa', { nip: orang, tahun });
      if (ke !== urutan) return;
      const pilihan = kelompok.querySelector(`[value="${k.kelompok}"]`);
      if (pilihan && !kelompok.querySelector(':checked')) pilihan.checked = true;
      kartu.replaceChildren(ringkasCuti(k, muat));
    } catch (err) { if (ke === urutan) kartu.replaceChildren(h('p', { class: 'galat' }, err.message)); }
  };
  const pilihOrang = n => {
    if (n !== orang) kelompok.querySelectorAll('input').forEach(x => { x.checked = false; });
    orang = nip.value = n; usul.hidden = true; muat();
  };
  const cari = async () => {
    const kata = nip.value.trim().toLowerCase();
    if (kata === orang) return;
    if (orang) { orang = ''; urutan++; kartu.replaceChildren(); }
    if (kata.length < 3) { usul.hidden = true; return; }
    let daftar;
    try { daftar = await muatPegawai(); } catch (err) { usul.hidden = false; return usul.replaceChildren(h('p', { class: 'galat' }, err.message)); }
    if (nip.value.trim().toLowerCase() !== kata) return;
    const cocok = daftar.filter(([n, nama, , aktif]) => aktif === 'ya' && kata.split(/\s+/).every(w => n.startsWith(w) || nama.toLowerCase().includes(w)));
    if (cocok.length === 1 && cocok[0][0] === kata) return pilihOrang(kata);
    usul.hidden = false;
    usul.replaceChildren(...cocok.slice(0, 6).map(([n, nama]) => h('button', { type: 'button', onclick: () => { pilihOrang(n); nip.focus(); } }, h('b', {}, nama), h('span', {}, n))),
      cocok.length > 6 ? h('small', {}, `${cocok.length - 6} lainnya. Ketik lebih lengkap.`) : !cocok.length ? h('small', {}, 'Tidak ada di data pegawai. Minta admin menambahkannya di Pengaturan.') : '');
  };
  nip.addEventListener('input', cari);
  nip.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !usul.hidden) { e.preventDefault(); usul.querySelector('button')?.click(); }
    if (e.key === 'ArrowDown' && !usul.hidden) { e.preventDefault(); usul.querySelector('button')?.focus(); }
  });
  mulai.addEventListener('change', () => { if (orang && (Number(mulai.value.slice(0, 4)) || tahunIni()) !== tahunKartu) muat(); });
  muatPegawai().catch(() => {});
  if (s.nip) { orang = s.nip; muat(); }
  return h('div', { class: 'pegawai' }, isian('NIP pegawai', nip), usul, kartu);
}

/* ---------- Kartu sisa cuti ---------- */

const bolehIsi = () => D.pengguna.peran !== 'tamu';

function ringkasCuti(k, segarkan) {
  return h('div', { class: 'kartu-cuti' },
    h('div', { class: 'orang' }, h('b', {}, k.nama), h('small', {}, [k.jabatan, k.status].filter(Boolean).join(', '))),
    k.awal === null
      ? h('div', { class: 'angka-cuti' }, h('p', {}, `Sisa cuti awal tahun ${k.tahun} belum diisi.`), bolehIsi() && tombol('Isi sisa cuti', () => formSaldo(k, segarkan), { gaya: 'utama', i: 'plus' }))
      : h('div', { class: 'angka-cuti' }, h('div', { class: 'sisa' + (k.sisa <= 0 ? ' habis' : '') }, h('b', {}, String(k.sisa)), h('span', {}, `hari sisa cuti ${k.tahun}`)),
        h('p', { class: 'redup kecil' }, `Awal tahun ${hariCuti(k.awal)}, terpakai ${hariCuti(k.terpakai)}`)),
    k.ingat.map(t => h('p', { class: 'ingat' }, ikon('warning-circle'), h('span', {}, t))));
}

function formSaldo(k, selesai) {
  const ubah = k.awal !== null;
  const berkas = isianBerkas();
  const dasar = pilih('dasar', [['', 'Pilih dasar'], ...Object.entries(D.dasarSaldo).map(([n, maks]) => [n, `${n} (paling banyak ${maks} hari)`])], k.dasar || '');
  const lebih = h('div', { class: 'formulir' }, isian('Dasar kelebihan dari 12 hari', dasar), berkas.el,
    h('p', { class: 'redup kecil' }, k.berkas === 'ya' ? 'Bukti lama tetap dipakai jika tidak diganti.' : 'Lampirkan dokumen cuti yang sah dari tahun sebelumnya.'));
  const atur = n => { lebih.hidden = !(n > 12); dasar.required = n > 12; };
  const awal = input('awal', { type: 'number', min: 0, max: 24, step: 1, inputmode: 'numeric', value: ubah ? k.awal : 12, oninput: e => atur(Number(e.target.value)) });
  atur(ubah ? k.awal : 12);
  bukaDialog(`${ubah ? 'Ubah' : 'Isi'} sisa cuti ${k.tahun}`,
    h('p', {}, h('b', {}, k.nama), h('br'), h('span', { class: 'redup kecil' }, k.nip)),
    k.sisaLalu !== null && h('p', { class: 'redup' }, `Sisa cuti ${k.tahun - 1} menurut SINUDIN: ${hariCuti(k.sisaLalu)}.`),
    formulir([isian('Sisa cuti awal tahun (hari kerja)', awal, 'Jatah setahun 12 hari. Isi lebih dari 12 hanya jika ada sisa cuti tahun lalu.'), lebih, ubah && isianAlasan()], 'Simpan sisa cuti', async f => {
      const isi = f.awal > 12 ? await berkas.isi() : null;
      await minta('cuti.saldo', { nip: k.nip, tahun: k.tahun, awal: f.awal, dasar: f.dasar, alasan: f.alasan, isi: isi && await keBase64(isi) }, 180000);
      dialog.close(); kabari('Sisa cuti disimpan'); selesai();
    }));
}

async function bukaKartu(nip, tahun, segarkan = () => {}) {
  bukaDialog(`Kartu cuti ${tahun}`, kerangka(4));
  const isi = dialog.querySelector('.kerangka');
  let k;
  try { k = await minta('cuti.sisa', { nip, tahun }); } catch (err) { return isi.replaceWith(h('p', { class: 'galat' }, err.message)); }
  if (!isi.isConnected) return;
  const lagi = () => { segarkan(); bukaKartu(nip, tahun, segarkan); };
  let sisa = k.awal;
  isi.replaceWith(ringkasCuti(k, lagi), h('p', { class: 'redup kecil' }, `NIP ${k.nip}`, k.dicatat && [h('br'), `Sisa awal dicatat ${tgl(k.dicatat.pada)} oleh ${k.dicatat.oleh}`, k.dasar && `. Dasar: ${k.dasar}`]),
    k.cuti.length ? h('ol', { class: 'riwayat-cuti' }, k.cuti.map(c => {
      if (c.potong && sisa !== null) sisa -= c.lama;
      return h('li', {}, h('div', {}, h('b', {}, c.nomor), h('small', {}, `${c.jenis}, ${tgl(c.mulai)} sampai ${tgl(c.selesai)}`)),
        h('div', { class: 'potong' }, h('b', {}, c.potong ? `-${c.lama} hari` : hariCuti(c.lama)), h('small', {}, c.potong ? sisa !== null && `sisa ${sisa}` : 'tidak mengurangi')));
    })) : h('p', { class: 'redup' }, 'Belum ada cuti yang dicatat.'),
    h('div', { class: 'deret' }, k.berkas === 'ya' && tombolAmbil('cuti', { nip, tahun }, `Bukti sisa cuti ${tahun} - ${nip}`),
      admin() && k.awal !== null && tombol('Ubah sisa awal', () => formSaldo(k, lagi), { i: 'pencil-simple' })));
}

const saringCuti = { tahun: '', belum: '', cari: '', hal: 1, per: 25 };

function halamanCuti(main) {
  const kini = tahunIni(), daftar = [];
  // Cuti Januari sudah diminta sejak Desember.
  if (D.hariIni.slice(5, 7) === '12') daftar.push(kini + 1);
  for (let t = kini; t >= Math.min(kini, D.tahunMulai); t--) daftar.push(t);
  saringCuti.tahun ||= String(kini);
  halamanDaftar(main, {
    judul: 'Sisa cuti pegawai', aksi: 'cuti.daftar', saring: saringCuti, petunjuk: 'Cari NIP atau nama', benda: 'pegawai', tahun: daftar,
    penyaring: [{ nama: 'belum', label: 'Keadaan', daftar: [['', 'Semua pegawai'], ['isi', 'Sudah diisi'], ['belum', 'Belum diisi'], ['habis', 'Cuti habis']] }],
    kepala: ['Nama dan NIP', 'Jabatan', 'Awal', 'Terpakai', 'Sisa'],
    baris: (b, muat) => h('tr', { class: 'klik', onclick: () => bukaKartu(b.nip, Number(saringCuti.tahun), muat) },
      h('td', {}, h('button', { type: 'button', class: 'taut nama' }, b.nama), h('div', { class: 'redup kecil' }, b.nip)), h('td', { class: 'kecil' }, b.jabatan),
      b.awal === null ? [h('td', {}), h('td', {}), h('td', {}, h('span', { class: 'tanda' }, 'Belum diisi'))]
        : [h('td', { 'data-nama': 'Awal' }, String(b.awal)), h('td', { 'data-nama': 'Terpakai' }, String(b.terpakai)), h('td', { 'data-nama': 'Sisa' }, h('span', { class: 'tanda ' + (b.sisa > 0 ? 'ok' : 'stop') }, hariCuti(b.sisa)))])
  });
}

/* ---------- Pengaturan data pegawai ---------- */

function aturPegawai(main, bagian) {
  const hasil = h('div', { class: 'lembar' }, kerangka(4));
  const kata = h('input', { type: 'search', 'aria-label': 'Cari pegawai', placeholder: 'Cari NIP atau nama', oninput: () => gambar() });
  let daftar = [];
  const muat = () => { pegawai = null; return muatPegawai().then(d => { daftar = d; gambar(); }, err => hasil.replaceChildren(h('p', { class: 'galat' }, err.message))); };
  const form = x => bukaDialog(x ? 'Ubah pegawai' : 'Tambah pegawai', formulir([
    x ? h('p', { class: 'redup' }, `NIP ${x[0]}`) : isian('NIP', input('nip', { pattern: '\\d{18}', title: '18 angka', inputmode: 'numeric', autocomplete: 'off' })),
    isian('Nama lengkap', input('nama', { value: x?.[1] || '', maxlength: 150, autocomplete: 'off' })),
    isian('Jabatan', input('jabatan', { value: x?.[2] || '', maxlength: 200, autocomplete: 'off', required: false })),
    isian('Pangkat/golongan', input('pangkat', { value: x?.[4] || '', maxlength: 100, autocomplete: 'off', required: false }), 'Dipakai di surat tugas dan surat lain'),
    isian('Status', pilih('aktif', [['ya', 'Aktif'], ['tidak', 'Tidak aktif']], x?.[3] || 'ya'))
  ], 'Simpan', async f => {
    await minta('pegawai.simpan', { ...f, nip: x?.[0] || f.nip, baru: !x }); dialog.close(); kabari('Pegawai disimpan'); await muat();
  }));
  const hapus = x => bukaDialog('Hapus pegawai', h('p', {}, h('b', {}, x[1]), h('br'), `NIP ${x[0]}`), h('p', { class: 'redup' }, 'Untuk data yang salah masuk. Pegawai yang punya catatan cuti tidak bisa dihapus, cukup diubah menjadi Tidak aktif.'),
    formulir([], 'Hapus pegawai', async () => { await minta('pegawai.hapus', { nip: x[0] }); dialog.close(); kabari('Pegawai dihapus'); await muat(); }, 'trash'));
  const gambar = () => {
    const w = kata.value.toLowerCase().split(/\s+/).filter(Boolean);
    const cocok = daftar.filter(x => w.every(k => (x[0] + ' ' + x[1]).toLowerCase().includes(k)));
    hasil.replaceChildren(cocok.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Nama dan NIP', 'Jabatan', ''].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, cocok.slice(0, 25).map(x => h('tr', {},
      h('td', {}, x[1], ' ', x[3] !== 'ya' && h('span', { class: 'tanda' }, 'Tidak aktif'), h('div', { class: 'redup kecil' }, x[0])), h('td', {}, x[2]), h('td', {}, h('div', { class: 'deret' }, tombol('Ubah', () => form(x)), !superAdmin() && tombol('Hapus', () => hapus(x), { gaya: 'bahaya' })))))))
      : h('p', { class: 'kosong' }, daftar.length ? 'Tidak ada pegawai yang cocok.' : 'Belum ada data pegawai.'));
    jumlah.textContent = `${daftar.filter(x => x[3] === 'ya').length.toLocaleString('id-ID')} pegawai aktif${cocok.length > 25 ? '. Tampil 25 teratas, cari untuk melihat yang lain.' : '.'}`;
  };
  const jumlah = h('p', { class: 'redup kecil' });
  main.append(bagian('Data pegawai', h('div', { class: 'deret' }, tombol('Perbarui dari Excel', () => formImpor(muat), { gaya: 'utama', i: 'file-xls' }), tombol('Tambah pegawai', () => form(), { i: 'plus' })),
    h('div', { class: 'saring' }, h('div', { class: 'cari' }, ikon('magnifying-glass'), kata)), jumlah, h('br'), hasil));
  muat();
}

function formImpor(selesai) {
  const masukan = h('input', { type: 'file', name: 'berkas', required: true, accept: '.xlsx' });
  bukaDialog('Perbarui data pegawai', h('p', { class: 'redup' }, 'Pilih berkas Daftar Urut Kepangkatan (.xlsx) dari SIMPEG. Pegawai dicocokkan lewat NIP, jadi catatan cuti tidak berubah.'),
    formulir(isian('Berkas Excel', masukan), 'Periksa berkas', async () => {
      const baris = await bacaDuk(masukan.files[0]);
      const r = await minta('pegawai.impor', { baris, periksa: true }, 180000);
      const rinci = (judul, isi) => isi.length > 0 && h('details', {}, h('summary', {}, judul), h('ul', {}, isi.slice(0, 100).map(t => h('li', {}, t))));
      bukaDialog('Periksa sebelum menyimpan', h('dl', {}, [['Di berkas', r.jumlah], ['Pegawai baru', r.baru], ['Ganti nama', r.nama.length], ['Tidak ada lagi', r.nonaktif.length]].map(([a, b]) => [h('dt', {}, a), h('dd', {}, b.toLocaleString('id-ID'))])),
        rinci('Lihat yang berganti nama', r.nama.map(x => `${x[1]} menjadi ${x[2]}`)), rinci('Lihat yang tidak ada lagi di berkas', r.nonaktif.map(x => `${x[1]} (${x[0]})`)),
        r.nonaktif.length > 0 && h('p', { class: 'redup kecil' }, 'Yang tidak ada lagi menjadi tidak aktif. Catatan cutinya tetap tersimpan.'),
        formulir([], 'Simpan data pegawai', async () => { await minta('pegawai.impor', { baris }, 180000); dialog.close(); kabari('Data pegawai diperbarui'); await selesai(); }));
    }));
}

/* ---------- Membaca .xlsx tanpa pustaka ---------- */

// .xlsx adalah arsip zip berisi XML. Hanya berkas yang diminta yang dibuka.
async function bukaZip(berkas) {
  const b = new Uint8Array(await berkas.arrayBuffer()), v = new DataView(b.buffer), isi = {};
  let p = b.length - 22;
  while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw new Error('Berkas ini bukan Excel .xlsx.');
  let letak = v.getUint32(p + 16, true);
  for (let n = v.getUint16(p + 10, true); n > 0; n--) {
    const panjang = v.getUint16(letak + 28, true), awal = v.getUint32(letak + 42, true);
    isi[new TextDecoder().decode(b.subarray(letak + 46, letak + 46 + panjang))] = { cara: v.getUint16(letak + 10, true), ukuran: v.getUint32(letak + 20, true), awal: awal + 30 + v.getUint16(awal + 26, true) + v.getUint16(awal + 28, true) };
    letak += 46 + panjang + v.getUint16(letak + 30, true) + v.getUint16(letak + 32, true);
  }
  return async nama => {
    const x = isi[nama];
    if (!x) return null;
    const potongan = new Blob([b.subarray(x.awal, x.awal + x.ukuran)]);
    const teks = await (x.cara ? new Response(potongan.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : potongan).text();
    return new DOMParser().parseFromString(teks, 'text/xml');
  };
}

// DUK SIMPEG: satu sel berisi nama, NIP, dan tempat lahir pada baris terpisah.
async function bacaDuk(berkas) {
  const buka = await bukaZip(berkas);
  const tag = (x, n) => [...x.getElementsByTagNameNS('*', n)];
  const teks = x => tag(x, 't').map(t => t.textContent).join('');
  const bersama = await buka('xl/sharedStrings.xml'), lembar = await buka('xl/worksheets/sheet1.xml');
  if (!lembar) throw new Error('Lembar pertama tidak ditemukan di berkas ini.');
  const kata = bersama ? tag(bersama, 'si').map(teks) : [];
  const hasil = [];
  let kolomJabatan = '', kolomPangkat = '';
  for (const r of tag(lembar, 'row')) {
    const sel = {};
    for (const c of tag(r, 'c')) {
      const nilai = tag(c, 'v')[0]?.textContent ?? '';
      sel[c.getAttribute('r').replace(/\d/g, '')] = c.getAttribute('t') === 's' ? kata[nilai] || '' : c.getAttribute('t') === 'inlineStr' ? teks(c) : nilai;
    }
    for (const [k, isi] of Object.entries(sel)) {
      if (isi.trim().toUpperCase() === 'NAMA JABATAN') kolomJabatan = k;
      if (!kolomPangkat && /^(PANGKAT|GOL)/.test(isi.trim().toUpperCase())) kolomPangkat = k;
      const m = /^\s*(.+?)\s*\n\s*(\d{18})\s*(\n|$)/.exec(isi.replace(/_x000[ad]_|\r/gi, '\n').replace(/\n+/g, '\n'));
      if (m) { hasil.push([m[2], m[1], (sel[kolomJabatan] || '').trim(), /[IVX]/.test(sel[kolomPangkat]) ? sel[kolomPangkat].replace(/\s+/g, ' ').trim() : '']); break; }
    }
  }
  if (!hasil.length) throw new Error('Nama dan NIP tidak ditemukan. Pakai berkas Daftar Urut Kepangkatan dari SIMPEG.');
  return hasil;
}
