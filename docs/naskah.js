'use strict';

/* Tulis surat: merangkai naskah dari template, formulir isian, cetak, dan pengaturannya. Memakai alat bantu dari app.js dan cuti.js.
   Bentuk surat seluruhnya ditentukan template (naskah-bawaan.js atau tab "Template" di Sheet), bukan kode di sini. */

const PANDUAN_TEMPLATE = [
  ['# Judul', 'Judul tebal di tengah. Pakai ## untuk tengah biasa, ### untuk judul besar.'],
  ['Hal :: {{hal}}', 'Label, titik dua, lalu isi yang rata.'],
  ['~ {{isi}}', 'Paragraf dengan baris pertama menjorok.'],
  ['>> {{tempat}}, {{tanggal}}', 'Teks di kanan, seperti tempat dan tanggal.'],
  ['[ttd]', 'Tanda tangan. Dua kolom: [ttd Penerima = penerima | Pengirim = ttd]'],
  ['[tembusan]', 'Daftar dari isian bernama tembusan.'],
  ['[tabel barang]', 'Tabel dari isian berjenis tabel.'],
  ['[kotak 10 45 45] ... [/kotak]', 'Tabel bergaris. Angkanya lebar kolom dalam persen, kolom dipisah |, baris baru dalam sel ditulis //'],
  ['---', 'Garis mendatar.'],
  ['[halaman]', 'Pindah halaman.'],
  ['**teks**', 'Teks tebal.'],
  ['{{nomor}} {{tanggal}} {{hari}} {{tahun}} {{kode}} {{tempat}} {{opd}} {{pemda}} {{ttd.nama}} {{ttd.jabatan}} {{ttd.pangkat}} {{ttd.nip}}', 'Terisi sendiri. Template tanpa {{nomor}} dicetak tanpa mengambil nomor.'],
  ['{{tentang:besar}} {{dasar:a}} {{untuk:kesatu}} {{acara:hari}}', 'Huruf besar semua, butir a b c, butir KESATU KEDUA, dan nama hari dari tanggal.']
];
const JENIS_ISIAN = { teks: 'Teks satu baris', paragraf: 'Teks panjang', daftar: 'Daftar butir', tanggal: 'Tanggal', pilihan: 'Pilihan', orang: 'Satu orang', 'orang-banyak': 'Beberapa orang', tabel: 'Tabel' };
// Kop Sekretariat Daerah, sama untuk semua OPD.
const KOP_SETDA = ['PEMERINTAH KABUPATEN SOLOK SELATAN', 'SEKRETARIAT DAERAH', 'Jl. Poros 2 Timbulun ] Telp. (0755) 583332 ] Fax. 583329 ] Kodepos : 27778'];
const RINCI_ORANG = [['nama', 'Nama'], ['pangkat', 'Pangkat/Gol.'], ['nip', 'NIP'], ['jabatan', 'Jabatan']];
const KE = ['KESATU', 'KEDUA', 'KETIGA', 'KEEMPAT', 'KELIMA', 'KEENAM', 'KETUJUH', 'KEDELAPAN', 'KESEMBILAN', 'KESEPULUH'];
const TITIK = '........................';

/* ---------- Merangkai naskah ---------- */

const barisIsi = t => String(t ?? '').split('\n').map(b => b.trim()).filter(Boolean);
const namaHari = t => new Date(t + 'T00:00:00Z').toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'UTC' });

// Membaca isi {{nama:gaya}}. Hasilnya { jenis, isi, wajib }, dengan isi kosong berupa '' atau [].
function pembacaIsian({ t, v, s, k, p }, { nomor, tanggal, kode }) {
  const daftar = Object.fromEntries(t.isian.map(x => [x.id, x]));
  const penandatangan = s || {};
  const sendiri = {
    nomor, kode, tanggal: tgl(tanggal, 'long'), hari: tanggal && namaHari(tanggal), tahun: tanggal?.slice(0, 4), tempat: p?.tempat, opd: p?.nama, pemda: k?.[0]?.replace(/^PEMERINTAH /, ''),
    'ttd.nama': penandatangan.nama, 'ttd.nip': penandatangan.nip, 'ttd.pangkat': penandatangan.pangkat, 'ttd.jabatan': barisIsi(penandatangan.jabatan).at(-1)
  };
  return kunci => {
    const [nama, gaya] = kunci.split(':'), [id, bagian] = nama.split('.');
    const x = daftar[id], nilai = v[id];
    if (!x) return { jenis: 'teks', gaya, isi: nama in sendiri ? sendiri[nama] || '' : /^\d{4}-\d\d-\d\d$/.test(nilai) ? tgl(nilai, 'long') : nilai || '', wajib: true };
    const wajib = x.wajib;
    if (x.jenis.startsWith('orang')) {
      const orang = (nilai || []).filter(o => o.nama);
      return bagian ? { jenis: 'teks', gaya, isi: orang[0]?.[bagian] || '', wajib } : { jenis: 'orang', gaya, isi: orang, wajib };
    }
    if (x.jenis === 'tanggal') return { jenis: 'teks', isi: !nilai ? '' : gaya === 'hari' ? namaHari(nilai) : tgl(nilai, 'long'), wajib };
    if (x.jenis === 'daftar') return { jenis: 'daftar', gaya, isi: barisIsi(nilai), wajib };
    if (x.jenis === 'tabel') return { jenis: 'tabel', gaya, isi: (nilai || []).filter(b => b.some(Boolean)), wajib, kolom: judulKolom(x) };
    return { jenis: x.jenis, gaya, isi: String(nilai || '').trim(), wajib };
  };
}
const judulKolom = x => String(x.opsi || '').split(',').map(k => k.trim()).filter(Boolean);
const kosong = x => !x.isi.length;
const jadiTeks = x => {
  const isi = x.jenis === 'orang' ? x.isi.map(o => o.nama).join(', ') : x.jenis === 'tabel' ? x.isi.map(b => b[0]).join(', ') : x.jenis === 'daftar' ? x.isi.join('; ') : x.isi;
  return x.gaya === 'besar' ? isi.toUpperCase() : isi;
};
// Untuk kolom di buku nomor.
const ringkasNaskah = (pola, baca, maks) => {
  const isi = pola.replace(/\{\{([\w.:-]+)\}\}/g, (_, n) => jadiTeks(baca(n))).replace(/\s+/g, ' ').trim();
  return isi.length > maks ? isi.slice(0, maks - 3).trimEnd() + '...' : isi;
};

const tebal = teks => teks.split(/\*\*(.+?)\*\*/).map((b, i) => i % 2 ? h('b', {}, b) : b);
const patah = teks => teks.split('\n').flatMap((b, i) => i ? [h('br'), ...tebal(b)] : tebal(b));
const huruf = i => String.fromCharCode(97 + i % 26);
const lebarLabel = teks => [...teks].reduce((n, c) => n + (/[A-Z]/.test(c) ? .72 : .53), .6);
const barisLabel = (label, isi, lebar) => {
  const el = h('div', { class: 'baris' }, h('span', {}, tebal(label)), h('span', {}, ':'), h('div', {}, isi));
  el.style.gridTemplateColumns = `${lebar.toFixed(1)}em .7em minmax(0, 1fr)`;
  return el;
};
const barisOrang = o => {
  const isi = RINCI_ORANG.filter(([k]) => o[k]);
  return h('div', {}, isi.map(([k, label]) => barisLabel(label, o[k], 6.6)));
};
const butir = (tanda, isi) => h('div', { class: 'butir' }, h('span', {}, tanda), h('div', {}, isi));

function gambarKop(jenis, { k, p }) {
  const g = D.naskah.gambar;
  if (jenis === 'tanpa') return null;
  if (jenis === 'kepala') return h('div', { class: 'kop-kepala' }, h('img', { src: g.lambang || 'gambar/garuda.png', alt: '' }), h('div', {}, p?.kepala));
  if (jenis === 'setda') return h('div', { class: 'kop setda' }, h('img', { src: 'logo.png', alt: '' }), h('div', {}, h('b', {}, KOP_SETDA[0]), h('b', {}, KOP_SETDA[1]), h('span', {}, KOP_SETDA[2])));
  return kopSurat(k);
}

function rangkaiNaskah(n, keterangan) {
  const { t, s, v } = n, baca = pembacaIsian(n, keterangan);
  const titik = () => h('span', { class: 'belum' }, TITIK);
  // Isian di tengah kalimat. Isian orang menjadi nama, baris baru tetap dipertahankan.
  const sebaris = teks => teks.split(/(\{\{[\w.:-]+\}\})/).flatMap(b => {
    const m = /^\{\{(.+)\}\}$/.exec(b);
    if (!m) return tebal(b);
    const x = baca(m[1]);
    return kosong(x) ? x.wajib ? titik() : '' : patah(jadiTeks(x));
  });
  // **{{nama}}**: tanda tebal mengapit isian, jadi dipasangkan lebih dulu.
  const kalimat = teks => teks.split(/\*\*(.+?)\*\*/).flatMap((b, i) => i % 2 ? h('b', {}, sebaris(b)) : sebaris(b));
  const satuIsian = teks => /^\{\{([\w.:-]+)\}\}$/.exec(teks.trim())?.[1];
  const isiNilai = teks => {
    const nama = satuIsian(teks), x = nama && baca(nama);
    if (!x || kosong(x)) return kalimat(teks);
    if (x.jenis === 'orang') return x.isi.length > 1 ? x.isi.map((o, i) => butir(`${i + 1}.`, barisOrang(o))) : barisOrang(x.isi[0]);
    if (x.jenis === 'daftar') return x.gaya === 'kotak' ? x.isi.map(b => h('div', {}, '\u2610 ', tebal(b))) : x.isi.length > 1 ? x.isi.map((b, i) => butir(`${x.gaya === 'a' ? huruf(i) : i + 1}.`, tebal(b))) : tebal(x.isi[0]);
    if (x.jenis === 'paragraf') return barisIsi(x.isi).map(b => h('p', {}, tebal(b)));
    return kalimat(teks);
  };

  // Tahap 1: baris template, dengan isian panjang dipecah menjadi barisnya sendiri. Teks pengguna ditandai agar {{ }} di dalamnya tidak dibaca lagi.
  const baris = [];
  let dalamKotak = false;
  for (const b of t.isi.split('\n')) {
    const teks = b.trimEnd();
    if (/^\[kotak/.test(teks)) dalamKotak = true;
    if (/^\[\/kotak/.test(teks)) dalamKotak = false;
    const nama = [...teks.matchAll(/\{\{([\w.:-]+)\}\}/g)].map(m => baca(m[1]));
    // Baris yang hanya berisi isian pilihan yang dikosongkan tidak ikut dicetak.
    if (!dalamKotak && nama.length && nama.every(x => kosong(x) && !x.wajib)) continue;
    const m = /^(~ )?\{\{([\w.:-]+)\}\}$/.exec(teks), x = m && baca(m[2]);
    if (dalamKotak || !x || kosong(x) || !['paragraf', 'daftar'].includes(x.jenis)) { baris.push({ teks }); continue; }
    if (x.jenis === 'paragraf') x.isi.split('\n').forEach(p => baris.push({ teks: (m[1] && p.trim() && !/^(\d+|[a-z])[.)]\s|::|^~/.test(p) ? '~ ' : '') + p.trim(), jadi: true }));
    else x.isi.forEach((p, i) => baris.push({ teks: x.gaya === 'kesatu' ? `${KE[i] || `KE-${i + 1}`} :: ${p}` : `${x.gaya === 'a' ? huruf(i) : i + 1}. ${p}`, jadi: true }));
  }

  const label = teks => /^(.{1,40}?)\s*::\s?(.*)$/.exec(teks);
  const lebar = Math.max(4, ...baris.map(b => label(b.teks)).filter(Boolean).map(m => lebarLabel(m[1])));
  const jenisKop = t.kop || s?.kop || 'opd';
  const halaman = [[gambarKop(jenisKop, n)]];
  const taruh = el => halaman.at(-1).push(el);
  const akhirIni = () => halaman.at(-1).at(-1);

  const tandaTangan = (judul, sumber) => {
    const tetap = sumber.endsWith('*'), id = sumber.replace('*', '');
    const x = id === 'ttd' ? null : t.isian.find(y => y.id === id);
    const o = id === 'ttd' ? s : (v[id] || [])[0];
    if (!o?.nama && !tetap && x && !x.wajib) return null;
    const jabatan = barisIsi(o?.jabatan);
    return h('div', {}, judul && h('div', {}, judul.split(' // ').flatMap((j, i) => i ? [h('br'), j] : j)),
      h('div', {}, jabatan.length ? jabatan.flatMap((j, i) => [i > 0 && h('br'), i === jabatan.length - 1 ? j.replace(/,?$/, ',') : j]) : titik()), h('div', { class: 'ruang' }),
      h('div', {}, o?.nama || titik()), o?.pangkat && h('div', {}, o.pangkat), o?.nip && h('div', {}, 'NIP ' + o.nip));
  };

  // Tahap 2: baris menjadi bentuk.
  let kotak = null;
  for (const { teks, jadi } of baris) {
    const isi = jadi ? tebal : kalimat;
    let m;
    if (kotak) {
      if (/^\[\/kotak/.test(teks)) { kotak = null; continue; }
      if (!teks.trim()) continue;
      m = /^\[baris (\w+)\]$/.exec(teks);
      const x = m && baca(m[1]);
      const sel = m ? (kosong(x) ? [['', '', '']] : x.isi).map((b, i) => ['', ...b.map((c, j) => j ? c : `${i + 1}. ${c}`)]) : [teks.split(/\s\|(?:\s|$)/)];
      for (const b of sel) {
        kotak.body.append(h('tr', {}, b.map((c, i) => h('td', { colspan: i === b.length - 1 && b.length < kotak.kolom ? kotak.kolom - i : null, class: b.length === 1 && /^\*\*.*\*\*$/.test(c.trim()) && 'tengah' },
          m ? c : c.split(/\s?\/\/\s?/).map(g => h('div', {}, isiNilai(g.trim()), !g.trim() && '\u00a0'))))));
      }
    } else if (!teks.trim()) {
      if (!akhirIni()?.classList?.contains('jeda')) taruh(h('div', { class: 'jeda' }));
    } else if ((m = /^\[kotak([\d\s]*)\]$/.exec(teks))) {
      const persen = m[1].trim().split(/\s+/).map(Number).filter(Boolean), body = h('tbody');
      const kolom = persen.map(w => { const c = h('col'); c.style.width = w + '%'; return c; });
      kotak = { body, kolom: Math.max(1, kolom.length) };
      taruh(h('table', { class: 'kotak-naskah' }, h('colgroup', {}, kolom), body));
    } else if ((m = /^\[tabel (\w+)\]$/.exec(teks))) {
      const x = baca(m[1]);
      if (x.jenis === 'tabel') taruh(h('table', {}, h('thead', {}, h('tr', {}, ['No.', ...x.kolom].map(k => h('th', {}, k)))),
        h('tbody', {}, (x.isi.length ? x.isi : [x.kolom.map(() => '')]).map((b, i) => h('tr', {}, h('td', { class: 'no' }, String(i + 1)), x.kolom.map((_, j) => h('td', {}, b[j] || '')))))));
    } else if (teks === '[halaman]') halaman.push([]);
    else if (teks === '---') taruh(h('hr'));
    else if (teks === '[tembusan]') {
      const x = baca('tembusan');
      if (!kosong(x)) taruh(h('div', { class: 'tembusan' }, 'Tembusan:', [].concat(x.isi).map((b, i, semua) => semua.length > 1 ? butir(`${i + 1}.`, b) : h('div', {}, b))));
    } else if ((m = /^\[ttd(-tengah)?\s*(.*)\]$/.exec(teks))) {
      const bagian = (m[2] || 'ttd').split('|').map(b => { const [j, k] = b.split(' = '); return k ? tandaTangan(j.trim(), k.trim()) : tandaTangan('', j.trim()); }).filter(Boolean);
      if (bagian.length) taruh(h('div', { class: 'ttd' + (bagian.length > 1 ? ' banyak' : m[1] ? ' tengah' : '') }, bagian));
    } else if ((m = /^(#{1,3}) (.*)$/.exec(teks))) taruh(h('p', { class: ['judul', 'sub', 'besar'][m[1].length - 1] }, isi(m[2])));
    else if ((m = /^>> (.*)$/.exec(teks))) {
      if (!akhirIni()?.classList?.contains('kanan')) taruh(h('div', { class: 'kanan' }));
      akhirIni().append(h('div', {}, isi(m[1])));
    } else if ((m = /^~ (.*)$/.exec(teks))) taruh(h('p', { class: 'jorok' }, isi(m[1])));
    else if ((m = label(teks))) taruh(barisLabel(m[1], jadi ? tebal(m[2]) : m[2] ? isiNilai(m[2]) : '', lebar));
    else if ((m = /^(\d+|[a-z])([.)])\s+(.*)$/.exec(teks))) taruh(butir(m[1] + m[2], isi(m[3])));
    else taruh(h('p', {}, isi(teks)));
  }
  if (jenisKop === 'kepala' && n.p?.alamat_kepala) halaman[0].push(h('div', { class: 'kaki-kepala' }, n.p.alamat_kepala));
  return halaman.map(isi => h('section', { class: 'naskah ' + (t.kertas === 'lanskap' ? 'rebah' : 'tegak') }, isi));
}

const butuhNomor = t => /\{\{nomor\}\}/.test(t.isi);
const butuhTtd = t => /\[ttd|\{\{ttd\./.test(t.isi);

async function cetakNaskah(n, keterangan) {
  await cetakIsi(rangkaiNaskah(n, keterangan), `${n.t.nama} ${keterangan.nomor || ''}`.trim().replaceAll('/', '-'));
}

/* ---------- Template dan pengaturan yang berlaku ---------- */

// Template bawaan ditimpa oleh ubahan OPD ini, lalu ditambah template buatan sendiri.
function daftarTemplate() {
  const ubahan = new Map(D.naskah.template.map(t => [t.id, t]));
  const hasil = TEMPLATE_BAWAAN.map(t => ubahan.has(t.id) ? { ...ubahan.get(t.id), bawaan: true, diubah: true } : { ...t, bawaan: true });
  return hasil.concat(D.naskah.template.filter(t => !TEMPLATE_BAWAAN.some(b => b.id === t.id)));
}
const bagianProfil = () => ({ tempat: D.profil.tempat, nama: D.profil.nama, kepala: D.profil.kepala, alamat_kepala: D.profil.alamat_kepala });
const salinanTemplate = ({ nama, kertas, kop, kode, pihak, perihal, tujuan, isian, isi }) => ({ nama, kertas, kop, kode, pihak, perihal, tujuan, isian, isi });

/* ---------- Isian ---------- */

// Nama dari data pegawai mengisi NIP, pangkat, dan jabatannya. Orang di luar data tetap bisa diketik.
function isianOrang(label, nilai, banyak, ubah, wajib) {
  const daftar = nilai?.length ? nilai : [{}];
  const wadah = h('div', { class: 'orang-isian' });
  const kirim = () => ubah(daftar.filter(o => Object.values(o).some(Boolean)));
  const gambar = () => wadah.replaceChildren(...daftar.map((o, i) => {
    const usul = h('div', { class: 'usul', hidden: true }), masukan = {};
    const isi = (k, teks) => isian(teks, masukan[k] = h('input', { value: o[k] || '', maxlength: 200, autocomplete: 'off', required: wajib && k === 'nama', placeholder: k === 'nama' ? 'Ketik nama atau NIP' : null, oninput: e => { o[k] = e.target.value.trim(); kirim(); if (k === 'nama') cari(e.target.value); } }));
    const cari = async teks => {
      const kata = teks.trim().toLowerCase();
      const semua = kata.length < 3 ? [] : await muatPegawai().catch(() => []);
      if (masukan.nama.value !== teks) return;
      const cocok = semua.filter(([nip, nama, , aktif]) => aktif === 'ya' && kata.split(/\s+/).every(w => nip.startsWith(w) || nama.toLowerCase().includes(w))).slice(0, 6);
      usul.hidden = !cocok.length;
      usul.replaceChildren(...cocok.map(([nip, nama, jabatan, , pangkat]) => h('button', { type: 'button', onclick: () => {
        Object.assign(o, { nama, nip, jabatan, pangkat: pangkat || '' });
        RINCI_ORANG.forEach(([k]) => { masukan[k].value = o[k]; });
        usul.hidden = true; kirim(); masukan.pangkat.focus();
      } }, h('b', {}, nama), h('span', {}, nip))));
    };
    return h('div', { class: 'satu-orang' }, h('div', { class: 'pegawai' }, isi('nama', banyak ? `Nama ${i + 1}` : 'Nama'), usul),
      h('div', { class: 'dua' }, isi('nip', 'NIP'), isi('pangkat', 'Pangkat/golongan')), isi('jabatan', 'Jabatan'),
      banyak && daftar.length > 1 && tombol('Hapus orang ini', () => { daftar.splice(i, 1); kirim(); gambar(); }, { i: 'trash' }));
  }), banyak ? tombol('Tambah orang', () => { daftar.push({}); gambar(); wadah.querySelectorAll('.satu-orang')[daftar.length - 1].querySelector('input').focus(); }, { i: 'user-plus' }) : '');
  gambar();
  return h('fieldset', { class: 'kelompok-isian' }, h('legend', {}, label), wadah);
}

function isianTabel(x, nilai, ubah) {
  const kolom = judulKolom(x), baris = nilai?.length ? nilai : [kolom.map(() => '')];
  const wadah = h('div', { class: 'tabel-isian' });
  const gambar = () => wadah.replaceChildren(...baris.map((b, i) => h('div', { class: 'baris-tabel' }, kolom.map((k, j) => h('input', { value: b[j] || '', placeholder: k, 'aria-label': `${k} baris ${i + 1}`, maxlength: 300, autocomplete: 'off', required: x.wajib && !i && !j, oninput: e => { b[j] = e.target.value; ubah(baris); } })),
    baris.length > 1 && tombolIkon('trash', 'Hapus baris', () => { baris.splice(i, 1); ubah(baris); gambar(); }))), tombol('Tambah baris', () => { baris.push(kolom.map(() => '')); gambar(); }, { i: 'plus' }));
  gambar();
  return h('fieldset', { class: 'kelompok-isian' }, h('legend', {}, x.label), wadah);
}

function isianNaskah(x, v, ubah) {
  const label = x.label + (x.wajib ? '' : ' (boleh kosong)');
  const simpan = e => ubah(x.id, e.target.value);
  const sifat = { required: !!x.wajib, autocomplete: 'off', oninput: simpan };
  if (x.jenis.startsWith('orang')) return isianOrang(label, v[x.id], x.jenis === 'orang-banyak', o => ubah(x.id, o), x.wajib);
  if (x.jenis === 'tabel') return isianTabel({ ...x, label }, v[x.id], b => ubah(x.id, b));
  if (x.jenis === 'tanggal') return isian(label, h('input', { type: 'date', value: v[x.id] || '', ...sifat }));
  if (x.jenis === 'pilihan') {
    const daftar = judulKolom(x);
    const el = h('select', { required: !!x.wajib, onchange: simpan }, h('option', { value: '' }, 'Pilih'), daftar.map(o => h('option', { value: o }, o)));
    el.value = v[x.id] || '';
    return isian(label, el);
  }
  if (x.jenis === 'teks') return isian(label, h('input', { value: v[x.id] || '', maxlength: 500, ...sifat }));
  return isian(label, h('textarea', { rows: x.jenis === 'daftar' ? 3 : 5, ...sifat }, v[x.id] || ''), x.jenis === 'daftar' ? 'Satu baris satu butir. Nomornya otomatis.' : null);
}

/* ---------- Halaman tulis surat ---------- */

const IKON_NASKAH = { Penugasan: 'suitcase-rolling', Korespondensi: 'envelope-simple', Khusus: 'file-text' };
const kunciDraf = t => `sinudin-draf-${opd}-${D.pengguna.username}-${t.id}`;
const buangDraf = () => Object.keys(localStorage).filter(k => k.startsWith('sinudin-draf-')).forEach(k => localStorage.removeItem(k));

// Surat yang dibuka dari daftar (diubah atau ditulis menyusul), atau isian awal dari halaman lain.
let titipan = null;
function bukaTulis(isi) { titipan = isi; dialog.close(); if (location.hash === '#tulis') tampil(); else location.hash = 'tulis'; }

function pratinjau(rangkai) {
  const kertas = h('div', { class: 'kertas' }), el = h('aside', { class: 'pratinjau', 'aria-label': 'Pratinjau surat' }, kertas);
  let tunggu;
  const gambar = () => {
    const isi = rangkai();
    kertas.replaceChildren(...isi);
    const lebar = isi[0].classList.contains('rebah') ? 1123 : 794;
    kertas.style.zoom = Math.max(.3, Math.min(1, el.clientWidth / lebar));
  };
  new ResizeObserver(() => { if (el.isConnected && kertas.childElementCount) gambar(); }).observe(el);
  return { el, segarkan: () => { cancelAnimationFrame(tunggu); tunggu = requestAnimationFrame(gambar); } };
}

function halamanTulis(wadah) {
  const bawa = titipan;
  titipan = null;
  const pilihJenis = () => {
    const daftar = daftarTemplate().filter(t => t.aktif === 'ya');
    const kelompok = [...new Set(daftar.map(t => t.kelompok || 'Lainnya'))];
    wadah.replaceChildren(h('p', { class: 'redup' }, bawa?.surat ? `Pilih jenis naskah untuk nomor ${bawa.surat.nomor}.` : 'Pilih jenis naskah. Nomornya terbit setelah surat selesai ditulis.'), ...kelompok.map(k => h('section', { class: 'jenis-naskah' }, h('h2', {}, k),
      h('div', { class: 'kode' }, daftar.filter(t => (t.kelompok || 'Lainnya') === k).map(t => h('button', { type: 'button', onclick: () => ganti(() => tulis(t)) }, h('span', { class: 'keping' }, ikon(IKON_NASKAH[k] || 'file-text')), h('span', {}, t.nama)))))));
    scrollTo(0, 0);
  };

  const tulis = (t, lama) => {
    const surat = bawa?.surat, kunci = surat?.kunci || crypto.randomUUID();
    const draf = !surat && !bawa?.isian && JSON.parse(localStorage.getItem(kunciDraf(t)) || 'null');
    const awal = teks => teks.replace('{{tempat}}', D.profil.tempat).replace('{{opd}}', D.profil.nama);
    const v = lama?.v || draf?.v || { ...Object.fromEntries(t.isian.filter(x => x.awal).map(x => [x.id, awal(x.awal)])), ...bawa?.isian };
    const nomori = butuhNomor(t);
    let penandatangan = lama?.s || draf?.s || null, formUtama;
    const kodeAktif = D.kode.filter(k => k.aktif === 'ya');
    let kode = surat ? D.kode.find(k => k.kode === surat.kode) : kodeAktif.find(k => k.kode === (draf?.kode || t.kode));

    const isiForm = () => Object.fromEntries(new FormData(formUtama));
    const naskah = () => {
      const f = nomori ? isiForm() : {};
      const nilai = { ...f, ...v };
      ['tanggal', 'kode', 'kelompok'].forEach(k => { if (!t.isian.some(x => x.id === k)) delete nilai[k]; });
      return { t: salinanTemplate(t), v: nilai, s: penandatangan, k: lama?.k || D.kop, p: lama?.p || bagianProfil() };
    };
    const keterangan = () => ({ nomor: surat?.nomor || (nomori ? '(terbit otomatis)' : ''), kode: kode?.kode || '', tanggal: formUtama.querySelector('[name=tanggal]')?.value });
    const tampak = pratinjau(() => rangkaiNaskah(naskah(), keterangan()));
    const berubah = () => {
      tampak.segarkan();
      if (!surat) try { localStorage.setItem(kunciDraf(t), JSON.stringify({ v: naskah().v, s: penandatangan, kode: kode?.kode })); } catch { /* penyimpanan penuh: surat tetap bisa diselesaikan */ }
    };

    // Isian buku nomor yang tidak terjawab oleh template tetap ditanyakan, mengikuti bentuk isian kodenya.
    const dariTemplate = k => t.isian.some(x => x.id === k) || !!t[k];
    const buku = h('div', { class: 'isian-buku' });
    const gambarBuku = () => {
      if (!nomori || !kode) return buku.replaceChildren(isian('Tanggal surat', input('tanggal', { type: 'date', value: surat?.tanggal || D.hariIni })));
      buku.replaceChildren(...isianSurat(kode, surat || v));
      buku.querySelectorAll('[name]').forEach(el => { if (el.name !== 'tanggal' && dariTemplate(el.name)) el.closest('.isian')?.remove(); });
      buku.querySelectorAll('.dua').forEach(el => { if (!el.childElementCount) el.remove(); });
    };
    gambarBuku();
    const pilihanKode = nomori && (surat ? h('p', { class: 'redup' }, `Nomor ${surat.nomor}`)
      : isian('Kode klasifikasi', pilih('kode', [['', 'Pilih kode surat'], ...kodeAktif.map(k => [k.kode, `${k.kode} ${k.nama}`])], kode?.kode || '', { required: true, onchange: e => { kode = kodeAktif.find(k => k.kode === e.target.value); gambarBuku(); berubah(); } })));

    const pejabat = D.naskah.penandatangan.filter(p => p.aktif === 'ya');
    const sendiri = h('div', { class: 'formulir' });
    const ttd = butuhTtd(t) && (() => {
      const namaP = p => `${barisIsi(p.jabatan).join(' ')}: ${p.nama}`;
      const cocok = pejabat.find(p => p.id === penandatangan?.id && p.nama === penandatangan.nama);
      const el = pilih('_ttd', [['', 'Pilih penandatangan'], ...(penandatangan && !cocok ? [['tetap', namaP(penandatangan)]] : []), ...pejabat.map(p => [p.id, namaP(p)]), ['lain', 'Lainnya, isi sendiri']], penandatangan ? cocok?.id || 'tetap' : '', { required: true, onchange: () => atur() });
      const semula = penandatangan;
      const atur = () => {
        sendiri.replaceChildren();
        if (el.value === 'lain') {
          penandatangan = { kop: 'opd' };
          const teks = (k, label, wajib = true) => isian(label, h(k === 'jabatan' ? 'textarea' : 'input', { rows: 2, required: wajib, maxlength: 200, autocomplete: 'off', oninput: e => { penandatangan[k] = e.target.value.trim(); berubah(); } }), k === 'jabatan' ? 'Contoh dua baris: a.n. Kepala Dinas Pendidikan, lalu Sekretaris' : null);
          sendiri.append(teks('jabatan', 'Jabatan penandatangan'), teks('nama', 'Nama penandatangan'), h('div', { class: 'dua' }, teks('pangkat', 'Pangkat/golongan', false), teks('nip', 'NIP', false)));
        } else {
          const { aktif, ...p } = el.value === 'tetap' ? semula : pejabat.find(p => p.id === el.value) || {};
          penandatangan = p.nama ? p : null;
        }
        berubah();
      };
      return isian('Penandatangan', el, !pejabat.length && 'Admin dapat menyimpan daftar penandatangan di Pengaturan, Kop dan Penandatangan.');
    })();

    formUtama = formulir([pilihanKode, buku, t.isian.map(x => isianNaskah(x, v, (id, nilai) => { v[id] = nilai; berubah(); })), ttd, sendiri],
      surat ? 'Simpan surat' : nomori ? 'Simpan dan terbitkan nomor' : 'Cetak', async f => {
        const n = naskah(), k = keterangan();
        if (!nomori) return cetakNaskah(n, k);
        const baca = pembacaIsian(n, k), data = { ...f, naskah: n };
        delete data._ttd;
        // Kolom buku nomor diisi dari isi surat, jadi tidak diketik dua kali.
        const maks = { pihak: kode.jenis === 'perjadin' ? 1000 : 300, perihal: 1000, tujuan: 300 };
        for (const x of ['mulai', 'selesai']) if (t.isian.some(y => y.id === x)) data[x] = v[x];
        for (const x of ['pihak', 'perihal', 'tujuan']) if (dariTemplate(x)) data[x] = ringkasNaskah(t[x] || `{{${x}}}`, baca, maks[x]);
        if (surat) {
          await minta('surat.ubah', { ...data, tahun: surat.tahun, kunci });
          return selesai(surat.nomor, n, k, null);
        }
        const r = await minta('surat.buat', { ...data, kode: kode.kode, kunci });
        localStorage.removeItem(kunciDraf(t));
        selesai(r.nomor, n, k, r.cuti);
      }, surat ? 'floppy-disk' : nomori ? 'seal-check' : 'printer');
    formUtama.addEventListener('input', berubah);
    formUtama.addEventListener('change', berubah);

    wadah.replaceChildren(h('div', { class: 'terpilih' }, h('div', { class: 'judul-kode' }, h('span', { class: 'keping' }, ikon(IKON_NASKAH[t.kelompok] || 'file-text')), h('b', { class: 'nama-naskah' }, t.nama)),
      !lama && tombol('Ganti jenis', () => ganti(pilihJenis))),
    draf ? h('div', { class: 'draf-pulih' }, h('p', { class: 'redup kecil' }, 'Isian yang belum selesai dipulihkan.'), tombol('Kosongkan', () => { localStorage.removeItem(kunciDraf(t)); tulis(t); }, { i: 'eraser' })) : '',
    h('div', { class: 'tulis' }, formUtama, tampak.el));
    tampak.segarkan();
    scrollTo(0, 0);
  };

  const selesai = (nomor, n, k, cuti) => {
    const jadi = { ...k, nomor }, songket = h('canvas', { 'aria-hidden': 'true' });
    const tampak = pratinjau(() => rangkaiNaskah(n, jadi));
    wadah.replaceChildren(h('div', { class: 'tulis' }, h('div', { class: 'hasil', tabindex: '-1' }, songket,
      h('p', {}, bawa?.surat ? 'Surat disimpan' : 'Surat dan nomornya sudah tersimpan'), rodaNomor(nomor),
      cuti && h('p', { class: 'sisa-hasil' }, `Cuti ${cuti.lama} hari kerja. Sisa cuti ${cuti.tahun}: `, h('b', {}, `${cuti.sisa} hari`)),
      h('div', { class: 'deret' }, tombol('Cetak atau simpan PDF', () => cetakNaskah(n, jadi), { gaya: 'utama', i: 'printer' }), tombol('Salin nomor', () => salin(nomor), { i: 'copy' }),
        !superAdmin() && tombol('Tulis surat lain', () => bukaTulis(null))), h('p', { class: 'kecil' }, 'Setelah ditandatangani, unggah scannya dari menu Surat keluar.')), tampak.el));
    tenun(songket, { sel: 5 });
    tampak.segarkan();
    wadah.querySelector('.hasil').focus();
    scrollTo(0, 0);
  };

  if (bawa?.naskah) return tulis({ ...bawa.naskah.t, id: 'ubah' }, bawa.naskah);
  const diminta = bawa?.jenis && daftarTemplate().find(t => t.id === bawa.jenis);
  if (diminta) tulis(diminta); else pilihJenis();
}

/* ---------- Dari rincian surat ---------- */

// Kode kode tidak disimpan di naskah, jadi diambil dari suratnya.
const keteranganSurat = b => ({ nomor: b.nomor, kode: b.kode, tanggal: b.tanggal });

const lihatNaskah = b => async e => {
  const t = e.currentTarget;
  t.disabled = true;
  try {
    const n = await minta('naskah.isi', { tahun: b.tahun, kunci: b.kunci });
    const tampak = pratinjau(() => rangkaiNaskah(n, keteranganSurat(b)));
    bukaDialog(b.nomor, h('div', { class: 'deret' }, tombol('Cetak atau simpan PDF', () => { dialog.close(); cetakNaskah(n, keteranganSurat(b)); }, { gaya: 'utama', i: 'printer' })), tampak.el);
    dialog.classList.add('lebar');
    tampak.segarkan();
  } catch (err) { kabari(err.message); }
  t.disabled = false;
};
const ubahNaskah = b => async e => {
  const t = e.currentTarget;
  t.disabled = true;
  try { bukaTulis({ surat: b, naskah: await minta('naskah.isi', { tahun: b.tahun, kunci: b.kunci }) }); } catch (err) { kabari(err.message); t.disabled = false; }
};

/* ---------- Pengaturan: template surat ---------- */

const idBaru = () => 'x' + crypto.randomUUID().slice(0, 12);

function aturTemplate(main, { bagian, tabel, simpan, langsung }) {
  const daftar = daftarTemplate();
  const wadah = h('div');
  main.append(wadah);
  const data = (t, aktif) => ({ id: t.id, nama: t.nama, aktif, template: { ...salinanTemplate(t), kelompok: t.kelompok } });
  const pakai = async (el, t) => {
    el.disabled = true;
    try { await simpan('template.simpan', data(t, el.checked ? 'ya' : 'tidak'), el.checked ? 'Template dipakai' : 'Template tidak dipakai'); }
    catch (err) { el.checked = !el.checked; el.disabled = false; kabari(err.message); }
  };
  const gambar = () => wadah.replaceChildren(bagian('Template surat', tombol('Buat template', () => sunting({ id: idBaru(), nama: '', kelompok: 'Khusus', kertas: 'potret', kop: '', kode: '', pihak: '', perihal: '', tujuan: '', aktif: 'ya', isian: [], isi: '# JUDUL SURAT\n## NOMOR {{nomor}}\n\n~ {{isi}}\n\n>> {{tempat}}, {{tanggal}}\n[ttd]' }), { gaya: 'utama', i: 'plus' }),
    h('p', { class: 'redup kecil' }, 'Bawaan mengikuti Lampiran Permendagri 1/2023. Perubahan di sini hanya berlaku untuk surat berikutnya; surat yang sudah terbit tetap.'), h('br'),
    tabel(['Template', 'Kelompok', 'Pakai', ''], daftar.map(t => h('tr', {}, h('td', {}, t.nama, !t.bawaan && h('div', { class: 'redup kecil' }, 'Buatan sendiri')), h('td', {}, t.kelompok),
      h('td', {}, h('label', { class: 'centang' }, h('input', { type: 'checkbox', checked: t.aktif === 'ya', 'aria-label': 'Pakai ' + t.nama, onchange: e => pakai(e.target, t) }), h('span', { class: 'hp' }, 'Pakai'))),
      h('td', {}, tombol('Ubah', () => sunting(t)))))))
  );

  const sunting = asal => {
    const t = structuredClone(asal);
    t.isian = t.isian.map(x => ({ ...x }));
    const contoh = x => x.jenis.startsWith('orang') ? [{ nama: 'Nama Pegawai, S.Pd', pangkat: 'Penata/III.c', nip: '198501012010012001', jabatan: 'Jabatan' }] : x.jenis === 'tabel' ? [judulKolom(x).map(() => 'Contoh')] : x.jenis === 'tanggal' ? D.hariIni : x.jenis === 'pilihan' ? judulKolom(x)[0] : x.jenis === 'daftar' ? `Contoh ${x.label.toLowerCase()} pertama\nContoh kedua` : `Contoh ${x.label.toLowerCase()}`;
    const tampak = pratinjau(() => rangkaiNaskah({ t, v: Object.fromEntries(t.isian.map(x => [x.id, contoh(x)])), k: D.kop, p: bagianProfil(), s: D.naskah.penandatangan[0] || { jabatan: 'Kepala Dinas', nama: 'Nama Pejabat', pangkat: 'Pembina Utama Muda', nip: '197001011995011001', kop: 'opd' } }, { nomor: '420/01/' + D.profil.singkatan + '/' + tahunIni(), kode: '420', tanggal: D.hariIni }));
    const teks = (k, label, lain, bantuan) => isian(label, h('input', { value: t[k], maxlength: 300, autocomplete: 'off', oninput: e => { t[k] = e.target.value; tampak.segarkan(); }, ...lain }), bantuan);
    const pilihan = (k, label, isi, bantuan) => isian(label, pilih('', isi, t[k], { onchange: e => { t[k] = e.target.value; tampak.segarkan(); } }), bantuan);
    const isi = h('textarea', { rows: 18, class: 'sandi-naskah', spellcheck: 'false', required: true, oninput: e => { t.isi = e.target.value; tampak.segarkan(); } }, t.isi);
    const sisip = teks => { isi.setRangeText(teks, isi.selectionStart, isi.selectionEnd, 'end'); t.isi = isi.value; isi.focus(); tampak.segarkan(); };
    const keping = h('div', { class: 'deret' }), kolom = h('div', { class: 'daftar-isian' });
    // Nama isian mengikuti labelnya saat pertama dibuat, lalu tetap, agar {{nama}} di isi template tidak putus.
    const idDari = label => {
      const dasar = label.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^[_\d]+|_+$/g, '').slice(0, 30) || 'isian';
      let id = dasar;
      for (let i = 2; t.isian.some(x => x.id === id) || ['nomor', 'tanggal', 'hari', 'tahun', 'kode', 'tempat', 'opd', 'pemda', 'ttd', 'kelompok'].includes(id); i++) id = `${dasar}_${i}`;
      return id;
    };
    const gambarKeping = () => keping.replaceChildren(...t.isian.filter(x => x.id).map(x => tombol(`{{${x.id}}}`, () => sisip(x.jenis === 'tabel' ? `[tabel ${x.id}]` : `{{${x.id}}}`), { gaya: 'mungil' })));
    const pindah = (i, ke) => { t.isian.splice(ke, 0, ...t.isian.splice(i, 1)); gambarKolom(); };
    const gambarKolom = () => {
      kolom.replaceChildren(...t.isian.map((x, i) => h('div', { class: 'satu-isian' },
        h('div', { class: 'dua' }, isian('Label', h('input', { value: x.label, maxlength: 100, required: true, autocomplete: 'off', oninput: e => { x.label = e.target.value; }, onchange: () => { if (!x.id && x.label.trim()) { x.id = idDari(x.label); gambarKeping(); gambarKolom(); } } }), x.id ? `Dipanggil {{${x.id}}}` : 'Contoh: Nama kegiatan'),
          isian('Jenis isian', pilih('', Object.entries(JENIS_ISIAN), x.jenis, { onchange: e => { x.jenis = e.target.value; gambarKolom(); tampak.segarkan(); } }))),
        ['pilihan', 'tabel'].includes(x.jenis) && isian(x.jenis === 'tabel' ? 'Judul kolom' : 'Pilihannya', h('input', { value: x.opsi || '', maxlength: 300, required: true, oninput: e => { x.opsi = e.target.value; tampak.segarkan(); } }), 'Pisahkan dengan koma'),
        !x.jenis.startsWith('orang') && x.jenis !== 'tabel' && x.jenis !== 'tanggal' && isian('Isi awal (boleh kosong)', h('input', { value: x.awal || '', maxlength: 500, oninput: e => { x.awal = e.target.value; } })),
        h('div', { class: 'deret' }, h('label', { class: 'centang' }, h('input', { type: 'checkbox', checked: x.wajib, onchange: e => { x.wajib = e.target.checked; tampak.segarkan(); } }), h('span', {}, 'Wajib diisi')),
          i > 0 && tombolIkon('arrow-up', 'Naikkan', () => pindah(i, i - 1)), i < t.isian.length - 1 && tombolIkon('arrow-down', 'Turunkan', () => pindah(i, i + 1)),
          tombolIkon('trash', 'Hapus isian', () => { t.isian.splice(i, 1); gambarKolom(); gambarKeping(); tampak.segarkan(); })))),
      tombol('Tambah isian', () => { t.isian.push({ id: '', label: '', jenis: 'teks', wajib: true, awal: '', opsi: '' }); gambarKolom(); kolom.querySelectorAll('.satu-isian')[t.isian.length - 1].querySelector('input').focus(); }, { i: 'plus' }));
      gambarKeping();
    };
    gambarKolom();

    const form = formulir([
      h('div', { class: 'dua' }, teks('nama', 'Nama template', { required: true, maxlength: 100 }), teks('kelompok', 'Kelompok', { required: true, maxlength: 40, list: 'kelompok-naskah' })),
      h('datalist', { id: 'kelompok-naskah' }, [...new Set(daftar.map(x => x.kelompok))].map(k => h('option', { value: k }))),
      h('div', { class: 'dua' }, pilihan('kertas', 'Kertas A4', [['potret', 'Tegak'], ['lanskap', 'Mendatar']]),
        pilihan('kop', 'Kop surat', [['', 'Mengikuti penandatangan'], ['opd', 'Kop perangkat daerah'], ['setda', 'Kop Sekretariat Daerah'], ['kepala', 'Kop kepala daerah'], ['tanpa', 'Tanpa kop']])),
      pilihan('kode', 'Kode klasifikasi bawaan', [['', 'Dipilih saat menulis'], ...D.kode.filter(k => k.aktif === 'ya').map(k => [k.kode, `${k.kode} ${k.nama}`])]),
      h('h3', {}, 'Isian formulir'), kolom,
      h('h3', {}, 'Isi surat'), h('p', { class: 'redup kecil' }, 'Klik nama isian untuk menyisipkannya di tempat kursor.'), keping, isi,
      h('details', {}, h('summary', {}, 'Cara menulis isi template'), h('dl', { class: 'panduan' }, PANDUAN_TEMPLATE.map(([a, b]) => [h('dt', {}, h('code', {}, a)), h('dd', {}, b)]))),
      h('h3', {}, 'Yang dicatat di buku nomor'), h('p', { class: 'redup kecil' }, 'Diambil dari isian, misalnya {{hal}}. Yang dikosongkan ditanyakan lagi di formulir bila kode suratnya memerlukan.'),
      teks('pihak', 'Penerima atau nama'), teks('perihal', 'Perihal'), teks('tujuan', 'Tempat tujuan (perjalanan dinas)')
    ], 'Simpan template', async () => {
      t.isian.forEach(x => { x.id ||= idDari(x.label); });
      const kenal = new Set([...t.isian.map(x => x.id), 'nomor', 'tanggal', 'hari', 'tahun', 'kode', 'tempat', 'opd', 'pemda', 'ttd', 'nip', 'mulai', 'selesai', 'pihak', 'perihal', 'tujuan', 'jenis_cuti']);
      const asing = [...[t.isi, t.pihak, t.perihal, t.tujuan].join(' ').matchAll(/\{\{([\w-]+)|\[(?:tabel|baris) (\w+)/g)].map(m => m[1] || m[2]).find(n => !kenal.has(n));
      if (asing) throw new Error(`{{${asing}}} belum ada di isian formulir. Tambahkan isiannya, atau hapus dari isi surat.`);
      await simpan('template.simpan', data(t, t.aktif), 'Template disimpan');
    }, 'floppy-disk');
    const pulih = asal.bawaan && asal.diubah ? tombol('Kembalikan ke bawaan', () => langsung('template.hapus', { id: t.id }, 'Template dikembalikan ke bawaan'), { i: 'arrow-counter-clockwise' })
      : !asal.bawaan && D.naskah.template.some(x => x.id === t.id) ? tombol('Hapus template', () => langsung('template.hapus', { id: t.id }, 'Template dihapus'), { gaya: 'bahaya', i: 'trash' }) : '';
    wadah.replaceChildren(h('div', { class: 'kepala' }, h('h2', {}, asal.nama ? 'Ubah ' + asal.nama : 'Template baru'), h('div', { class: 'deret' },
      asal.nama && tombol('Salin jadi template baru', () => sunting({ ...t, id: idBaru(), nama: t.nama + ' (salinan)', bawaan: false, diubah: false }), { i: 'copy' }), pulih, tombol('Kembali', gambar, { i: 'arrow-left' }))),
    h('div', { class: 'tulis' }, form, tampak.el));
    tampak.segarkan();
    scrollTo(0, 0);
  };
  gambar();
}

/* ---------- Pengaturan: kop dan penandatangan ---------- */

// Gambar diperkecil sampai muat di satu sel Sheet.
async function kecilkanGambar(berkas) {
  const g = await createImageBitmap(berkas).catch(() => { throw new Error('Berkas ini bukan gambar.'); });
  for (let sisi = 320; sisi >= 80; sisi *= .8) {
    const skala = Math.min(1, sisi / Math.max(g.width, g.height)), k = h('canvas', { width: Math.round(g.width * skala), height: Math.round(g.height * skala) });
    k.getContext('2d').drawImage(g, 0, 0, k.width, k.height);
    const isi = k.toDataURL('image/png');
    if (isi.length <= 44000) return isi;
    const padat = k.toDataURL('image/webp', .9);
    if (padat.startsWith('data:image/webp') && padat.length <= 44000) return padat;
  }
  throw new Error('Gambar terlalu besar.');
}

function aturKop(main, { bagian, tabel, simpan, langsung, formKop }) {
  const formPejabat = p => bukaDialog(p ? 'Ubah penandatangan' : 'Tambah penandatangan', formulir([
    isian('Jabatan', h('textarea', { name: 'jabatan', required: true, rows: 2, maxlength: 400 }, p?.jabatan || ''), 'Untuk pelimpahan, tulis dua baris: a.n. Kepala Dinas Pendidikan, lalu Sekretaris. Bisa juga Plt. atau Plh.'),
    isian('Nama dan gelar', input('nama', { value: p?.nama || '', maxlength: 150, autocomplete: 'off' })),
    h('div', { class: 'dua' }, isian('Pangkat/golongan', input('pangkat', { value: p?.pangkat || '', maxlength: 100, required: false, autocomplete: 'off' })), isian('NIP', input('nip', { value: p?.nip || '', maxlength: 30, required: false, autocomplete: 'off' }))),
    isian('Kop surat', pilih('kop', [['opd', 'Kop perangkat daerah'], ['kepala', 'Kop kepala daerah (lambang negara)']], p?.kop || 'opd'), 'Kop kepala daerah hanya untuk surat yang ditandatangani kepala daerah atau atas namanya.'),
    isian('Status', pilih('aktif', [['ya', 'Dipakai'], ['tidak', 'Tidak dipakai lagi']], p?.aktif || 'ya'))
  ], 'Simpan', f => simpan('penandatangan.simpan', { ...f, id: p?.id || idBaru() }, 'Penandatangan disimpan')));

  const GAMBAR = [['logo', 'Logo kiri', 'Bawaan: logo Kabupaten Solok Selatan'], ['logo2', 'Logo kanan', 'Boleh kosong. Biasanya untuk sekolah atau UPT'], ...(superAdmin() ? [['lambang', 'Lambang negara', 'Bawaan: Garuda Pancasila, untuk kop kepala daerah']] : [])];
  const formGambar = ([nama, judul]) => {
    const masukan = h('input', { type: 'file', required: true, accept: 'image/png,image/jpeg,image/webp' });
    bukaDialog(judul, formulir(isian('Berkas gambar', masukan, 'PNG berlatar transparan paling baik'), 'Simpan', async () => simpan('gambar.simpan', { nama, isi: await kecilkanGambar(masukan.files[0]) }, 'Gambar disimpan')));
  };
  main.append(
    bagian('Penandatangan', tombol('Tambah penandatangan', () => formPejabat(), { gaya: 'utama', i: 'plus' }),
      D.naskah.penandatangan.length ? tabel(['Nama', 'Jabatan', 'Status', ''], D.naskah.penandatangan.map(p => h('tr', {}, h('td', {}, p.nama, h('div', { class: 'redup kecil' }, [p.pangkat, p.nip && 'NIP ' + p.nip].filter(Boolean).join(', '))), h('td', {}, barisIsi(p.jabatan).join(' ')),
        h('td', {}, h('span', { class: 'tanda ' + (p.aktif === 'ya' ? 'ok' : '') }, p.aktif === 'ya' ? 'Dipakai' : 'Tidak dipakai')),
        h('td', {}, h('div', { class: 'deret' }, tombol('Ubah', () => formPejabat(p)), tombol('Hapus', () => langsung('penandatangan.hapus', { id: p.id }, 'Penandatangan dihapus'), { gaya: 'bahaya' }))))))
        : h('div', { class: 'lembar' }, h('p', { class: 'kosong' }, 'Belum ada penandatangan.'))),
    bagian('Kop perangkat daerah', tombol('Ubah kop', formKop, { i: 'pencil-simple' }), h('p', { class: 'redup kecil' }, 'Dipakai di surat dan buku rekap.'), h('br'), h('div', { class: 'lembar kop-contoh' }, kopSurat())),
    bagian(superAdmin() ? 'Logo dan lambang' : 'Logo', null, tabel(['Gambar', '', ''], GAMBAR.map(g => h('tr', {}, h('td', {}, g[1], h('div', { class: 'redup kecil' }, g[2])),
      h('td', {}, D.naskah.gambar[g[0]] ? h('img', { class: 'contoh-gambar', src: D.naskah.gambar[g[0]], alt: g[1] }) : h('span', { class: 'redup kecil' }, g[0] === 'logo2' ? 'Belum ada' : 'Bawaan')),
      h('td', {}, h('div', { class: 'deret' }, tombol('Ganti', () => formGambar(g)), D.naskah.gambar[g[0]] && tombol('Hapus', () => langsung('gambar.simpan', { nama: g[0], isi: '' }, 'Gambar dihapus'), { gaya: 'bahaya' }))))))));
}
