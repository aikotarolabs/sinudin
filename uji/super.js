// Uji super admin lintas OPD di browser: node uji/super.js <folder gambar>
const { chromium } = require('playwright'), { spawn } = require('child_process'), assert = require('assert');
const folder = process.argv[2] || '.';
(async () => {
  const srv = spawn('node', [__dirname + '/lokal.js'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, DUA_OPD: '1', PORT: '8082', SEKARANG: '2027-01-05T02:00:00Z' } });
  let log = '';
  await new Promise(r => srv.stdout.on('data', d => { log += d; if (/pemasangan: \w{12}/.test(log)) r(); }));
  const kode = { disdik: /pemasangan: (\w{12})/.exec(log)[1], dinkes: /OPD kedua: (\w{12})/.exec(log)[1] };
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }), galat = [], alamat = 'http://localhost:8082/';
    p.setDefaultTimeout(10000); p.on('pageerror', e => galat.push(e.message));
    const terkirim = []; p.on('request', q => { if (q.method() === 'POST') { const d = q.postDataJSON(); if (d.aksi === 'masuk') terkirim.push([q.url().split('/').pop(), d.data.sandi]); } });
    const sandiBaku = {};
    for (const [o, nama] of [['disdik', 'Dinas Pendidikan'], ['dinkes', 'Dinas Kesehatan']]) {
      await p.goto(alamat + '?opd=' + o); await p.getByLabel('Kode pemasangan').fill(kode[o]); await p.getByLabel('Nama OPD').fill(nama); await p.getByLabel('Singkatan di nomor surat').fill(o);
      await p.getByLabel('Nama', { exact: true }).fill('Udin'); await p.getByLabel('Password', { exact: true }).fill('sandi-uji-1'); await p.getByRole('button', { name: 'Buat akun' }).click();
      await p.getByText('Serahkan data').waitFor(); sandiBaku[o] = await p.locator('dialog dd').nth(1).textContent(); await p.getByRole('button', { name: 'Sudah dicatat' }).click();
    }
    const masuk = async (u, s) => { await p.getByLabel('Username').fill(u); await p.getByLabel('Password', { exact: true }).fill(s); await p.getByRole('button', { name: 'Masuk' }).click(); };
    const keluar = () => p.getByRole('button', { name: 'Keluar' }).click();
    await keluar(); assert.equal(await p.evaluate(() => Object.keys(localStorage).filter(k => /^sinudin(-dinkes)?$/.test(k)).length), 0, 'semua sesi dihapus');
    await p.goto(alamat);

    // Sekali masuk tanpa awalan, kedua OPD terbuka.
    await masuk('amd.udin', 'sandi-uji-1'); await p.getByText('Dinas Kesehatan').first().waitFor(); await p.getByText('Dinas Pendidikan').first().waitFor();
    assert.equal(new Set(terkirim.map(x => x[1])).size, 2, 'turunan password berbeda per server');
    await p.waitForTimeout(500); await p.screenshot({ path: folder + '/super-1-semua-opd.png' });
    await p.locator('tr', { hasText: 'DINKES' }).getByRole('button', { name: 'Kelola' }).click(); await p.getByRole('heading', { name: 'Pengaturan' }).waitFor(); await p.getByText('dinkes@subag.umum').waitFor();
    assert.equal(await p.getByText('@amd.udin').count(), 0); assert.equal(await p.getByText('Pengganti').count(), 0);
    await p.getByLabel('Cari akun').fill('tidak-ada'); await p.getByText('Akun tidak ditemukan.').waitFor();
    await p.getByLabel('Cari akun').fill('pelayanan'); assert.equal(await p.locator('tbody tr').count(), 1);
    await p.waitForTimeout(500); await p.screenshot({ path: folder + '/super-2-akun.png' });
    await p.getByLabel('Cari akun').fill('');

    // Ganti password sekali berlaku di semua OPD.
    await p.getByRole('button', { name: 'Ganti Password' }).first().click();
    await p.locator('dialog').getByLabel('Password lama').waitFor().catch(async () => { throw new Error('dialog ganti password'); });
    await p.getByLabel('Password lama').fill('sandi-uji-1'); await p.getByLabel('Password baru', { exact: true }).fill('sandi-uji-2'); await p.getByLabel('Ulangi').fill('sandi-uji-2'); await p.getByRole('button', { name: 'Simpan password' }).click();
    await p.getByText('Password diganti', { exact: true }).waitFor(); await keluar();
    await masuk('amd.udin', 'sandi-uji-1'); await p.getByText('Username atau password salah').waitFor();
    await masuk('amd.udin', 'sandi-uji-2'); await p.locator('.rangka').waitFor(); await p.getByRole('link', { name: 'Semua OPD' }).click();
    await p.waitForFunction(() => document.querySelectorAll('td.nomor').length === 4 && [...document.querySelectorAll('td.nomor')].every(t => t.textContent));
    // OPD yang sesinya hilang meminta masuk, bukan menampilkan data OPD sebelumnya.
    await p.evaluate(() => localStorage.removeItem('sinudin-dinkes')); await p.locator('tr', { hasText: 'DINKES' }).getByRole('button', { name: 'Kelola' }).click(); await p.getByRole('button', { name: 'Masuk' }).waitFor(); await p.waitForTimeout(500); assert.equal(await p.locator('.rangka').count(), 0);

    // Akun dinas hanya masuk ke OPD-nya.
    await masuk('dinkes@subag.umum', sandiBaku.dinkes); await p.getByText('Buat password sendiri').waitFor();
    assert.deepEqual(galat, []); console.log('super admin lintas OPD: lulus');
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
