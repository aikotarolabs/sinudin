// Tiruan layanan Google di memori, agar server/Kode.js dapat diuji dan dicoba tanpa akun Google.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

module.exports = function buatServer() {
  const keadaan = { sekarang: null, terkunci: false, prop: {}, buku: {}, salinan: [], berkas: {}, ingatan: {}, pemicu: [], log: [], letak: {} };
  const kini = () => keadaan.sekarang ?? Date.now();
  class Tanggal extends Date {
    constructor(...a) { a.length ? super(...a) : super(kini()); }
    static now() { return kini(); }
  }
  class Lembar {
    constructor(nama) { this.nama = nama; this.isi = []; this.maks = 1000; }
    getName() { return this.nama; }
    getMaxRows() { return this.maks; }
    getLastRow() { return this.isi.length; }
    getDataRange() { return this.getRange(1, 1, Math.max(1, this.isi.length), Math.max(1, ...this.isi.map(b => b.length))); }
    setFrozenRows() {}
    insertRowsAfter(_, n) { this.maks += n; }
    deleteRow(b) { this.isi.splice(b - 1, 1); this.maks--; }
    getRange(b, k, nb = 1, nk = 1) {
      if (b < 1 || nb < 1 || b + nb - 1 > this.maks) throw new Error('Rentang di luar lembar');
      const s = this;
      const r = {
        setNumberFormat: () => r, setFontWeight: () => r,
        clearContent() { s.isi.length = Math.min(s.isi.length, b - 1); return r; }, // hanya dipakai untuk baris di ujung bawah
        getValues: () => Array.from({ length: nb }, (_, i) => Array.from({ length: nk }, (_, j) => s.isi[b - 1 + i]?.[k - 1 + j] ?? '')),
        getDisplayValues: () => r.getValues().map(b => b.map(x => x instanceof Date ? `${x.getUTCDate()}/${x.getUTCMonth() + 1}/${x.getUTCFullYear()}` : String(x))),
        setValues(v) {
          if (!keadaan.terkunci && !keadaan.memasang) throw new Error('Menulis tanpa kunci');
          if (v.length !== nb || v.some(x => x.length !== nk)) throw new Error('Ukuran data tidak cocok');
          v.forEach((baris, i) => {
            if (baris.some(x => String(x).startsWith('='))) throw new Error('Rumus masuk ke lembar');
            const isi = s.isi[b - 1 + i] ||= []; baris.forEach((x, j) => { isi[k - 1 + j] = x; });
          });
          return r;
        }
      };
      return r;
    }
  }
  const bukuBaru = id => {
    const lembar = [];
    return {
      getSheetByName: n => lembar.find(l => l.nama === n) || null,
      getId: () => id, getSpreadsheetTimeZone: () => 'Asia/Jakarta',
      insertSheet: n => { if (lembar.some(l => l.nama === n)) throw new Error('Sudah ada'); const l = new Lembar(n); lembar.push(l); return l; },
      getSheets: () => lembar, deleteSheet: l => { lembar.splice(lembar.indexOf(l), 1); }
    };
  };
  const berkasBaru = (id, blob) => keadaan.berkas[id] = {
    getId: () => id, getBlob: () => blob, getSize: () => blob.getBytes().length, getMimeType: () => blob.getContentType(), getName: () => blob.nama,
    setTrashed: () => { delete keadaan.berkas[id]; }, makeCopy: (n, f) => berkasBaru((f ? f.getId() + '/' : '') + n, blob)
  };
  const pindah = id => f => { keadaan.letak[id] = f.getId(); };
  const folder = nama => ({
    moveTo: pindah(nama), getUrl: () => 'https://drive/' + nama,
    getId: () => nama, createFolder: n => folder(nama + '/' + n),
    createFile: blob => berkasBaru(nama + '/' + blob.nama + '#' + crypto.randomUUID(), blob),
    setTrashed: () => { Object.keys(keadaan.berkas).filter(k => k.startsWith(nama + '/')).forEach(k => delete keadaan.berkas[k]); }
  });
  // Tiruan Drive REST: sesi unggah bertahap dan pengambilan sebagian.
  const sesiUnggah = {};
  const jawaban = (kode, lain) => ({ getResponseCode: () => kode, getHeaders: () => ({}), getContentText: () => '', ...lain });
  const ambilUrl = (url, o) => {
    if (o.headers.Authorization && o.headers.Authorization !== 'Bearer token-uji') return jawaban(401);
    const berkas = /files\/(.+)\?alt=media$/.exec(url);
    if (berkas) {
      const [, dari, sampai] = /bytes=(\d+)-(\d+)/.exec(o.headers.Range);
      return jawaban(206, { getContent: () => keadaan.berkas[decodeURIComponent(berkas[1])].getBlob().getBytes().slice(+dari, +sampai + 1) });
    }
    if (url.endsWith('uploadType=resumable')) {
      const alamat = 'https://unggah/' + crypto.randomUUID();
      sesiUnggah[alamat] = { ...JSON.parse(o.payload), isi: [] };
      return jawaban(200, { getHeaders: () => ({ Location: alamat }) });
    }
    const s = sesiUnggah[url], [, dari, sampai, total] = /bytes (\d+)-(\d+)\/(\d+)/.exec(o.headers['Content-Range']).map(Number);
    if (dari > s.isi.length || sampai - dari + 1 !== o.payload.length) return jawaban(400);
    if (dari === s.isi.length) s.isi = Buffer.concat([Buffer.from(s.isi), Buffer.from(o.payload)]);
    if (sampai + 1 < total) return jawaban(308);
    s.id ||= berkasBaru(s.parents[0] + '/' + s.name + '#' + crypto.randomUUID(), { getBytes: () => s.isi, getContentType: () => s.mimeType }).getId();
    return jawaban(200, { getContentText: () => JSON.stringify({ id: s.id }) });
  };
  const web = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  const konteks = vm.createContext({
    Date: Tanggal,
    console: { log: t => keadaan.log.push(t), error: t => { keadaan.galat = t; } },
    SpreadsheetApp: {
      create: () => { const id = keadaan.buku.a ? crypto.randomUUID() : 'a'; return keadaan.buku[id] = bukuBaru(id); },
      openById: id => keadaan.buku[id], flush() {}
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => keadaan.prop[k] ?? null, getProperties: () => ({ ...keadaan.prop }),
      setProperty: (k, v) => { keadaan.prop[k] = String(v); },
      deleteProperty: k => { delete keadaan.prop[k]; }
    }) },
    LockService: { getScriptLock: () => ({
      tryLock: () => { if (keadaan.terkunci) return false; keadaan.terkunci = true; return true; },
      releaseLock: () => { keadaan.terkunci = false; }
    }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, z, pola) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, pola.length).replace('T', ' '),
      computeHmacSha256Signature: (isi, k) => crypto.createHmac('sha256', k).update(isi).digest(),
      base64EncodeWebSafe: web,
      base64DecodeWebSafe: t => Buffer.from(t, 'base64url'),
      newBlob: (b, tipe, nama) => ({ nama, getBytes: () => b, getContentType: () => tipe, getDataAsString: () => b.toString() }),
      base64Decode: t => [...Buffer.from(t, 'base64')].map(x => x > 127 ? x - 256 : x), // Apps Script memakai bita bertanda
      base64Encode: b => Buffer.from(b).toString('base64')
    },
    ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => t }) },
    CacheService: { getScriptCache: () => ({ get: k => keadaan.ingatan[k] ?? null, put: (k, v) => { keadaan.ingatan[k] = v; } }) },
    UrlFetchApp: { fetch: ambilUrl },
    ScriptApp: {
      getOAuthToken: () => 'token-uji', getScriptId: () => 'skrip',
      getProjectTriggers: () => keadaan.pemicu.map(n => ({ getHandlerFunction: () => n })),
      newTrigger: n => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => keadaan.pemicu.push(n) }) }) }) })
    },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'akun-uji@example.com' }) },
    DriveApp: { getStorageUsed: () => 3.2e9, getStorageLimit: () => 16106127360, getFolderById: folder, createFolder: folder, getFileById: id => keadaan.berkas[id] || ({
      moveTo: pindah(id),
      makeCopy: (n, f) => { keadaan.salinan.push(n); keadaan.letak[n] = f.getId(); return { getId: () => n }; },
      setTrashed: () => { keadaan.salinan = keadaan.salinan.filter(n => n !== id); }
    }) }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../server/Kode.js'), 'utf8'), konteks);
  keadaan.memasang = true;
  konteks.siapkan();
  keadaan.memasang = false;
  // Sheet lama buatan sendiri untuk menguji impor.
  const sheetLama = (id, tab, baris) => {
    const b = keadaan.buku[id] ||= bukuBaru(id);
    b.insertSheet(tab).isi = baris;
  };
  return {
    keadaan, konteks, sheetLama, berkasBaru,
    kirim: (aksi, data, token) => JSON.parse(konteks.doPost({ postData: { contents: JSON.stringify({ aksi, data, token }) } }))
  };
};
