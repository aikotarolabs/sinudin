'use strict';

// Daftar kode klasifikasi untuk pilihan di Pengaturan > Kode surat, disalin dari Sheet referensi "DB SURAT".
const KODE_BAKU = `000 Umum
010 Perawatan dan Pemeliharaan
020 Peralatan / Barang (Pengadaan, Distribusi, Pemeliharaan)
030 Kekayaan Daerah
040 Perpustakaan, Dokumentasi, Kearsipan, dan Sandi
050 Perencanaan
060 Organisasi / Ketatalaksanaan
070 Penelitian
080 Konferensi
090 Perjalanan Dinas
100 Pemerintahan
110 Pemerintahan Pusat
120 Pemerintahan Provinsi
130 Pemerintahan Kabupaten / Kota
140 Pemerintahan Nagari / Kelurahan / Desa
150 Legislatif MPR / DPR
160 DPRD Provinsi
170 DPRD Kabupaten / Kota
180 Hukum
190 Hubungan Luar Negeri
200 Politik
210 Kepartaian
220 Organisasi Kemasyarakatan
230 Organisasi Profesi dan Fungsional
240 Organisasi Kepegawaian
250 Organisasi Buruh, Tani, dan Nelayan
260 Organisasi Perempuan
270 Pemilihan Umum
300 Keamanan dan Ketertiban
310 Pertanahan
320 Kemiliteran
330 Keamanan
340 Pertahanan Sipil
350 Kejahatan
360 Bencana
370 Kecelakaan
380 Ketertiban
400 Kesejahteraan Rakyat
410 Pembangunan Nagari / Kelurahan / Desa
420 Kependidikan
430 Kebudayaan
440 Kesehatan
450 Agama
460 Sosial
470 Kependudukan
480 Media Massa
490 Pengaduan Masyarakat
500 Perekonomian
510 Perdagangan
520 Pertanian
530 Perindustrian
540 Pertambangan / Energi
550 Perhubungan
560 Tenaga Kerja
570 Permodalan
580 Perbankan dan Moneter
590 Agraria
600 Pekerjaan Umum
610 Pengairan
620 Jalan
630 Jembatan
640 Bangunan
650 Tata Ruang Kota
660 Tata Lingkungan
670 Ketenagaan
680 Peralatan
690 Air Minum
700 Pengawasan
710 Bidang Pemerintahan
720 Bidang Politik
730 Bidang Keamanan / Ketertiban
740 Bidang Kesejahteraan Rakyat
750 Bidang Perekonomian
760 Bidang Pekerjaan Umum dan Ketenagaan
780 Bidang Kepegawaian
790 Bidang Keuangan
800 Kepegawaian
810 Pengadaan
820 Mutasi
830 Kedudukan
840 Kesejahteraan Pegawai
850 Cuti
860 Penilaian
870 Tata Usaha Kepegawaian
880 Pemberhentian Pegawai
890 Pendidikan dan Pelatihan
900 Keuangan
910 Anggaran
920 Otorisasi
930 Verifikasi
940 Pembukuan
950 Perbendaharaan
960 Pembinaan Kebendaharaan
970 Pendapatan
990 Bendaharawan`.split('\n').map(b => [b.slice(0, 3), b.slice(4)]);
const KELOMPOK_KODE = ['Umum', 'Pemerintahan', 'Politik', 'Keamanan dan Ketertiban', 'Kesejahteraan Rakyat', 'Perekonomian', 'Pekerjaan Umum dan Ketenagaan', 'Pengawasan', 'Kepegawaian', 'Keuangan'];
