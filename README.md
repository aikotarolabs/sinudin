# SINUDIN

Sistem Numerasi Naskah Dinas, Dinas Pendidikan Kabupaten Solok Selatan.

- `docs/`: tampilan web (GitHub Pages)
- `server/`: Google Apps Script. Data disimpan di satu Google Sheet, "SINUDIN - Data Pusat"
- `uji/`: pengujian dengan layanan Google tiruan

## Memasang

1. Buat proyek di script.google.com, lalu isi dengan `server/Kode.js` dan `server/appsscript.json`.
2. Jalankan fungsi `siapkan` dan izinkan aksesnya. Kode pemasangan tertulis di log eksekusi.
3. Deploy sebagai aplikasi web: dijalankan sebagai pemilik, dapat diakses siapa saja. Login tetap diperiksa di setiap permintaan.
4. Isi alamat aplikasi web di `docs/config.js`.
5. Aktifkan GitHub Pages dari folder `docs`, buka situsnya, lalu buat akun admin pertama dengan kode pemasangan.

Saat memperbarui server, pilih Kelola deployment, Edit, Versi baru, agar alamatnya tidak berubah. Jika tab atau folder baru ditambahkan di `siapkan`, jalankan lagi fungsinya; data yang ada tidak berubah.

## Riwayat dan buku rekap

- Alamat Sheet lama ditulis di berkas kedua proyek Apps Script, `Sumber.gs`, dan tidak disimpan di repo ini. Isinya `SUMBER = { 2025: { '420': ['id Sheet', 'nama tab'] } }` dan `SUMBER_MASUK = { 2026: ['id Sheet nomor urut', 'id Sheet arsip'] }`.
- `imporRiwayat` menyalin tahun yang sudah selesai dan belum pernah diimpor. Bila satu nomor saja tidak berurutan, tahun itu tidak ditulis sama sekali. Fungsi ini juga berjalan setiap dini hari, jadi riwayat 2026 masuk sendiri pada 1 Januari 2027.
- Buku rekap dicetak dari menu Buku rekap. QR hanya terbit untuk buku yang terkunci, dan tidak cocok lagi bila data berubah setelah dicetak.

## Menguji

```
node --test uji/*.test.js
node uji/tampilan.js /tmp     # alur lengkap di browser, perlu Playwright
node uji/lokal.js             # coba sendiri di http://localhost:8080
```

Sampai 31 Desember 2026 aplikasi berjalan dalam masa uji. Nomornya berawalan `UJI-` dan bukunya terpisah.
