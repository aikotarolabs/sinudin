# Desain SINUDIN

**Gagasan:** dua benda yang dikenal di kantor dan di Solok Selatan. Songket Minang (benang kuning di atas kain biru lembut) menjadi bahan visual, dan stempel nomor otomatis menjadi gerak utama: angka berputar lalu berhenti di nomor surat.

**Warna** (di `docs/style.css`): kain `#e4eaf6`, dasar `#f3f6fb`, biru dinas `#35507f`, tinta `#1c2842`, kuning benang `#f5c842`. Kuning hanya untuk pilihan aktif, hasil nomor, dan benang songket.

**Huruf:** Public Sans, disimpan di `docs/vendor`.

**Motif:** `docs/tenun.js` menggambar pucuk rebung dan saik galamai sel demi sel. Dipakai di halaman masuk, kaki menu, dan kartu hasil. Jangan dipakai di belakang teks atau tabel.

**Bahan timbul:** permukaan sewarna dasar `#e9eef8`, terangkat oleh bayangan ganda (`--timbul`), dan cekung saat ditekan (`--cekung`). Dipakai untuk tombol, ubin kode, dan wadah tabel. Isian tetap bergaris tepi agar batasnya jelas.

**Dari referensi pemilik:** ubin ikon berlidah map dan bilah bawah HP dengan tombol terangkat, halaman buku agenda berspiral untuk "Baru dibuat", dan tepi kertas sobek di halaman masuk.

**Gerak:**
- Utama: roda angka saat nomor terbit, sekitar 1 detik.
- Kesinambungan: kode yang dipilih berpindah menjadi judul formulir, dan penanda menu bergeser ke halaman aktif.
- Kilau songket mengikuti kursor hanya di halaman masuk.
- `prefers-reduced-motion` mematikan semua perpindahan. Tidak ada gerak yang menunda pekerjaan.

**Halaman masuk:** ilustrasi `docs/gambar/masuk.webp` (Menara Songket dan Gunung Kerinci). Langit pada gambar transparan; songket 50% memenuhi langit di belakang gunung dan menara, hanya memudar di sekitar logo; di HP disembunyikan.

**Sampul buku rekap:** sewarna halaman masuk (songket vektor, gunung, menara, tepi sobek), memenuhi A4 tanpa tepi putih. Judul dan tahun di pita kuning selebar kertas; isi mulai 2,5 cm dari kiri karena tepi itu dijilid.

**Logo SINUDIN:** di web memakai `docs/gambar/sinudin.webp` (bergerak, 3 detik, latar transparan); `sinudin.png` menjadi pengganti diam bila perangkat meminta gerakan dikurangi. Ikon tab dan ikon instal memakai `ikon.png`: 1:1, latar putih, aman bila dipotong bulat.
