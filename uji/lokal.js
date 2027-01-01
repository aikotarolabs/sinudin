// Menjalankan SINUDIN di komputer sendiri dengan data tiruan: node uji/lokal.js, lalu buka http://localhost:8080
const http = require('http'), fs = require('fs'), path = require('path');
const s = require('./tiruan')();
const s2 = process.env.DUA_OPD && require('./tiruan')(); // server OPD kedua
const port = Number(process.env.PORT) || 8080;
const docs = path.join(__dirname, '../docs');
const tipe = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
if (process.env.SEKARANG) s.keadaan.sekarang = Date.parse(process.env.SEKARANG);
if (s2) { s2.keadaan.sekarang = s.keadaan.sekarang; console.log('OPD kedua: ' + s2.keadaan.prop.KODE_PASANG); }
// Riwayat contoh tahun lalu, melewati jalur impor yang sama dengan data asli.
const lalu = new Date(s.keadaan.sekarang ?? Date.now()).getFullYear() - 1;
const hari = n => new Date(Date.UTC(lalu, 0, 5 + n % 340, 3));
const contoh = (n, judul, baris) => [[...judul, 'NOMOR SURAT'], ...Array.from({ length: n }, (_, i) => baris(i))];
const panjang = 'Permohonan rekomendasi pencairan dana bantuan operasional satuan pendidikan anak usia dini tahap kedua beserta kelengkapan laporan pertanggungjawaban';
s.sheetLama('c420', 'F', contoh(340, ['TANGGAL SURAT', 'PENERIMA', 'PERIHAL'], i => [hari(i * 2), 'Kepala UPT SDN ' + (i + 1), i % 7 ? 'Undangan rapat koordinasi' : panjang, `420/0${i + 1}/DISDIK/${lalu}`]));
s.sheetLama('c850', 'F', contoh(60, ['TANGGAL SURAT', 'NAMA LENGKAP', 'TANGGAL MULAI', 'TANGGAL SELESAI'], i => [hari(i), 'Pegawai Contoh ' + (i + 1), hari(i + 1), hari(i + 4), `850/0${i + 1}/DISDIK/${lalu}`]));
s.sheetLama('c090', 'F', contoh(45, ['YANG DITUGASKAN', 'DALAM RANGKA', 'TEMPAT TUJUAN', 'TANGGAL BERANGKAT', 'TANGGAL KEMBALI'], i => ['Pegawai Contoh ' + (i + 1) + ' dan kawan-kawan', panjang, 'Aula Kantor Bupati Solok Selatan', hari(i), hari(i + 2), `090/0${i + 1}/DISDIK/${lalu}`]));
s.konteks.SUMBER = { [lalu]: { '090': ['c090'], 420: ['c420'], 850: ['c850'] } };
if (lalu < 2027) s.konteks.imporRiwayat();
// Pegawai contoh, bukan orang sungguhan.
s.konteks.denganKunci(() => s.konteks.tulisBanyak(s.konteks.tabPegawai(true), s.konteks.KOLOM.pegawai, [['198501012010012001', 'Siti Aminah, S.Pd', 'GURU AHLI MUDA'], ['198001012005011002', 'Budi Santoso', 'PENGADMINISTRASI UMUM'],
  ['199001012022212003', 'Siti Rahma, S.Pd', 'GURU KELAS AHLI PERTAMA']].map(([nip, nama, jabatan]) => ({ nip, nama, jabatan, aktif: 'ya' }))));

http.createServer((q, r) => {
  const srv = { '/api': s, '/api2': s2 }[q.url];
  if (srv) {
    let isi = '';
    q.on('data', d => isi += d).on('end', () => { r.setHeader('content-type', 'application/json'); r.end(srv.konteks.doPost({ postData: { contents: isi } })); if (srv.keadaan.galat) { console.error(srv.keadaan.galat); srv.keadaan.galat = null; } });
    return;
  }
  if (q.url === '/config.js') { r.setHeader('content-type', 'text/javascript'); return r.end("window.SINUDIN_OPD={disdik:'/api'" + (s2 ? ",dinkes:'/api2'" : '') + "};window.SINUDIN_OPD_UTAMA='disdik'"); }
  const f = path.join(docs, q.url.split('?')[0] === '/' ? 'index.html' : path.normalize(q.url.split('?')[0]));
  if (!f.startsWith(docs) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', tipe[path.extname(f)] || 'text/plain');
  r.end(fs.readFileSync(f));
}).listen(port, 'localhost', () => console.log(`http://localhost:${port}` + '  kode pemasangan: ' + s.keadaan.prop.KODE_PASANG));
