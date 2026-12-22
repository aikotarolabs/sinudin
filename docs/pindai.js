'use strict';

/* Berkas surat: foto dari HP dipotong sesuai tepi kertas dan digabung menjadi PDF, lalu diunggah atau diambil kembali. */

const MAKS_BERKAS = 1048576, MAKS_BERKAS_SK = 100 * 1048576, POTONGAN = 2 * 1048576;
let pemindai; // pustaka Scanic (WASM) baru dimuat saat ada foto

const muatPemindai = () => pemindai ||= import('./vendor/scanic.js').then(async S => {
  const mesin = new S.Scanner();
  await mesin.initialize();
  return { mesin, S };
}).catch(() => null); // tanpa pemindai, foto tetap dipakai utuh

const kanvas = (l, t) => { const k = h('canvas', { width: Math.round(l), height: Math.round(t) }); k.getContext('2d').fillStyle = '#fff'; k.getContext('2d').fillRect(0, 0, k.width, k.height); return k; };

async function bacaFoto(berkas) {
  let g;
  try { g = await createImageBitmap(berkas, { imageOrientation: 'from-image' }); }
  catch { throw new Error('Foto tidak dapat dibaca. Pakai format JPG atau PNG.'); }
  // Dikecilkan sejak awal agar HP tidak kehabisan memori saat banyak halaman.
  const skala = Math.min(1, 2200 / Math.max(g.width, g.height)), asli = kanvas(g.width * skala, g.height * skala);
  asli.getContext('2d').drawImage(g, 0, 0, asli.width, asli.height);
  g.close();
  const x = { asli, hasil: asli, sudut: null };
  const p = await muatPemindai();
  const r = p && await p.mesin.scan(asli, { mode: 'detect' }).catch(() => null);
  if (r?.success && r.isValid && r.confidence >= 0.5) await potongFoto(x, r.corners);
  return x;
}

async function potongFoto(x, sudut) {
  const p = await muatPemindai();
  const r = await p.mesin.extract(x.asli, sudut, { output: 'canvas' }).catch(() => null);
  if (!r?.output) throw new Error('Tepi itu tidak dapat dipotong. Geser titiknya lagi.');
  x.hasil = r.output; x.sudut = sudut;
}

// Isian berkas: satu PDF, atau foto yang menjadi halaman. isi() mengembalikan PDF siap unggah, atau null bila kosong.
function isianBerkas({ wajib = false, maks = MAKS_BERKAS } = {}) {
  const ukuran = maks === MAKS_BERKAS ? '1 MB' : '100 MB';
  const halaman = [];
  let pdf = null, tepi = null;
  const kabar = h('p', { class: 'galat', role: 'alert' });
  const daftar = h('ol', { class: 'halaman-foto' });
  const alat = h('div', { class: 'atur-tepi', hidden: true });
  const teks = h('span', {}, 'Foto surat atau pilih PDF');
  const masukan = h('input', { type: 'file', 'aria-label': 'Scan surat', accept: 'application/pdf,image/*', multiple: true, onchange: async () => {
    const berkas = [...masukan.files].filter(f => f.size);
    masukan.value = '';
    if (!berkas.length) return;
    kabar.textContent = '';
    const adaPdf = berkas.find(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    if (adaPdf) {
      if (berkas.length > 1) { kabar.textContent = 'Pilih satu PDF saja, atau beberapa foto.'; return; }
      pdf = adaPdf; halaman.length = 0;
      return gambar();
    }
    pdf = null;
    masukan.disabled = true; teks.textContent = 'Mencari tepi kertas...';
    for (const f of berkas) {
      try { halaman.push(await bacaFoto(f)); gambar(true); } catch (err) { kabar.textContent = err.message; }
    }
    masukan.disabled = false;
    gambar();
  } });

  const gambar = sibuk => {
    if (!sibuk) teks.textContent = halaman.length ? 'Tambah foto halaman' : pdf ? 'Ganti berkas' : 'Foto surat atau pilih PDF';
    daftar.replaceChildren(...pdf ? [h('li', { class: 'pdf' }, ikon('file-pdf'), h('span', {}, pdf.name, h('small', {}, `${(pdf.size / MAKS_BERKAS).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`)), tombolIkon('trash', 'Buang berkas', () => { pdf = null; gambar(); }))]
      : halaman.map((x, i) => {
        const kecil = kanvas(150 * Math.min(1, x.hasil.width / x.hasil.height), 150 / Math.max(1, x.hasil.width / x.hasil.height));
        kecil.getContext('2d').drawImage(x.hasil, 0, 0, kecil.width, kecil.height);
        return h('li', {}, kecil, h('div', { class: 'deret' }, h('b', {}, String(i + 1)), tombolIkon('crop', `Atur tepi halaman ${i + 1}`, () => aturTepi(x)),
          tombolIkon('trash', `Buang halaman ${i + 1}`, () => { halaman.splice(i, 1); gambar(); })));
      }));
  };

  const tutup = () => { tepi?.editor.destroy(); tepi = null; alat.hidden = true; alat.replaceChildren(); daftar.hidden = false; gambar(); };
  const pakai = async () => { await potongFoto(tepi.x, tepi.editor.getCorners()); tutup(); };
  const aturTepi = async x => {
    const p = await muatPemindai();
    if (!p) { kabar.textContent = 'Pengatur tepi tidak didukung browser ini. Foto dipakai utuh.'; return; }
    kabar.textContent = '';
    daftar.hidden = true; alat.hidden = false;
    const bidang = h('div', { class: 'bidang' });
    alat.replaceChildren(h('p', { class: 'redup kecil' }, 'Geser empat titik ke sudut kertas.'), bidang, h('div', { class: 'deret' },
      tombol('Pakai tepi ini', () => pakai().catch(err => { kabar.textContent = err.message; }), { gaya: 'utama', i: 'check' }),
      tombol('Pakai foto utuh', () => { x.hasil = x.asli; x.sudut = null; tutup(); })));
    tepi = { x, editor: p.S.createCornerEditor({ container: bidang, image: x.asli, corners: x.sudut || undefined, injectStyles: false, toolbar: { enabled: false }, theme: { accent: '#35507f' }, onConfirm: () => pakai().catch(() => {}) }) };
    ['Kiri atas', 'Kanan atas', 'Kanan bawah', 'Kiri bawah'].forEach((n, i) => bidang.querySelectorAll('.scanic-handle')[i]?.setAttribute('aria-label', 'Sudut ' + n.toLowerCase()));
    alat.scrollIntoView({ block: 'nearest' });
  };

  const el = h('div', { class: 'isian', role: 'group', 'aria-label': 'Berkas surat' }, h('span', {}, 'Scan surat'), daftar, alat,
    h('label', { class: 'tombol pilih-berkas' }, ikon('camera'), teks, masukan), kabar,
    h('small', {}, `PDF maksimal ${ukuran}, atau foto dari HP. Tepi kertas dicari otomatis dan beberapa foto digabung menjadi satu PDF.`));
  return {
    el,
    async isi() {
      if (masukan.disabled) throw new Error('Foto masih diproses. Tunggu sebentar.');
      if (tepi) await pakai();
      if (!pdf && !halaman.length) { if (wajib) throw new Error('Pilih PDF atau foto suratnya dulu.'); return null; }
      const isi = pdf || await fotoKePdf(halaman.map(x => x.hasil), maks);
      if (isi.size > maks) throw new Error(`PDF lebih dari ${ukuran}. Pindai ulang dengan kualitas lebih rendah, atau foto suratnya dengan HP.`);
      return isi;
    }
  };
}

// Foto dikecilkan bertahap sampai seluruh halaman muat, lalu disusun sebagai halaman A4.
async function fotoKePdf(gambar, maks) {
  for (const [sisi, mutu] of [[1754, 0.7], [1600, 0.55], [1300, 0.5], [1100, 0.45], [900, 0.4]]) {
    const halaman = [];
    for (const g of gambar) {
      const skala = Math.min(1, sisi / Math.max(g.width, g.height)), k = kanvas(g.width * skala, g.height * skala);
      k.getContext('2d').drawImage(g, 0, 0, k.width, k.height);
      halaman.push({ l: k.width, t: k.height, jpg: new Uint8Array(await (await new Promise(r => k.toBlob(r, 'image/jpeg', mutu))).arrayBuffer()) });
    }
    const pdf = susunPdf(halaman);
    if (pdf.size <= maks) return pdf;
  }
  throw new Error('Terlalu banyak halaman untuk 1 MB. Kurangi jumlah fotonya.');
}

function susunPdf(halaman) {
  const enc = new TextEncoder(), bagian = [], letak = [];
  let panjang = 0;
  const tulis = x => { const b = typeof x === 'string' ? enc.encode(x) : x; bagian.push(b); panjang += b.length; };
  const objek = (n, ...isi) => { letak[n] = panjang; tulis(`${n} 0 obj\n`); isi.forEach(tulis); tulis('\nendobj\n'); };
  tulis('%PDF-1.4\n');
  objek(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objek(2, `<< /Type /Pages /Count ${halaman.length} /Kids [${halaman.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  halaman.forEach(({ l, t, jpg }, i) => {
    const n = 3 + i * 3, [pl, pt] = l > t ? [842, 595] : [595, 842], s = Math.min(pl / l, pt / t);
    const gambar = `q ${(l * s).toFixed(2)} 0 0 ${(t * s).toFixed(2)} ${((pl - l * s) / 2).toFixed(2)} ${((pt - t * s) / 2).toFixed(2)} cm /G Do Q`;
    objek(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pl} ${pt}] /Contents ${n + 1} 0 R /Resources << /XObject << /G ${n + 2} 0 R >> >> >>`);
    objek(n + 1, `<< /Length ${gambar.length} >>\nstream\n${gambar}\nendstream`);
    objek(n + 2, `<< /Type /XObject /Subtype /Image /Width ${l} /Height ${t} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream');
  });
  const awal = panjang;
  tulis(`xref\n0 ${letak.length}\n0000000000 65535 f \n` + letak.slice(1).map(x => String(x).padStart(10, '0') + ' 00000 n \n').join(''));
  tulis(`trailer\n<< /Size ${letak.length} /Root 1 0 R >>\nstartxref\n${awal}\n%%EOF`);
  return new Blob(bagian, { type: 'application/pdf' });
}

const keBase64 = isi => new Promise((ya, gagal) => {
  const r = new FileReader();
  r.onload = () => ya(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => gagal(new Error('Berkas tidak dapat dibaca.'));
  r.readAsDataURL(isi);
});

// Gangguan jaringan sesaat tidak mengulang seluruh berkas, cukup potongan yang gagal.
async function mintaUlang(aksi, data) {
  for (let ke = 1; ; ke++) {
    try { return await minta(aksi, data, 180000); }
    catch (err) {
      if (ke === 4 || !D || !['JARINGAN', 'SERVER', 'RAMAI'].includes(err.jenis)) throw err;
      await new Promise(r => setTimeout(r, ke * 1500));
    }
  }
}

async function unggahBerkas(jenis, kunci, isi, lapor = () => {}) {
  if (isi.size <= MAKS_BERKAS) return minta(jenis + '.unggah', { ...kunci, isi: await keBase64(isi) }, 180000);
  for (let dari = 0; dari < isi.size; dari += POTONGAN) {
    lapor(dari / isi.size);
    await mintaUlang(jenis + '.unggahBesar', { ...kunci, dari, total: isi.size, isi: await keBase64(isi.slice(dari, dari + POTONGAN)) });
  }
}

function formBerkas({ jenis, judul, kunci, maks, ada, selesai }) {
  const b = isianBerkas({ wajib: true, maks });
  const maju = h('progress', { max: 1, value: 0, 'aria-label': 'Kemajuan unggah', hidden: true });
  bukaDialog(judul, ada && h('p', { class: 'redup' }, 'Berkas yang lama akan diganti.'), formulir([b.el, maju], 'Unggah berkas', async () => {
    const isi = await b.isi();
    maju.hidden = isi.size <= MAKS_BERKAS;
    try { await unggahBerkas(jenis, kunci, isi, x => { maju.value = x; }); } finally { maju.hidden = true; }
    selesai('Berkas diunggah');
  }));
}

// Tombol yang mengambil berkas, lalu berganti menjadi tautan buka dan unduh.
const tombolAmbil = (jenis, kunci, nama) => tombol('Ambil berkas', async e => {
  const t = e.currentTarget, asli = [...t.childNodes];
  t.disabled = true;
  try {
    const bagian = [];
    let dari = 0, r;
    do {
      r = await mintaUlang(jenis + '.berkas', { ...kunci, dari });
      const b = Uint8Array.from(atob(r.isi), c => c.charCodeAt(0));
      if (!b.length) throw new Error('Berkas tidak lengkap. Coba lagi.');
      bagian.push(b); dari += b.length;
      if (dari < r.ukuran) t.replaceChildren(`Mengambil ${Math.round(dari / r.ukuran * 100)}%`);
    } while (dari < r.ukuran);
    const url = URL.createObjectURL(new Blob(bagian, { type: r.jenis || 'application/pdf' }));
    t.replaceWith(h('a', { class: 'tombol utama', href: url, target: '_blank', rel: 'noopener' }, ikon('file-pdf'), 'Buka berkas'),
      h('a', { class: 'tombol', href: url, download: nama + (/^image\//.test(r.jenis) ? '' : '.pdf') }, ikon('download-simple'), 'Unduh'));
  } catch (err) { t.disabled = false; t.replaceChildren(...asli); kabari(err.message); }
}, { i: 'file-pdf' });
