// Tiruan layanan Google di memori, agar server/Kode.js dapat diuji dan dicoba tanpa akun Google.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

module.exports = function buatServer() {
  const keadaan = { sekarang: null, terkunci: false, prop: {}, buku: {}, salinan: [], berkas: {}, pemicu: [], log: [] };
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
        getValues: () => Array.from({ length: nb }, (_, i) => Array.from({ length: nk }, (_, j) => s.isi[b - 1 + i]?.[k - 1 + j] ?? '')),
        getDisplayValues: () => r.getValues().map(b => b.map(x => x instanceof Date ? `${x.getUTCDate()}/${x.getUTCMonth() + 1}/${x.getUTCFullYear()}` : String(x))),
        setValues(v) {
          if (!keadaan.terkunci && !keadaan.memasang) throw new Error('Menulis tanpa kunci');
          if (v.length !== nb || v.some(x => x.length !== nk)) throw new Error('Ukuran data tidak cocok');
          v.forEach((baris, i) => {
            if (baris.some(x => String(x).startsWith('='))) throw new Error('Rumus masuk ke lembar');
            s.isi[b - 1 + i] = [...baris];
          });
          return r;
        }
      };
      return r;
    }
  }
  const bukuBaru = () => {
    const lembar = [];
    return {
      getSheetByName: n => lembar.find(l => l.nama === n) || null,
      getId: () => 'a', getSpreadsheetTimeZone: () => 'Asia/Jakarta',
      insertSheet: n => { if (lembar.some(l => l.nama === n)) throw new Error('Sudah ada'); const l = new Lembar(n); lembar.push(l); return l; },
      getSheets: () => lembar
    };
  };
  const folder = nama => ({
    getId: () => nama, createFolder: n => folder(nama + '/' + n),
    createFile: blob => {
      const id = nama + '/' + blob.nama + '#' + crypto.randomUUID();
      return keadaan.berkas[id] = { getId: () => id, getBlob: () => blob, setTrashed: () => { delete keadaan.berkas[id]; } };
    }
  });
  const web = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  const konteks = vm.createContext({
    Date: Tanggal,
    console: { log: t => keadaan.log.push(t), error: t => { keadaan.galat = t; } },
    SpreadsheetApp: {
      create: () => { keadaan.buku.a = bukuBaru(); return { getId: () => 'a' }; },
      openById: id => keadaan.buku[id], flush() {}
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => keadaan.prop[k] ?? null,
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
    ScriptApp: {
      getProjectTriggers: () => keadaan.pemicu.map(n => ({ getHandlerFunction: () => n })),
      newTrigger: n => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => keadaan.pemicu.push(n) }) }) }) })
    },
    DriveApp: { getFolderById: folder, createFolder: folder, getFileById: id => keadaan.berkas[id] || ({
      makeCopy: n => { keadaan.salinan.push(n); return { getId: () => n }; },
      setTrashed: () => { keadaan.salinan = keadaan.salinan.filter(n => n !== id); }
    }) }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../server/Kode.js'), 'utf8'), konteks);
  keadaan.memasang = true;
  konteks.siapkan();
  keadaan.memasang = false;
  // Sheet lama buatan sendiri untuk menguji impor.
  const sheetLama = (id, tab, baris) => {
    const b = keadaan.buku[id] ||= bukuBaru();
    b.insertSheet(tab).isi = baris;
  };
  return {
    keadaan, konteks, sheetLama,
    kirim: (aksi, data, token) => JSON.parse(konteks.doPost({ postData: { contents: JSON.stringify({ aksi, data, token }) } }))
  };
};
