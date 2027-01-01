// Uji super admin lintas OPD di browser: node uji/super.js <folder gambar>
const { chromium } = require('playwright'), { spawn } = require('child_process'), assert = require('assert');
const folder = process.argv[2] || '.';
(async () => {
  const srv = spawn('node', [__dirname + '/lokal.js'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, PORT: '8082', SEKARANG: '2027-01-05T02:00:00Z' } });
  const kode = await new Promise(r => srv.stdout.on('data', d => { const m = /pemasangan: (\w{12})/.exec(d); if (m) r(m[1]); }));
  const b = await chromium.launch();
  try {
    const konteks = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await konteks.newPage(), galat = [], alamat = 'http://localhost:8082/';
    p.setDefaultTimeout(10000); p.on('pageerror', e => galat.push(e.message));
    const klik = (n, di = p) => di.getByRole('button', { name: n, exact: true }).click();
    const foto = async n => { await p.waitForTimeout(500); await p.screenshot({ path: `${folder}/${n}.png` }); };
    const masuk = async (u, s) => { await p.getByLabel('Username').fill(u); await p.getByLabel('Password', { exact: true }).fill(s); await klik('Masuk'); };
    const barisOpd = nama => p.locator('tr', { hasText: nama });

    await p.goto(alamat); await p.getByLabel('Kode pemasangan').fill(kode); await p.getByLabel('Nama OPD').fill('Dinas Pendidikan'); await p.getByLabel('Singkatan di nomor surat').fill('disdik');
    await p.getByLabel('Nama', { exact: true }).fill('Udin'); await p.getByLabel('Password', { exact: true }).fill('sandi-uji-1'); await klik('Buat akun'); await klik('Selesai');

    // Halaman Semua OPD ada walau baru satu OPD.
    await p.getByText('amd.udin memegang semua OPD').waitFor(); await barisOpd('Dinas Pendidikan').waitFor(); assert.equal(await p.locator('tbody tr').count(), 1); await foto('super-0-satu-opd');
    await klik('Tambah OPD'); await p.getByLabel('Nama OPD').fill('Dinas Kesehatan'); await p.getByLabel('Singkatan di nomor surat').fill('DINKES'); await p.getByText('dinkes@subag.umum dan dinkes@pelayanan').waitFor(); await foto('super-1-tambah');
    await klik('Tambah OPD', p.locator('dialog')); await p.getByText('Serahkan data').waitFor(); await foto('super-2-akun-baru');
    assert.deepEqual(await p.locator('dialog dd').allTextContents().then(x => [x[0], x[2]]), ['dinkes@subag.umum', 'dinkes@pelayanan']);
    const sandi = await p.locator('dialog dd').nth(1).textContent(); await klik('Selesai'); await barisOpd('DINKES').waitFor(); await foto('super-3-semua-opd');

    // Password awal tetap bisa disalin dari daftar akun.
    await klik('Kelola', barisOpd('DINKES')); await p.getByRole('heading', { name: 'Pengaturan' }).waitFor(); const umum = p.locator('tr', { hasText: 'dinkes@subag.umum' }); await umum.waitFor();
    await klik('Salin Pw', umum); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), sandi);
    assert.match(await p.locator('tbody tr').first().textContent(), /amd\.udin/); await foto('super-4-akun');
    for (const [w, n] of [[900, 'super-4b-900'], [375, 'super-4c-hp']]) { await p.setViewportSize({ width: w, height: 800 }); await foto(n); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'akun melebar di ' + w); }
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.reload(); await umum.waitFor();
    await p.getByLabel('Cari akun').fill('pelayanan'); assert.equal(await p.locator('tbody tr').count(), 1); await klik('Hapus', p.locator('tbody')); await klik('Hapus akun', p.locator('dialog')); await p.getByRole('button', { name: 'Buat dinkes@pelayanan' }).waitFor();

    // Ganti password sekali berlaku di semua OPD.
    await p.getByRole('button', { name: 'Ganti Password' }).first().click(); await p.getByLabel('Password lama').fill('sandi-uji-1'); await p.getByLabel('Password baru', { exact: true }).fill('sandi-uji-2'); await p.getByLabel('Ulangi').fill('sandi-uji-2'); await klik('Simpan password');
    await p.getByText('Password diganti', { exact: true }).waitFor(); await klik('Keluar');
    assert.equal(await p.evaluate(() => Object.keys(localStorage).filter(k => /^sinudin(-sesi-.*)?$/.test(k)).length), 0, 'semua sesi dihapus');
    await masuk('amd.udin', 'sandi-uji-1'); await p.getByText('Username atau password salah').waitFor();
    await masuk('amd.udin', 'sandi-uji-2'); await p.locator('.rangka').waitFor(); await p.getByRole('link', { name: 'Semua OPD' }).click(); await klik('Kelola', barisOpd('DISDIK')); await p.locator('tr', { hasText: 'disdik@subag.umum' }).waitFor();

    // OPD salah buat bisa dihapus selama belum ada surat.
    await p.getByRole('link', { name: 'Semua OPD' }).click(); await klik('Tambah OPD'); await p.getByLabel('Nama OPD').fill('Salah Tulis'); await p.getByLabel('Singkatan di nomor surat').fill('SALAH'); await klik('Tambah OPD', p.locator('dialog')); await klik('Selesai');
    await klik('Hapus', barisOpd('SALAH')); await klik('Hapus OPD', p.locator('dialog')); await barisOpd('SALAH').waitFor({ state: 'detached' }); assert.equal(await p.locator('tbody tr').count(), 2);
    await p.setViewportSize({ width: 375, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'melebar di HP'); await foto('super-5-hp'); await p.setViewportSize({ width: 1280, height: 800 });

    // Akun dinas hanya masuk ke OPD-nya.
    await klik('Keluar'); await masuk('disdik@subag.umum', sandi); await p.getByText('Username atau password salah').waitFor();
    await masuk('dinkes@subag.umum', sandi); await p.getByText('Buat password sendiri').waitFor();
    assert.deepEqual(galat, []); console.log('super admin lintas OPD: lulus');
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
