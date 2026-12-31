// Uji alur di browser: node uji/tampilan.js <folder gambar>
const { chromium } = require('playwright'), { spawn } = require('child_process'), assert = require('assert');
const folder = process.argv[2] || '.';
const masukBaku = async (h, sandi) => { await h.getByRole('button', { name: 'Keluar' }).click(); await h.getByLabel('Username').fill('subag.umum'); await h.getByLabel('Password', { exact: true }).fill(sandi); await h.getByRole('button', { name: 'Masuk' }).click();
  await h.getByLabel('Password lama').fill(sandi); await h.getByLabel('Password baru', { exact: true }).fill('sandi-uji-1'); await h.getByLabel('Ulangi').fill('sandi-uji-1'); await h.getByRole('button', { name: 'Simpan password' }).click(); };
(async () => {
  const srv = spawn('node', [__dirname + '/lokal.js'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, SEKARANG: '2027-01-05T02:00:00Z' } });
  const kode = await new Promise(r => srv.stdout.on('data', d => r(/: (\w{12})/.exec(d)[1])));
  const b = await chromium.launch();
  try {
    const k = await b.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await k.newPage();
    const galat = []; p.setDefaultTimeout(10000);
    p.on('console', m => m.type() === 'error' && galat.push(m.text())); p.on('pageerror', e => galat.push(e.message));
    const foto = async (n, h = p) => { await h.waitForTimeout(400); await h.screenshot({ path: `${folder}/${n}.png` }); };
    await p.goto('http://localhost:8080');
    await p.getByLabel('Kode pemasangan').fill(kode); await p.getByLabel('Nama', { exact: true }).fill('Admin Uji');
    await p.getByLabel('Password', { exact: true }).fill('sandi-uji-1'); await p.getByRole('button', { name: 'Lihat password' }).click(); assert.equal(await p.locator('[name=sandi]').getAttribute('type'), 'text'); await p.getByRole('button', { name: 'Sembunyikan password' }).click();
    await p.getByLabel('Nama OPD').fill('Dinas Pendidikan'); await p.getByLabel('Singkatan di nomor surat').fill('DISDIK'); await p.getByLabel('Hari kerja').selectOption('ya');
    await p.waitForTimeout(1500); await foto('1-pasang');
    await p.getByRole('button', { name: 'Buat akun' }).click();
    await p.getByText('Serahkan data').waitFor(); await foto('1a-baku'); const sandiDinas = await p.locator('dialog dd').nth(1).textContent(); await p.getByRole('button', { name: 'Sudah dicatat' }).click();
    await p.getByRole('heading', { name: 'Pengaturan' }).waitFor(); assert.equal(await p.getByRole('link', { name: /^Buat/ }).count(), 0); await foto('1b-super');
    await masukBaku(p, sandiDinas);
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
    await p.getByLabel('NIP pegawai').fill('siti'); await p.locator('.usul button').nth(1).waitFor(); await foto('4a-cari-nip'); await p.getByLabel('NIP pegawai').fill('198501012010012001');
    await p.getByText('Sisa cuti awal tahun 2027 belum diisi').waitFor(); assert.ok(await p.locator('[name=kelompok][value=PTK]').isChecked());
    await p.getByRole('button', { name: 'Isi sisa cuti' }).click(); await p.getByLabel('Sisa cuti awal tahun').fill('15'); await p.getByLabel('Dasar kelebihan').selectOption('Sisa cuti tahun lalu'); await foto('4b-saldo');
    await p.getByRole('button', { name: 'Simpan sisa cuti' }).click(); await p.getByText('Lampirkan dokumen cuti tahun lalu').waitFor();
    await p.getByLabel('Scan surat').setInputFiles({ name: 'cuti.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 bukti') }); await p.getByRole('button', { name: 'Simpan sisa cuti' }).click(); await p.locator('.sisa', { hasText: '15' }).waitFor();
    await p.getByLabel('Jenis cuti').selectOption('Tahunan'); await p.getByLabel('Mulai').fill('2027-01-08'); await p.getByLabel('Selesai').fill('2027-01-11');
    await p.getByRole('button', { name: 'Buat nomor', exact: true }).click(); await p.getByText('7 hari sebelum mulai. Untuk').waitFor();
    await p.getByLabel('Jenis cuti').selectOption('Tahunan - Tidak Terencana'); await p.getByLabel('Mulai').fill('2027-01-08'); await p.getByLabel('Selesai').fill('2027-01-11');
    await foto('4-cuti');
    await p.getByRole('button', { name: 'Buat nomor', exact: true }).click(); await p.getByText('Sisa cuti 2027: 12 hari').waitFor(); await foto('4c-hasil-cuti');
    await p.getByRole('link', { name: 'Surat keluar' }).click(); await p.locator('tbody tr').nth(2).waitFor(); await foto('5-daftar');
    assert.match(await p.locator('tbody tr').first().textContent(), /3 hari/);
    await p.locator('tbody tr').first().click(); await p.getByRole('button', { name: 'Kartu cuti' }).click(); await p.getByText('sisa 12').waitFor(); await foto('4d-kartu'); await p.getByRole('button', { name: 'Tutup' }).click();
    await p.getByRole('link', { name: 'Sisa cuti' }).click(); await p.getByText('3 pegawai, halaman').waitFor(); await foto('4e-sisa-cuti'); await p.getByRole('link', { name: 'Surat keluar' }).click();
    await p.getByLabel('Cari surat').fill('undangan'); await p.getByText('1 surat, halaman').waitFor();
    await p.locator('tbody tr').first().click(); await foto('6-rincian');
    await p.getByRole('button', { name: 'Ubah isi' }).click(); await p.getByLabel('Penerima').fill('Kepala UPT SDN 06'); await p.getByRole('button', { name: 'Simpan perubahan' }).click();
    await p.getByText('SDN 06').waitFor();
    await p.locator('tbody tr').first().click(); await p.getByRole('button', { name: 'Batalkan surat' }).click(); await p.getByLabel('Alasan').fill('Salah tujuan'); await p.getByRole('button', { name: 'Batalkan surat' }).click();
    await p.locator('tr.batal').waitFor();
    await p.getByRole('link', { name: 'Pengaturan' }).click(); await p.getByRole('link', { name: 'Akun' }).click(); await p.getByRole('button', { name: 'Tambah akun' }).click();
    await p.getByLabel('Nama').fill('Pemeriksa Inspektorat'); await p.locator('dialog [name=username]').fill('tamu'); await p.getByLabel('Peran').selectOption('tamu'); await p.getByLabel('berlaku sampai').fill('2027-01-31');
    await foto('7-akun');
    await p.getByRole('button', { name: 'Buat akun' }).click(); await p.getByText('Serahkan data').waitFor();
    const sandi = await p.locator('dialog dd').nth(1).textContent();
    await p.getByRole('button', { name: 'Sudah dicatat' }).click();
    await p.getByRole('link', { name: 'Pengaturan' }).click(); await p.getByRole('link', { name: 'Hari libur' }).click(); await p.getByRole('button', { name: 'Atur di kalender' }).click();
    await p.getByRole('button', { name: 'Tandai libur nasional 2027' }).click(); await p.getByText('26 ditambah').waitFor();
    for (const t of ['11 Januari', '12 Januari']) await p.getByRole('button', { name: t + ' 2027' }).click();
    await p.getByRole('button', { name: '1 Mei 2027' }).first().click(); await p.getByText('27 ditambah').waitFor();
    await p.getByRole('button', { name: 'Simpan', exact: true }).click(); await p.getByText('Isi keterangan').waitFor();
    await p.getByLabel('Keterangan').fill('Libur uji'); await foto('8a-kalender'); await p.getByRole('button', { name: 'Simpan', exact: true }).click();
    await p.getByText('Libur uji').first().waitFor(); assert.equal(await p.getByText('Libur uji', { exact: true }).count(), 2);
    await foto('8-atur'); await p.getByRole('link', { name: 'Disposisi' }).click();
    await p.locator('tr', { hasText: 'Kabid SMP' }).getByRole('button', { name: 'Ubah' }).click(); await p.getByLabel('Jabatan atau nama').fill('Kabid SMP Baru'); await p.getByRole('button', { name: 'Simpan', exact: true }).click(); await p.getByRole('cell', { name: 'Kabid SMP Baru', exact: true }).waitFor();
    await p.getByRole('link', { name: 'Catatan' }).click(); await p.getByText('Batalkan 420').waitFor();

    await p.getByRole('link', { name: 'Pengaturan' }).click(); await p.getByRole('link', { name: 'Akun' }).click(); await p.getByRole('button', { name: 'Tambah akun' }).click();
    await p.getByLabel('Nama').fill('Staf FO'); await p.locator('dialog [name=username]').fill('depan'); await p.getByLabel('Peran').selectOption('fo'); await p.getByRole('button', { name: 'Buat akun' }).click(); await p.getByText('Serahkan data').waitFor();
    const sandiFo = await p.locator('dialog dd').nth(1).textContent(); await p.getByRole('button', { name: 'Sudah dicatat' }).click();

    // Foto contoh: kertas miring di atas meja gelap.
    const fotoKertas = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1500; c.height = 2000; const g = c.getContext('2d'); g.fillStyle = '#4a3a2c'; g.fillRect(0, 0, 1500, 2000);
      g.beginPath(); g.moveTo(260, 240); g.lineTo(1240, 320); g.lineTo(1330, 1730); g.lineTo(170, 1640); g.closePath(); g.fillStyle = '#f4f3ee'; g.fill(); g.fillStyle = '#333'; for (let i = 0; i < 22; i++) g.fillRect(360, 460 + i * 48, 480 + i * 37 % 300, 12); return c.toDataURL('image/png'); });
    require('fs').writeFileSync(`${folder}/foto-kertas.png`, Buffer.from(fotoKertas.split(',')[1], 'base64'));

    // SK besar diunggah per potongan dan diambil kembali utuh.
    await p.getByRole('link', { name: 'Buat nomor' }).click(); await p.locator('.kode button', { hasText: '420SK' }).click(); await p.getByLabel('Tentang').fill('Panitia ujian'); await p.getByRole('button', { name: 'Buat nomor', exact: true }).click(); await p.locator('.hasil').waitFor();
    const isiSk = Buffer.concat([Buffer.from('%PDF-1.4\n'), require('crypto').randomBytes(5e6)]);
    await p.getByRole('link', { name: 'Surat keluar' }).click(); await p.getByLabel('Cari surat').fill(''); await p.waitForTimeout(700); await p.getByLabel('Kode surat').selectOption('420SK'); await p.getByText('1 surat, halaman').waitFor(); await p.locator('tbody tr').first().click();
    await p.getByRole('button', { name: 'Unggah berkas' }).click(); await p.getByRole('button', { name: 'Unggah berkas' }).click(); await p.getByText('Pilih PDF atau foto').waitFor();
    await p.getByLabel('Scan surat').setInputFiles({ name: 'sk.pdf', mimeType: 'application/pdf', buffer: isiSk }); await foto('10-berkas-sk'); await p.getByRole('button', { name: 'Unggah berkas' }).click(); await p.getByText('Ada berkas', { exact: true }).waitFor();
    await p.locator('tbody tr').first().click(); await p.getByRole('button', { name: 'Ambil berkas' }).click(); await p.getByRole('link', { name: 'Buka berkas' }).waitFor(); await foto('11-berkas-sk');
    const [sk] = await Promise.all([p.waitForEvent('download'), p.getByRole('link', { name: 'Unduh' }).click()]); assert.ok(require('fs').readFileSync(await sk.path()).equals(isiSk)); await p.getByRole('button', { name: 'Tutup' }).click();
    await p.getByLabel('Berkas', { exact: true }).selectOption('berkas'); await p.getByText('Tidak ada surat yang cocok').waitFor(); await p.getByLabel('Kode surat').selectOption(''); await p.getByText('2 surat, halaman').waitFor(); await foto('12-belum-berkas');
    await p.getByRole('link', { name: 'Pengaturan' }).click(); await p.getByRole('link', { name: 'Buku dan berkas' }).click(); await p.getByText('Penyimpanan Google terpakai').waitFor(); await p.getByText('1 tersimpan').waitFor();

    // Front office di HP: catat surat dengan dua foto, lalu disposisi menyusul.
    const f = await (await b.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true, acceptDownloads: true })).newPage(); f.on('pageerror', e => galat.push(e.message));
    await f.goto('http://localhost:8080'); await f.getByLabel('Username').fill('depan'); await f.getByLabel('Password', { exact: true }).fill(sandiFo); await f.getByRole('button', { name: 'Masuk' }).click();
    await f.getByLabel('Password lama').fill(sandiFo); await f.getByLabel('Password baru', { exact: false }).first().fill('depan-uji-22'); await f.getByLabel('Ulangi').fill('depan-uji-22'); await f.getByRole('button', { name: 'Simpan password' }).click();
    await f.getByRole('link', { name: 'Surat masuk' }).click(); await f.getByText('Belum ada surat').waitFor(); assert.equal(await f.getByRole('link').count(), 6);
    const catat = async (nomor, asal, perihal) => { await f.getByLabel('Tanggal surat').fill('2027-01-04'); await f.getByLabel('Nomor surat').fill(nomor); await f.getByLabel('Asal surat').fill(asal); await f.getByLabel('Perihal').fill(perihal); };
    await f.getByRole('button', { name: 'Catat surat masuk' }).click(); await catat('000/12/SETDA/2027', 'Sekretariat Daerah', 'Undangan rapat koordinasi awal tahun');
    await foto('fo1-catat', f); await f.locator('dialog').evaluate(d => d.scrollTo(0, 9999)); await foto('fo2-disposisi', f);
    await f.getByLabel('Scan surat').setInputFiles([`${folder}/foto-kertas.png`, `${folder}/3-hasil.png`]); await f.locator('.halaman-foto li').nth(1).waitFor();
    await f.locator('.halaman-foto li').first().scrollIntoViewIfNeeded(); await foto('fo2a-foto', f);
    const rasio = await f.locator('.halaman-foto canvas').first().evaluate(c => c.width / c.height); assert.ok(rasio > 0.79 && rasio < 0.86, 'kertas terpotong sesuai tepinya, rasio ' + rasio);
    await f.getByRole('button', { name: 'Atur tepi halaman 1' }).click(); await f.locator('.scanic-handle').nth(3).waitFor(); await foto('fo2b-tepi', f);
    const titik = await f.locator('.scanic-handle').first().boundingBox(); await f.mouse.move(titik.x + 10, titik.y + 10); await f.mouse.down(); await f.mouse.move(titik.x + 40, titik.y + 60, { steps: 8 }); await foto('fo2c-geser', f); await f.mouse.up();
    await f.getByRole('button', { name: 'Pakai tepi ini' }).click(); await f.getByRole('button', { name: 'Atur tepi halaman 1' }).waitFor();
    await f.getByRole('button', { name: 'Simpan surat masuk' }).click(); await f.locator('dialog output', { hasText: /^01$/ }).waitFor(); await foto('fo3-nomor', f);
    assert.equal(await f.locator('dialog .galat').count(), 0);
    await f.getByRole('button', { name: 'Catat surat lain' }).click(); await catat('', 'Orang tua siswa', 'Permohonan izin penelitian'); await f.getByRole('button', { name: 'Simpan surat masuk' }).click(); await f.locator('dialog output', { hasText: /^02$/ }).waitFor(); await f.getByRole('button', { name: 'Selesai' }).click();
    await f.locator('tbody tr').nth(1).click(); await f.getByRole('button', { name: 'Isi disposisi' }).click(); await f.getByLabel('Kabid SD').check(); await f.getByLabel('Penerima lain').fill('Budi'); await f.getByRole('button', { name: 'Simpan disposisi' }).click();
    await f.getByText('Kabid SD; Budi').waitFor(); await foto('fo4-daftar', f);
    await f.getByLabel('Kelengkapan').selectOption('disposisi'); await f.getByText('1 surat, halaman').waitFor(); await f.getByLabel('Kelengkapan').selectOption(''); await f.getByText('2 surat, halaman').waitFor();
    await f.locator('tbody tr').nth(1).click(); await f.getByRole('button', { name: 'Ambil berkas' }).click(); await f.getByRole('link', { name: 'Buka berkas' }).waitFor(); await foto('fo5-rincian', f);
    const [unduhan] = await Promise.all([f.waitForEvent('download'), f.getByRole('link', { name: 'Unduh' }).click()]); await unduhan.saveAs(`${folder}/scan.pdf`);

    await p.getByRole('link', { name: 'Surat masuk' }).click(); await p.locator('tbody tr').nth(1).waitFor(); await foto('9-surat-masuk');

    // Super admin mengubah riwayat tahun lalu.
    await p.getByRole('button', { name: 'Keluar' }).click(); await p.getByLabel('Username').fill('disdik@amd.udin'); await p.getByLabel('Password', { exact: true }).fill('sandi-uji-1'); await p.getByRole('button', { name: 'Masuk' }).click(); await p.locator('.rangka').waitFor();
    await p.getByRole('link', { name: 'Surat keluar' }).click(); await p.getByRole('heading', { name: 'Surat keluar' }).waitFor(); await p.getByLabel('Tahun', { exact: true }).selectOption('2026'); await p.getByLabel('Kode surat').selectOption('090'); await p.getByText('45 surat, halaman').waitFor();
    await p.locator('tbody tr').first().click(); await p.getByRole('button', { name: 'Ubah isi' }).click(); await p.getByLabel('Yang ditugaskan').waitFor(); await foto('13-ubah-tahun-lalu');
    await p.getByLabel('Yang ditugaskan').fill('Pegawai Benar'); await p.getByRole('button', { name: 'Simpan perubahan' }).click(); await p.getByRole('cell', { name: 'Pegawai Benar' }).waitFor();

    // Nomor halaman per sepuluh dan jumlah baris.
    await p.getByLabel('Kode surat').selectOption(''); await p.getByText('445 surat, halaman 1 dari 18').waitFor(); assert.equal(await p.locator('tbody tr').count(), 25);
    const angka = () => p.locator('.angka button').allTextContents();
    assert.deepEqual([(await angka()).join(), await p.getByRole('button', { name: 'Mundur' }).isDisabled()], ['1,2,3,4,5,6,7,8,9,10', true]); await p.locator('.halaman').scrollIntoViewIfNeeded(); await foto('14-halaman');
    await p.getByRole('button', { name: 'Halaman 10', exact: true }).click(); await p.getByText('halaman 10 dari 18').waitFor(); await p.getByRole('button', { name: 'Maju' }).click(); await p.getByText('halaman 11 dari 18').waitFor(); assert.equal((await angka()).join(), '11,12,13,14,15,16,17,18');
    await p.getByRole('button', { name: 'Sepuluh halaman sebelumnya' }).click(); await p.getByText('halaman 1 dari 18').waitFor(); await p.getByRole('button', { name: 'Sepuluh halaman berikutnya' }).click(); await p.getByText('halaman 11 dari 18').waitFor();
    await p.getByLabel('Lihat').selectOption('100'); await p.getByText('halaman 1 dari 5').waitFor(); assert.equal(await p.locator('tbody tr').count(), 100); await p.getByLabel('Lihat').selectOption('25');
    await p.getByLabel('Tahun', { exact: true }).selectOption('2027');


    const hp = await b.newContext({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });
    const q = await hp.newPage(); q.on('pageerror', e => galat.push(e.message));
    await q.goto('http://localhost:8080'); await q.getByLabel('Username').fill('tamu'); await q.getByLabel('Password', { exact: true }).fill(sandi); await q.waitForTimeout(1500); await foto('hp1-masuk', q);
    await q.getByRole('button', { name: 'Masuk' }).click();
    await q.getByLabel('Password lama').fill(sandi); await q.getByLabel('Password baru', { exact: false }).first().fill('tamu-uji-22'); await q.getByLabel('Ulangi').fill('tamu-uji-22'); await q.getByRole('button', { name: 'Simpan password' }).click();
    await q.locator('tbody tr').nth(2).waitFor(); await foto('hp2-tamu', q);
    assert.equal(await q.getByRole('link').count(), 4);
    await q.locator('tbody tr').nth(1).click(); assert.equal(await q.getByRole('button', { name: 'Ubah isi' }).count(), 0);
    await q.getByRole('button', { name: 'Tutup' }).click(); await q.getByRole('button', { name: 'Keluar' }).click();
    await q.getByLabel('Username').fill('subag.umum'); await q.getByLabel('Password', { exact: true }).fill('sandi-uji-1'); await q.getByRole('button', { name: 'Masuk' }).click();
    await q.getByRole('link', { name: 'Buat nomor' }).click(); await q.locator('.baru li').first().waitFor(); await foto('hp3-kode', q);
    await q.locator('.kode button', { hasText: '090' }).click(); await foto('hp4-perjadin', q);
    await q.getByRole('link', { name: 'Surat keluar' }).click(); await q.getByLabel('Tahun', { exact: true }).selectOption('2026'); await q.getByText('halaman 1 dari 18').waitFor(); await q.locator('.nomor-halaman').scrollIntoViewIfNeeded(); await q.mouse.wheel(0, 400); await foto('hp8-halaman', q);
    for (const lebar of [320, 375, 768, 1024]) for (const hal of ['buat', 'surat', 'masuk', 'cuti', 'buku', 'atur', 'atur=pegawai', 'atur=kode', 'tulis', 'atur=naskah', 'atur=kop', 'atur=profil', 'atur=buku', 'atur=disposisi', 'atur=libur', 'atur=catatan', 'cek=2026.850.x']) {
      await q.setViewportSize({ width: lebar, height: 740 }); await q.evaluate(x => { location.hash = x; }, hal); await q.waitForTimeout(150);
      assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${hal} melebar di ${lebar}`);
    }
    await q.setViewportSize({ width: 375, height: 740 }); await q.evaluate(() => { location.hash = 'buku'; }); await q.getByText('masih berjalan').waitFor(); await foto('hp7-buku', q);
    await p.evaluate(() => { window.print = () => { window.sudahCetak = true; }; });
    await p.getByRole('link', { name: 'Buku rekap' }).click(); await p.getByLabel('Tahun buku').selectOption('2026'); await p.getByText('terkunci sejak').waitFor();
    await p.getByRole('button', { name: 'Cetak seluruh buku' }).click(); await p.waitForFunction(() => window.sudahCetak);
    assert.deepEqual(await p.evaluate(() => [document.querySelectorAll('#cetak .kop').length, document.querySelectorAll('#cetak .akhir svg').length, document.querySelectorAll('#cetak tbody tr').length]), [3, 3, 449]);
    await p.pdf({ path: `${folder}/buku.pdf`, preferCSSPageSize: true });
    const qr = await p.evaluate(async () => tautCek(2026, (await minta('buku.isi', { tahun: 2026, kode: '850' })).bagian[0]));
    await p.evaluate(x => { location.href = x; }, qr); await p.getByText('Cetakan ini asli').waitFor();
    await p.evaluate(x => { location.href = x + 'x'; }, qr); await p.getByText('Tidak cocok dengan data').waitFor();
    await q.evaluate(() => { location.hash = 'atur'; }); await q.getByRole('heading', { name: 'Pengaturan' }).waitFor(); await foto('hp5-atur', q); await q.getByRole('link', { name: 'Hari libur' }).click(); await q.getByRole('button', { name: 'Atur di kalender' }).click(); await foto('hp6-kalender', q);
    // Pelepasan berkas: jawaban server ditiru karena tahun contoh belum cukup lama.
    await p.evaluate(() => { const asli = minta; window.minta = (k, d, b) => k === 'berkas.ringkas' ? Promise.resolve({ terpakai: 9e9, batas: 16106127360, tahun: [{ tahun: 2025, ada: 1234, dilepas: 0, boleh: true, folder: [['Surat keluar', 'https://drive.google.com/drive/folders/x'], ['Surat masuk', 'https://drive.google.com/drive/folders/y']] }] })
      : k === 'berkas.lepas' ? (window.dilepas = d, Promise.resolve({})) : asli(k, d, b); location.hash = 'atur=buku'; });
    await p.getByRole('button', { name: 'Unduh dan lepas' }).click(); await foto('13-lepas'); await p.getByLabel('Salinan berkas').check(); await p.getByLabel('Ketik 2025').fill('2025'); await p.getByRole('button', { name: 'Lepas berkas' }).click();
    await p.waitForFunction(() => window.dilepas); assert.deepEqual(await p.evaluate(() => window.dilepas), { tahun: 2025, ketik: '2025', tersimpan: true });
    assert.deepEqual(galat, []);
    console.log('Uji tampilan lulus');
  } catch (e) { for (const c of b.contexts()) for (const x of c.pages()) await x.screenshot({ path: `${folder}/gagal.png` }); throw e; }
  finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
