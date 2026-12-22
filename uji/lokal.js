// Menjalankan SINUDIN di komputer sendiri dengan data tiruan: node uji/lokal.js, lalu buka http://localhost:8080
const http = require('http'), fs = require('fs'), path = require('path');
const s = require('./tiruan')();
const docs = path.join(__dirname, '../docs');
const tipe = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
if (process.env.SEKARANG) s.keadaan.sekarang = Date.parse(process.env.SEKARANG);
http.createServer((q, r) => {
  if (q.url === '/api') {
    let isi = '';
    q.on('data', d => isi += d).on('end', () => { r.setHeader('content-type', 'application/json'); r.end(s.konteks.doPost({ postData: { contents: isi } })); if (s.keadaan.galat) { console.error(s.keadaan.galat); s.keadaan.galat = null; } });
    return;
  }
  if (q.url === '/config.js') { r.setHeader('content-type', 'text/javascript'); return r.end("window.SINUDIN_API='/api'"); }
  const f = path.join(docs, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0]));
  if (!f.startsWith(docs) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', tipe[path.extname(f)] || 'text/plain');
  r.end(fs.readFileSync(f));
}).listen(8080, 'localhost', () => console.log('http://localhost:8080  kode pemasangan: ' + s.keadaan.prop.KODE_PASANG));
