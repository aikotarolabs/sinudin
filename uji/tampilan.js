// Uji alur di browser: node uji/tampilan.js <folder gambar>
const { chromium } = require('playwright'), { spawn } = require('child_process'), assert = require('assert');
const folder = process.argv[2] || '.';
(async () => {
  const srv = spawn('node', [__dirname + '/lokal.js'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, SEKARANG: '2027-01-05T02:00:00Z' } });
  const kode = await new Promise(r => srv.stdout.on('data', d => r(/: (\w{12})/.exec(d)[1])));
  const b = await chromium.launch();
  try {
    const k = await b.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await k.newPage();
    const galat = [];
    p.on('console', m => m.type() === 'error' && galat.push(m.text())); p.on('pageerror', e => galat.push(e.message));
    const foto = async (n, h = p) => { await h.waitForTimeout(400); await h.screenshot({ path: `${folder}/${n}.png` }); };
    await p.goto('http://localhost:8080');
    await p.getByLabel('Kode pemasangan').fill(kode); await p.getByLabel('Nama', { exact: true }).fill('Admin Uji');
    await p.getByLabel('Username').fill('admin'); await p.getByLabel('Password').fill('sandi-uji-1');
    await p.waitForTimeout(1500); await foto('1-pasang');
    await p.getByRole('button', { name: 'Buat akun' }).click();
    await p.getByRole('heading', { name: 'Buat nomor surat' }).waitFor(); await p.getByText('Belum ada surat').waitFor(); await foto('2-kode');
    const umum = async (kd, ph, pr) => { await p.locator('.kode button', { hasText: kd }).first().click(); await p.getByLabel('Penerima').fill(ph); await p.getByLabel('Perihal').fill(pr); await p.getByRole('button', { name: 'Buat nomor', exact: true }).click(); await p.locator('.hasil').waitFor(); return p.locator('.hasil output').getAttribute('aria-label'); };
    assert.equal(await umum('420', 'Kepala UPT SDN 05 Tanggo Aka', 'Undangan rapat persiapan ujian <img src=x onerror=alert(1)>'), '420/01/DISDIK/2027');
    await p.getByRole('button', { name: 'Salin nomor' }).click();
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '420/01/DISDIK/2027');
    await p.waitForFunction(() => document.querySelector('.hasil output').childElementCount === 0); assert.equal(await p.locator('.hasil output').textContent(), '420/01/DISDIK/2027');
    await foto('3-hasil');
    await p.getByRole('button', { name: 'Kode lain' }).click();
    assert.equal(await umum('800', 'Kepala BKPSDM Solok Selatan', 'Usul kenaikan pangkat periode 1 April 2027'), '800/01/DISDIK/2027');
    await p.getByRole('button', { name: 'Kode lain' }).click();
    await p.locator('.kode button', { hasText: '850' }).click();
    await p.getByLabel('Nama pegawai').fill('Siti Aminah, S.Pd'); await p.getByText('Pendidik dan Tenaga').click();
    await p.getByLabel('Jenis cuti').selectOption('Tahunan'); await p.getByLabel('Mulai').fill('2027-01-08'); await p.getByLabel('Selesai').fill('2027-01-11');
    await foto('4-cuti');
    await p.getByRole('button', { name: 'Buat nomor', exact: true }).click(); await p.locator('.hasil').waitFor();
    await p.getByRole('link', { name: 'Daftar surat' }).click(); await p.locator('tbody tr').nth(2).waitFor(); await foto('5-daftar');
    assert.match(await p.locator('tbody tr').first().textContent(), /3 hari/);
    await p.getByLabel('Cari surat').fill('undangan'); await p.getByText('1 surat, halaman').waitFor();
    await p.locator('tbody tr').first().click(); await foto('6-rincian');
    await p.getByRole('button', { name: 'Ubah isi' }).click(); await p.getByLabel('Penerima').fill('Kepala UPT SDN 06'); await p.getByRole('button', { name: 'Simpan perubahan' }).click();
    await p.getByText('SDN 06').waitFor();
    await p.locator('tbody tr').first().click(); await p.getByRole('button', { name: 'Batalkan surat' }).click(); await p.getByLabel('Alasan').fill('Salah tujuan'); await p.getByRole('button', { name: 'Batalkan surat' }).click();
    await p.locator('tr.batal').waitFor();
    await p.getByRole('link', { name: 'Akun' }).click(); await p.getByRole('button', { name: 'Tambah akun' }).click();
    await p.getByLabel('Nama').fill('Pemeriksa Inspektorat'); await p.getByLabel('Username').fill('tamu'); await p.getByLabel('Peran').selectOption('tamu'); await p.getByLabel('berlaku sampai').fill('2027-01-31');
    await foto('7-akun');
    await p.getByRole('button', { name: 'Buat akun' }).click(); await p.getByText('Serahkan data').waitFor();
    const sandi = await p.locator('dialog dd').nth(1).textContent();
    await p.getByRole('button', { name: 'Sudah dicatat' }).click();
    await p.getByRole('link', { name: 'Pengaturan' }).click(); await p.getByRole('button', { name: 'Tambah hari libur' }).click();
    await p.getByLabel('Tanggal').fill('2027-01-11'); await p.getByLabel('Keterangan').fill('Libur uji'); await p.getByRole('button', { name: 'Tambah', exact: true }).click();
    await p.getByText('Libur uji').first().waitFor(); await p.getByText('Batalkan 420').waitFor();
    await p.screenshot({ path: `${folder}/8-atur.png`, fullPage: true });

    const hp = await b.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });
    const q = await hp.newPage(); q.on('pageerror', e => galat.push(e.message));
    await q.goto('http://localhost:8080'); await q.getByLabel('Username').fill('tamu'); await q.getByLabel('Password').fill(sandi); await q.waitForTimeout(1500); await foto('hp1-masuk', q);
    await q.getByRole('button', { name: 'Masuk' }).click();
    await q.getByLabel('Password lama').fill(sandi); await q.getByLabel('Password baru', { exact: false }).first().fill('tamu-uji-22'); await q.getByLabel('Ulangi').fill('tamu-uji-22'); await q.getByRole('button', { name: 'Simpan password' }).click();
    await q.locator('tbody tr').nth(2).waitFor(); await foto('hp2-tamu', q);
    assert.equal(await q.getByRole('link').count(), 1);
    await q.locator('tbody tr').nth(1).click(); assert.equal(await q.getByRole('button', { name: 'Ubah isi' }).count(), 0);
    await q.getByRole('button', { name: 'Tutup' }).click(); await q.getByRole('button', { name: 'Keluar' }).click();
    await q.getByLabel('Username').fill('admin'); await q.getByLabel('Password').fill('sandi-uji-1'); await q.getByRole('button', { name: 'Masuk' }).click();
    await q.getByRole('link', { name: 'Buat nomor' }).click(); await q.locator('.baru li').first().waitFor(); await foto('hp3-kode', q);
    await q.locator('.kode button', { hasText: '090' }).click(); await foto('hp4-perjadin', q);
    for (const lebar of [320, 375, 768, 1024]) for (const hal of ['buat', 'surat', 'akun', 'atur']) {
      await q.setViewportSize({ width: lebar, height: 740 }); await q.evaluate(x => { location.hash = x; }, hal); await q.waitForTimeout(150);
      assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${hal} melebar di ${lebar}`);
    }
    await q.setViewportSize({ width: 375, height: 740 }); await foto('hp5-atur', q);
    assert.deepEqual(galat, []);
    console.log('Uji tampilan lulus');
  } catch (e) { for (const c of b.contexts()) for (const x of c.pages()) await x.screenshot({ path: `${folder}/gagal.png` }); throw e; }
  finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
