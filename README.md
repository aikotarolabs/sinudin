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
5. Aktifkan GitHub Pages dari folder `docs`, buka situsnya, lalu buat akun super admin (`amd.udin`) dengan kode pemasangan. Akun `subag.umum` dan `pelayanan` ikut dibuat; password sementaranya tampil sekali. Pada pemasangan lama, `siapkan` mengangkat akun pertama menjadi super admin.

Saat memperbarui server, pilih Kelola deployment, Edit, Versi baru, agar alamatnya tidak berubah. Jika tab atau folder baru ditambahkan di `siapkan`, jalankan lagi fungsinya; data yang ada tidak berubah.

## Memasang OPD baru

Satu OPD, satu akun Google resmi, satu pasang server. Situsnya tetap satu.

1. Masuk ke script.google.com dengan akun Google OPD itu. Buat proyek "SINUDIN", isi dengan `server/Kode.js` dan `server/appsscript.json`. Jangan pasang `Sumber.gs` (hanya milik Disdik).
2. Jalankan `siapkan`, izinkan aksesnya, catat kode pemasangan di log.
3. Deploy sebagai aplikasi web: dijalankan sebagai pemilik, dapat diakses siapa saja. Salin alamatnya.
4. Di `docs/config.js`, tambahkan satu baris pada `SINUDIN_OPD`, misalnya `dinkes: 'https://script.google.com/macros/s/.../exec',` (huruf kecil, menjadi awalan akun, tidak boleh diganti setelah dipakai karena ikut tercetak di QR).
5. Buka `https://sinudin.pages.dev/?opd=dinkes`, buat akun super admin `amd.udin` (password sama dengan OPD lain, agar sekali masuk berlaku untuk semua) beserta nama OPD, singkatan nomor, dan hari kerja. Catat password sementara `dinkes@subag.umum` dan `dinkes@pelayanan` yang tampil sesudahnya.
6. Di Pengaturan, periksa Kode surat, Disposisi, Hari libur, Data pegawai, dan kop (Buku dan berkas). Bila pindah di tengah tahun, isi "Lanjutkan nomor lama" di Profil OPD dengan akun `subag.umum` sebelum membuat nomor. Salah isi bisa dihapus selama kodenya belum punya nomor.

Setiap `server/Kode.js` berubah, salin ke proyek tiap OPD dan buat versi baru.

## Akun

Selain super admin, semua akun masuk dengan `opd@bidang`, misalnya `disdik@sekretariat` atau `dinkes@umum`. Bagian sebelum `@` memilih server dari `SINUDIN_OPD`, bagian sesudahnya nama akun di tab "Akun". Untuk akun per orang dalam satu bidang, pakai titik: `disdik@sekretariat.budi`.

| Akun | Peran | Tugas |
| --- | --- | --- |
| `amd.udin` | Super admin semua OPD | Masuk tanpa awalan OPD, sekali untuk semua OPD. Halaman "Semua OPD" menampilkan jumlah surat tiap OPD dan membuka datanya. Mengatur semua pengaturan, akun admin, lambang negara, dan mengoreksi surat tahun mana pun. Tidak membuat nomor atau mencatat surat masuk |
| `opd@subag.umum` | Admin dinas | Pengaturan OPD, akun bidang, nomor surat keluar, dan surat masuk. Hanya akun ini yang menghapus pegawai dan mengisi atau menghapus nomor lama |
| `opd@pelayanan` | Operator pelayanan | Nomor surat keluar dan surat masuk |
| `opd@namabidang` | Operator bidang | Nomor surat keluar |

Tiga akun pertama adalah akun baku (`AKUN_BAKU`): perannya tetap dan namanya tidak bisa diganti. Membuat atau mengganti nama akun menjadi `subag.umum` ikut membuat `pelayanan` bila belum ada. Akun lain bisa dihapus lewat Pengaturan, Akun, Hapus; surat yang pernah dibuatnya tetap ada.

Akun lama Disdik tetap bisa masuk dengan nama lama, dengan atau tanpa `disdik@`. Namanya diganti satu per satu di Pengaturan, Akun, Edit; akun sendiri lewat "Ganti username". Akun mendapat password baru karena password terikat pada username. Akun lama dinonaktifkan, dan suratnya tetap bisa dikoreksi dari akun baru. Nomor dan QR tidak berubah. Khusus super admin, akun lamanya dan catatan pergantiannya dihapus saat `siapkan` dijalankan.

## Buat Surat

Menu "Buat Surat": pilih jenis naskah, isi formulir, lalu nomor terbit dari buku yang sama dengan "Buat nomor". Surat yang baru diberi nomor juga bisa ditulis menyusul dari rinciannya.

- 28 format bawaan mengikuti Lampiran Permendagri 1/2023 dan ada di `docs/naskah-bawaan.js`. Admin mengubah, menyembunyikan, atau menambah format di Pengaturan, Template surat, tanpa mengubah kode. Perubahan tiap OPD tersimpan di tab "Template" Sheet-nya sendiri.
- Nota Dinas tidak dicentang secara bawaan karena tidak dipakai lagi di Solok Selatan. Centang "Pakai" di Template surat untuk memunculkannya.
- Memo, lembar disposisi, laporan, notula, dan format lain tanpa nomor hanya dicetak, tidak disimpan.
- Tiap surat menyimpan salinan template, kop, dan penandatangannya (tab "Naskah"), jadi surat lama tidak ikut berubah.
- Surat bersifat Terbatas, Rahasia, dan Sangat Rahasia hanya bisa dibuka pembuatnya dan admin.
- Pengaturan, Kop dan penandatangan: logo, lambang negara untuk kop kepala daerah, dan daftar pejabat. Lambang negara sudah terpasang (`docs/gambar/garuda.png`) dan hanya bisa diganti super admin. Kop Sekretariat Daerah dipilih per template (`KOP_SETDA` di `docs/naskah.js`).
- Pengaturan, Profil OPD: pola nomor, misalnya `{kode}/{urut:3}/{akhiran}/{opd}/{bulan}/{tahun}`, tempat, dan nama kepala daerah. Pola baru hanya berlaku untuk nomor berikutnya.

Server lama tetap melayani situs baru; menu ini muncul setelah `server/Kode.js` baru disalin, `siapkan` dijalankan, dan versi baru dibuat.

## Riwayat dan buku rekap

- Alamat Sheet lama ditulis di berkas kedua proyek Apps Script, `Sumber.gs`, dan tidak disimpan di repo ini. Isinya `SUMBER = { 2025: { '420': ['id Sheet', 'nama tab'] } }` dan `SUMBER_MASUK = { 2026: ['id Sheet nomor urut', 'id Sheet arsip'] }`.
- `imporRiwayat` menyalin tahun yang belum final. Tahun berjalan menjadi data sementara yang ditimpa setiap dini hari; hanya super admin yang bisa mengoreksinya di SINUDIN, dan koreksinya dipertahankan. Bila satu nomor saja tidak berurutan, tahun itu tidak ditulis sama sekali. Fungsi ini juga berjalan setiap dini hari, jadi riwayat 2026 difinalkan sendiri pada 1 Januari 2027.
- `berkasLama` menyalin scan surat keluar dari sistem lama ke folder SINUDIN (`SUMBER_BERKAS = { 2026: { '420': 'id Sheet arsip' } }`) dan menautkannya ke nomor surat setelah riwayat tahunnya diimpor. Berjalan setiap dini hari dan melanjutkan sisanya sendiri.
- `hapusUji` menghapus buku masa uji beserta berkasnya, setelah membuat cadangan.
- Buku rekap dicetak dari menu Buku rekap. Cetak buku resmi dari https://sinudin.pages.dev, karena QR memuat alamat situs yang dibuka saat mencetak. QR hanya terbit untuk buku yang terkunci, dan tidak cocok lagi bila data berubah setelah dicetak.

## Pegawai dan sisa cuti

- Data pegawai ada di tab "Pegawai", dikenali lewat NIP. Admin memperbaruinya di Pengaturan, Data pegawai, dari berkas Daftar Urut Kepangkatan (.xlsx) SIMPEG. Pegawai yang tidak ada lagi dinonaktifkan, bukan dihapus. Tombol Hapus hanya untuk data salah masuk yang belum punya catatan cuti. Jangan menaruh data pegawai di repo ini.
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
node uji/naskah.js /tmp      # tulis surat, template, dan akun di browser
node uji/lokal.js             # coba sendiri di http://localhost:8080
```

Sampai 31 Desember 2026 aplikasi berjalan dalam masa uji. Nomornya berawalan `UJI-` dan bukunya terpisah.
