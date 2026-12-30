// Uji tulis surat di browser: node uji/naskah.js <folder hasil>. Mengisi semua template bawaan, mencetak PDF, lalu mengubah pengaturan dan akun.
const { chromium } = require('playwright'), { spawn } = require('child_process'), assert = require('assert');
const folder = process.argv[2] || '.';
(async () => {
  const srv = spawn('node', [__dirname + '/lokal.js'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, SEKARANG: '2027-01-05T02:00:00Z' } });
  const kode = await new Promise(r => srv.stdout.on('data', d => r(/: (\w{12})/.exec(d)[1])));
  const b = await chromium.launch();
  try {
    const p = await (await b.newContext({ viewport: { width: 1360, height: 900 } })).newPage(), galat = [];
    p.on('console', m => m.type() === 'error' && galat.push(m.text())); p.on('pageerror', e => galat.push(e.message));
    await p.addInitScript(() => { window.print = () => { window.dicetak = (window.dicetak || 0) + 1; }; });
    const foto = async n => { await p.waitForTimeout(500); await p.screenshot({ path: `${folder}/${n}.png` }); };
    const klik = (nama, i = 0) => p.getByRole('button', { name: nama, exact: true }).nth(i).click();
    await p.goto('http://localhost:8080');
    for (const [l, v] of [['Kode pemasangan', kode], ['Username', 'admin.sinudin'], ['Password', 'sandi-uji-1'], ['Nama OPD', 'Dinas Pendidikan'], ['Singkatan di nomor surat', 'DISDIK']]) await p.getByLabel(l).fill(v);
    await p.getByLabel('Nama', { exact: true }).fill('Admin Uji'); await p.getByLabel('Hari kerja').selectOption('ya'); await klik('Buat akun'); await p.getByText('Belum ada surat').waitFor();

    await p.goto('http://localhost:8080/#atur=kop'); await klik('Tambah penandatangan');
    await p.getByLabel('Jabatan').fill('a.n. Kepala Dinas Pendidikan\nSekretaris'); await p.getByLabel('Nama dan gelar').fill('Contoh Pejabat, S.Pd., M.M.'); await p.getByLabel('Pangkat/golongan').fill('Pembina Tingkat I'); await p.locator('dialog [name=nip]').fill('197001011995011001');
    await klik('Simpan'); await p.getByRole('cell', { name: 'Sekretaris' }).waitFor(); await foto('n1-kop');

    // Setiap template: isi semua isian wajib, simpan, cetak.
    const semua = await p.evaluate(() => TEMPLATE_BAWAAN.map(t => ({ id: t.id, nama: t.nama, nomor: butuhNomor(t) })));
    assert.equal(semua.length, 28);
    await p.goto('http://localhost:8080/#buat=tulis'); await foto('n2-jenis');
    let terbit = 0;
    for (const t of semua) {
      await p.locator('.jenis-naskah button', { has: p.getByText(t.nama, { exact: true }) }).click();
      await p.locator('.tulis form').waitFor();
      if (t.nomor && !await p.locator('[name=kode]').inputValue()) await p.locator('[name=kode]').selectOption('420');
      await p.locator('[name=_ttd]').selectOption({ index: 1 }).catch(() => {});
      await p.evaluate(() => {
        const isi = (el, v) => { el.value = v; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };
        document.querySelectorAll('.tulis form :is(input, textarea, select)').forEach(el => {
          if (el.value || el.type === 'checkbox') return;
          const label = el.closest('.isian')?.querySelector('span').textContent || el.placeholder;
          if (el.tagName === 'SELECT') isi(el, el.options[1].value);
          else if (el.type === 'date') isi(el, '2027-01-12');
          else if (el.rows === 5) isi(el, 'Sehubungan dengan pelaksanaan kegiatan pembinaan satuan pendidikan di Kabupaten Solok Selatan, disampaikan hal-hal sebagai berikut.\n1. Peserta membawa kelengkapan masing-masing.\n2. Kegiatan dimulai tepat waktu.\nDemikian disampaikan <img src=x onerror=alert(1)> {{nomor}}.');
          else if (el.tagName === 'TEXTAREA') isi(el, `${label} pertama\n${label} kedua yang agak panjang supaya terlihat bagaimana barisnya menyambung ke bawah`);
          else isi(el, /NIP/.test(label) ? '198501012010012001' : label.replace(' (boleh kosong)', '') + ' contoh');
        });
      });
      await p.waitForTimeout(80);
      assert.ok(await p.locator('.pratinjau .naskah').first().isVisible(), t.nama);
      const tombol = p.locator('.tulis form button[type=submit]');
      await tombol.click();
      if (t.nomor) { await p.locator('.hasil output').waitFor(); terbit++; await klik('Cetak atau simpan PDF'); }
      await p.waitForFunction(n => window.dicetak === n, semua.indexOf(t) + 1);
      assert.equal(await p.locator('#cetak img[src=x]').count(), 0); assert.equal(await p.locator('#cetak .belum').count(), 0, t.nama + ': isian wajib masih kosong');
      await p.pdf({ path: `${folder}/${t.id}.pdf`, preferCSSPageSize: true, printBackground: true });
      await p.evaluate(() => dispatchEvent(new Event('afterprint')));
      if (t.id === 'surat-dinas') await foto('n3-hasil');
      if (t.nomor) await klik('Tulis surat lain'); else { await p.reload(); await p.locator('.jenis-naskah').first().waitFor(); await p.evaluate(() => { window.dicetak = 0; }); await p.evaluate(n => { window.dicetak = n; }, semua.indexOf(t) + 1); }
    }

    // Isian yang belum selesai bertahan setelah halaman dimuat ulang.
    await p.locator('.jenis-naskah button', { hasText: 'Nota Dinas' }).click(); await p.getByLabel('Hal', { exact: true }).fill('Draf nota'); await p.reload();
    await p.locator('.jenis-naskah button', { hasText: 'Nota Dinas' }).click(); assert.equal(await p.getByLabel('Hal', { exact: true }).inputValue(), 'Draf nota'); await klik('Kosongkan'); assert.equal(await p.getByLabel('Hal', { exact: true }).inputValue(), '');

    // Terhubung ke daftar surat: ubah isi, nomor tetap.
    await p.getByRole('link', { name: 'Surat keluar' }).click(); await p.getByText(`${terbit} surat, halaman`).waitFor(); await p.getByLabel('Cari surat').fill('Hal contoh'); await p.waitForTimeout(900);
    const baris = p.locator('tbody tr', { has: p.getByRole('cell', { name: 'Hal contoh', exact: true }) }).last();
    await baris.click(); await klik('Lihat dan cetak surat'); await p.locator('dialog .naskah').waitFor(); await foto('n4-lihat'); await klik('Tutup');
    await baris.click(); const nomor = await p.locator('dialog h2').textContent(); await klik('Ubah surat'); await p.getByLabel('Hal', { exact: true }).fill('Hal yang diubah'); await foto('n5-ubah'); await klik('Simpan surat');
    await p.locator('.hasil output').waitFor(); assert.equal(await p.locator('.hasil output').getAttribute('aria-label'), nomor);
    await p.getByRole('link', { name: 'Surat keluar' }).click(); await p.getByLabel('Cari surat').fill('Hal yang diubah'); await p.getByText('1 surat, halaman').waitFor();

    // Nomor saja, lalu suratnya ditulis menyusul.
    await p.getByRole('link', { name: 'Buat nomor' }).click(); await p.locator('.kode button', { hasText: '800' }).first().click(); await p.getByLabel('Penerima').fill('BKPSDM'); await p.getByLabel('Perihal').fill('Menyusul'); await klik('Buat nomor'); await p.locator('.hasil').waitFor();
    await p.getByRole('link', { name: 'Surat keluar' }).click(); await p.getByLabel('Cari surat').fill('Menyusul'); await p.getByRole('cell', { name: 'Menyusul', exact: true }).click(); await klik('Tulis suratnya'); await p.getByText('Pilih jenis naskah untuk nomor 800/').waitFor();

    // Admin menambah isian dan template tanpa mengubah kode.
    await p.goto('http://localhost:8080/#atur=naskah'); await p.locator('tr', { hasText: 'Surat Keterangan' }).getByRole('button', { name: 'Ubah' }).click(); await foto('n6-template');
    await klik('Tambah isian'); await p.getByLabel('Label').last().fill('Keperluan surat'); await p.getByLabel('Label').last().blur(); await p.getByText('Dipanggil {{keperluan_surat}}').waitFor();
    await p.locator('.sandi-naskah').click(); await p.keyboard.press('Control+End'); await klik('{{keperluan_surat}}'); await p.locator('.pratinjau').getByText('Contoh keperluan surat').waitFor();
    await klik('Simpan template'); await p.getByText('Sudah diubah').waitFor();
    await p.locator('tr', { hasText: 'Radiogram' }).getByRole('button', { name: 'Sembunyikan' }).click(); await p.getByText('Disembunyikan').waitFor();
    await klik('Buat template'); await p.getByLabel('Nama template').fill('Surat Contoh'); await klik('Simpan template'); await p.getByText('{{isi}} belum ada').waitFor();
    await klik('Tambah isian'); await p.getByLabel('Label').last().fill('Isi'); await p.getByLabel('Label').last().blur(); await klik('Simpan template'); await p.getByText('Buatan sendiri').waitFor();
    await p.goto('http://localhost:8080/#buat=tulis'); await p.locator('.jenis-naskah button', { hasText: 'Surat Contoh' }).waitFor(); assert.equal(await p.locator('.jenis-naskah button', { hasText: 'Radiogram' }).count(), 0);
    await p.locator('.jenis-naskah button', { hasText: 'Surat Keterangan' }).click(); await p.getByLabel('Keperluan surat').waitFor();

    // Pola nomor.
    await p.goto('http://localhost:8080/#atur=profil'); await p.getByLabel('Pola nomor surat').fill('{kode}/{urut:3}/{akhiran}/{opd}/{bulan}/{tahun}'); await p.getByText('420/007/DISDIK/III/2027').waitFor(); await foto('n7-profil');

    // Akun lama masuk tanpa awalan dan dengan awalan, lalu pindah ke nama bidang.
    const masuk = async (u, s) => { await klik('Keluar'); await p.getByLabel('Username').fill(u); await p.locator('#app [name=sandi]').fill(s); await klik('Masuk'); };
    await masuk('admin.sinudin', 'sandi-uji-1'); await p.locator('.rangka').waitFor(); await masuk('disdik@admin.sinudin', 'sandi-uji-1'); await p.locator('.rangka').waitFor();
    await p.goto('http://localhost:8080/#atur=akun'); await klik('Pindah ke nama bidang'); await p.getByLabel('Bidang').fill('pengelola'); await p.getByLabel('Password baru').fill('sandi-uji-2'); await foto('n8-pindah'); await klik('Pindahkan akun'); await p.getByText('Akun Anda sekarang disdik@pengelola').waitFor(); await foto('n9-akun');
    await masuk('admin.sinudin', 'sandi-uji-1'); await p.getByText('tidak aktif').waitFor();
    await p.getByLabel('Username').fill('dinkes@umum'); await p.locator('#app [name=sandi]').fill('x'); await klik('Masuk'); await p.getByText('OPD "dinkes" tidak dikenal').waitFor();
    await p.getByLabel('Username').fill('disdik@pengelola'); await p.locator('#app [name=sandi]').fill('sandi-uji-2'); await klik('Masuk'); await p.locator('.rangka').waitFor();

    // HP: tidak ada yang melebar keluar layar.
    await p.setViewportSize({ width: 375, height: 800 }); await p.goto('http://localhost:8080/#buat=tulis'); await p.locator('.jenis-naskah button', { hasText: 'Surat Tugas' }).click(); await p.waitForTimeout(400);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'melebar di HP'); await foto('n10-hp');
    assert.deepEqual(galat, []);
    console.log(`Uji tulis surat lulus: 28 template, ${terbit} nomor`);
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
