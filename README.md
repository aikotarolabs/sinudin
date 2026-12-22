# SINUDIN

Sistem Numerasi Naskah Dinas, Dinas Pendidikan Kabupaten Solok Selatan.

- `docs/`: tampilan web, terbit otomatis dari `main` ke https://sinudin.pages.dev (Cloudflare Pages)
- `server/`: Google Apps Script. Data disimpan di satu Google Sheet, "SINUDIN - Data Pusat"
- `uji/`: pengujian dengan layanan Google tiruan

## Memasang

1. Buat proyek di script.google.com, lalu isi dengan `server/Kode.js` dan `server/appsscript.json`.
2. Jalankan fungsi `siapkan` dan izinkan aksesnya. Kode pemasangan tertulis di log eksekusi.
3. Deploy sebagai aplikasi web: dijalankan sebagai pemilik, dapat diakses siapa saja. Login tetap diperiksa di setiap permintaan.
4. Isi alamat aplikasi web di `docs/config.js`.
5. Aktifkan GitHub Pages dari folder `docs`, buka situsnya, lalu buat akun pertama (super admin) dengan kode pemasangan. Pada pemasangan lama, `siapkan` mengangkat akun pertama menjadi super admin.

Saat memperbarui server, pilih Kelola deployment, Edit, Versi baru, agar alamatnya tidak berubah. Jika tab atau folder baru ditambahkan di `siapkan`, jalankan lagi fungsinya; data yang ada tidak berubah.

## Riwayat dan buku rekap

- Alamat Sheet lama ditulis di berkas kedua proyek Apps Script, `Sumber.gs`, dan tidak disimpan di repo ini. Isinya `SUMBER = { 2025: { '420': ['id Sheet', 'nama tab'] } }` dan `SUMBER_MASUK = { 2026: ['id Sheet nomor urut', 'id Sheet arsip'] }`.
- `imporRiwayat` menyalin tahun yang belum final. Tahun berjalan menjadi data sementara yang ditimpa setiap dini hari; hanya super admin yang bisa mengoreksinya di SINUDIN, dan koreksinya dipertahankan. Bila satu nomor saja tidak berurutan, tahun itu tidak ditulis sama sekali. Fungsi ini juga berjalan setiap dini hari, jadi riwayat 2026 difinalkan sendiri pada 1 Januari 2027.
- `berkasLama` menyalin scan surat keluar dari sistem lama ke folder SINUDIN (`SUMBER_BERKAS = { 2026: { '420': 'id Sheet arsip' } }`) dan menautkannya ke nomor surat setelah riwayat tahunnya diimpor. Berjalan setiap dini hari dan melanjutkan sisanya sendiri.
- `hapusUji` menghapus buku masa uji beserta berkasnya, setelah membuat cadangan.
- Buku rekap dicetak dari menu Buku rekap. Cetak buku resmi dari https://sinudin.pages.dev, karena QR memuat alamat situs yang dibuka saat mencetak. QR hanya terbit untuk buku yang terkunci, dan tidak cocok lagi bila data berubah setelah dicetak.

## Pegawai dan sisa cuti

- Data pegawai ada di tab "Pegawai", dikenali lewat NIP. Admin memperbaruinya di Pengaturan, Data pegawai, dari berkas Daftar Urut Kepangkatan (.xlsx) SIMPEG. Pegawai yang tidak ada lagi dinonaktifkan, bukan dihapus. Jangan menaruh data pegawai di repo ini.
- Sisa cuti awal tahun diisi sekali per NIP per tahun di tab "Saldo Cuti" (selama masa uji "Uji Saldo Cuti"). Sisa saat ini selalu dihitung dari surat 850 yang aktif, tidak disimpan.
- Cuti tahunan diminta paling lambat H-7, tidak terencana paling lambat hari H. Keduanya bisa dikoreksi sebelum cuti dimulai.
- Dasar: Peraturan BKN 24/2017 (PNS) dan 7/2022 (PPPK): 12 hari kerja, sampai 18 dengan sisa tahun lalu, sampai 24 bila dua tahun tidak dipakai atau ditangguhkan. Lebih dari 12 wajib melampirkan bukti. H-7 mengikuti SIMPEG Solok Selatan.

## Berkas surat

- Scan disimpan di folder Drive "SINUDIN - Berkas Surat", dipisah per tahun dan kode. Surat biasa maksimal 1 MB, SK maksimal 100 MB (dikirim per potongan 2 MB lewat server).
- Foto dari HP dipotong sesuai tepi kertas di browser memakai Scanic 1.8.0 (MIT, `docs/vendor/scanic.js`).
- Berkas dua tahun ke belakang diunduh admin, lalu dilepas dari menu Pengaturan. Data suratnya tidak pernah dihapus.
- Berkas besar memakai Drive API, jadi manifes meminta izin `script.external_request` dan layanan lanjutan Drive. Setelah manifes berubah, jalankan `siapkan` sekali untuk memberi izin sebelum membuat versi baru.

## Menguji

```
node --test uji/*.test.js
node uji/tampilan.js /tmp     # alur lengkap di browser, perlu Playwright
node uji/lokal.js             # coba sendiri di http://localhost:8080
```

Sampai 31 Desember 2026 aplikasi berjalan dalam masa uji. Nomornya berawalan `UJI-` dan bukunya terpisah.
