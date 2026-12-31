'use strict';

/* Template bawaan: format naskah dinas dari Lampiran Permendagri 1/2023, disesuaikan untuk perangkat daerah.
   Admin tiap OPD mengubah, menyembunyikan, atau menambah template lewat Pengaturan. Berkas ini tidak perlu diubah untuk itu.

   Isian, satu per baris: id | label | jenis | wajib (*) | isian awal | pilihan atau judul kolom
   Aturan penulisan isi ada di PANDUAN_TEMPLATE, docs/naskah.js. */

const TEMPLATE_BAWAAN = (() => {
  const isian = teks => teks.trim().split('\n').map(b => {
    const [id, label, jenis, wajib, awal = '', opsi = ''] = b.split('|').map(x => x.trim());
    return { id, label, jenis, wajib: wajib === '*', awal, opsi };
  });
  const buat = (kelompok, id, nama, daftar, isi, lain = {}) => ({ id, nama, kelompok, kertas: 'potret', kop: '', kode: '', pihak: '', perihal: '', tujuan: '', aktif: 'ya', ...lain, isian: isian(daftar), isi: isi.trim() });
  const SIFAT = 'sifat | Sifat | pilihan | * | Biasa | Biasa, Segera, Sangat Segera, Terbatas, Rahasia, Sangat Rahasia';
  const LAMPIRAN = 'lampiran | Lampiran | teks | | - |';
  const TEMBUSAN = 'tembusan | Tembusan | daftar | | |';
  const KEPALA_SURAT = `>> {{tempat}}, {{tanggal}}

Nomor :: {{nomor}}
Sifat :: {{sifat}}
Lampiran :: {{lampiran}}
Hal :: {{hal}}

Yth. {{yth}}
di
{{di}}
`;
  const TUJUAN_SURAT = `yth | Yth. | paragraf | * | |
di | di (tempat tujuan) | teks | * | Tempat |`;
  const PENUTUP = '\n[ttd]\n[tembusan]';
  const DITETAPKAN = '\n>> Ditetapkan di {{tempat}}\n>> pada tanggal {{tanggal}}\n[ttd]\n[tembusan]';

  return [
    /* ---------- Penugasan ---------- */
    buat('Penugasan', 'surat-perintah', 'Surat Perintah', `
menimbang | Menimbang | daftar | | bahwa |
dasar | Dasar | daftar | * | |
kepada | Kepada | orang-banyak | * | |
untuk | Untuk | daftar | * | |
${TEMBUSAN}`, `
# SURAT PERINTAH
## NOMOR {{nomor}}

Menimbang :: {{menimbang:a}}

Dasar :: {{dasar}}

## Memberi Perintah

Kepada :: {{kepada}}

Untuk :: {{untuk}}

>> {{tempat}}, {{tanggal}}${PENUTUP}`, { pihak: '{{kepada}}', perihal: '{{untuk}}' }),

    buat('Penugasan', 'surat-tugas', 'Surat Tugas', `
dasar | Dasar | daftar | * | |
kepada | Kepada | orang-banyak | * | |
untuk | Untuk | daftar | * | |
${TEMBUSAN}`, `
# SURAT TUGAS
## NOMOR {{nomor}}

Dasar :: {{dasar}}

## MEMERINTAHKAN:

Kepada :: {{kepada}}

Untuk :: {{untuk}}

>> {{tempat}}, {{tanggal}}${PENUTUP}`, { pihak: '{{kepada}}', perihal: '{{untuk}}' }),

    buat('Penugasan', 'spd', 'Surat Perjalanan Dinas (SPD)', `
lembar | Lembar ke | teks | | |
pegawai | Pegawai yang melaksanakan perjalanan dinas | orang | * | |
biaya | Tingkat biaya perjalanan dinas | teks | | |
maksud | Maksud perjalanan dinas | paragraf | * | |
angkutan | Alat angkut yang dipergunakan | teks | * | |
asal | Tempat berangkat | teks | * | {{tempat}} |
tujuan | Tempat tujuan | teks | * | |
lama | Lamanya perjalanan dinas | teks | * | | 
mulai | Tanggal berangkat | tanggal | * | |
selesai | Tanggal harus kembali | tanggal | * | |
pengikut | Pengikut | tabel | | | Nama, Tanggal lahir, Keterangan
instansi | Pembebanan anggaran: instansi | teks | | |
akun | Pembebanan anggaran: akun | teks | | |
keterangan | Keterangan lain-lain | teks | | |`, `
>> Lembar ke : {{lembar}}
>> Kode No. : {{kode}}
>> Nomor : {{nomor}}

# SURAT PERJALANAN DINAS (SPD)

[kotak 7 43 25 25]
1 | Pejabat Pembuat Komitmen | {{ttd.nama}}
2 | Nama/NIP pegawai yang melaksanakan perjalanan dinas | {{pegawai.nama}} // {{pegawai.nip}}
3 | a. Pangkat dan golongan // b. Jabatan/Instansi // c. Tingkat biaya perjalanan dinas | a. {{pegawai.pangkat}} // b. {{pegawai.jabatan}} // c. {{biaya}}
4 | Maksud perjalanan dinas | {{maksud}}
5 | Alat angkut yang dipergunakan | {{angkutan}}
6 | a. Tempat berangkat // b. Tempat tujuan | a. {{asal}} // b. {{tujuan}}
7 | a. Lamanya perjalanan dinas // b. Tanggal berangkat // c. Tanggal harus kembali/tiba di tempat baru *) | a. {{lama}} // b. {{mulai}} // c. {{selesai}}
8 | Pengikut: Nama | Tanggal Lahir | Keterangan
[baris pengikut]
9 | Pembebanan anggaran // a. Instansi // b. Akun |  // a. {{instansi}} // b. {{akun}}
10 | Keterangan lain-lain | {{keterangan}}
[/kotak]
*) coret yang tidak perlu

>> Dikeluarkan di {{tempat}}
>> Tanggal {{tanggal}}
[ttd]
[halaman]
[kotak 9 45 46]
I. |  | Berangkat dari : {{asal}} // (Tempat Kedudukan) // Ke : {{tujuan}} // Pada tanggal : {{mulai}} // Kepala //  // (..............................) // NIP
II. | Tiba di : // Pada tanggal : // Kepala : //  //  // (..............................) // NIP | Berangkat dari : // Ke : // Pada tanggal : // Kepala //  // (..............................) // NIP
III. | Tiba di : // Pada tanggal : // Kepala : //  //  // (..............................) // NIP | Berangkat dari : // Ke : // Pada tanggal : // Kepala //  // (..............................) // NIP
IV. | Tiba di : // Pada tanggal : // Kepala : //  //  // (..............................) // NIP | Berangkat dari : // Ke : // Pada tanggal : // Kepala //  // (..............................) // NIP
V. | Tiba di : // Pada tanggal : // Kepala : //  //  // (..............................) // NIP | Berangkat dari : // Ke : // Pada tanggal : // Kepala //  // (..............................) // NIP
VI. | Tiba di : // Pada tanggal : // Kepala : //  //  // (..............................) // NIP | Telah diperiksa, dengan keterangan bahwa perjalanan tersebut di atas benar dilakukan atas perintahnya dan semata-mata untuk kepentingan jabatan dalam waktu yang sesingkat-singkatnya.
VII. | Catatan lain-lain
VIII. | PERHATIAN: // PPK yang menerbitkan SPD, pegawai yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan Negara apabila negara menderita rugi akibat kesalahan, kelalaian, dan kealpaannya.
[/kotak]

[ttd]`, { kode: '090', pihak: '{{pegawai}}', perihal: '{{maksud}}', kop: 'opd' }),

    /* ---------- Korespondensi ---------- */
    buat('Korespondensi', 'surat-dinas', 'Surat Dinas', `
${SIFAT}
${LAMPIRAN}
hal | Hal | teks | * | |
${TUJUAN_SURAT}
isi | Isi surat | paragraf | * | |
${TEMBUSAN}`, `
${KEPALA_SURAT}
~ {{isi}}
${PENUTUP}`, { pihak: '{{yth}}', perihal: '{{hal}}' }),

    buat('Korespondensi', 'nota-dinas', 'Nota Dinas', `
yth | Yth. | teks | * | |
dari | Dari | teks | * | |
tembusan | Tembusan | teks | | - |
${SIFAT}
${LAMPIRAN}
hal | Hal | teks | * | |
isi | Isi nota dinas | paragraf | * | |`, `
# NOTA DINAS

Yth. :: {{yth}}
Dari :: {{dari}}
Tembusan :: {{tembusan}}
Tanggal :: {{tanggal}}
Nomor :: {{nomor}}
Sifat :: {{sifat}}
Lampiran :: {{lampiran}}
Hal :: {{hal}}
---

~ {{isi}}

[ttd]`, { pihak: '{{yth}}', perihal: '{{hal}}', kop: 'opd', aktif: 'tidak' }), // Tidak dipakai lagi di Solok Selatan. Admin bisa mencentangnya di Pengaturan.

    buat('Korespondensi', 'memo', 'Memo', `
yth | Yth. | teks | * | |
hal | Hal | teks | * | |
isi | Isi memo | paragraf | * | |`, `
# MEMO

Yth. :: {{yth}}
Hal :: {{hal}}

~ {{isi}}

>> {{tempat}}, {{tanggal}}
[ttd]`, { pihak: '{{yth}}', perihal: '{{hal}}' }),

    buat('Korespondensi', 'disposisi', 'Lembar Disposisi', `
asal | Surat dari | teks | * | |
nomor_surat | Nomor surat | teks | | |
tanggal_surat | Tanggal surat | tanggal | | |
diterima | Diterima tanggal | tanggal | * | |
agenda | Nomor agenda | teks | | |
sifat_surat | Sifat | pilihan | | | Sangat segera, Segera, Rahasia
hal | Hal | paragraf | * | |
diteruskan | Diteruskan kepada Sdr. | daftar | | |
harapan | Dengan hormat harap | daftar | | |
catatan | Catatan | paragraf | | |`, `
[kotak 50 50]
**L E M B A R   D I S P O S I S I**
Surat dari : {{asal}} // No. Surat : {{nomor_surat}} // Tgl. Surat : {{tanggal_surat}} | Diterima Tgl. : {{diterima}} // No. Agenda : {{agenda}} // Sifat : {{sifat_surat}}
Hal : {{hal}}
Diteruskan kepada Sdr.: // {{diteruskan:kotak}} | Dengan hormat harap: // {{harapan:kotak}}
Catatan : // {{catatan}} //  //  // 
[/kotak]

[ttd]`, { pihak: '{{asal}}', perihal: '{{hal}}', kop: 'opd' }),

    /* ---------- Khusus ---------- */
    buat('Khusus', 'instruksi', 'Instruksi', `
tentang | Tentang | teks | * | |
rangka | Dalam rangka | paragraf | * | |
kepada | Kepada | daftar | * | |
untuk | Untuk | daftar | * | |
${TEMBUSAN}`, `
# INSTRUKSI {{ttd.jabatan:besar}}
## NOMOR {{nomor}}

## TENTANG
## {{tentang:besar}}

## {{ttd.jabatan:besar}},

~ Dalam rangka {{rangka}}, dengan ini menginstruksikan:

Kepada :: {{kepada}}

Untuk ::
{{untuk:kesatu}}

Instruksi ini mulai berlaku pada tanggal ditetapkan.
${DITETAPKAN}`, { pihak: '{{kepada}}', perihal: '{{tentang}}' }),

    buat('Khusus', 'surat-edaran', 'Surat Edaran', `
yth | Yth. | daftar | * | |
tentang | Tentang | teks | * | |
isi | Isi surat edaran | paragraf | * | |
${TEMBUSAN}`, `
Yth. :: {{yth}}

# SURAT EDARAN
## NOMOR {{nomor}}

## TENTANG
## {{tentang:besar}}

~ {{isi}}
${DITETAPKAN}`, { pihak: '{{yth}}', perihal: '{{tentang}}' }),

    buat('Khusus', 'surat-kuasa', 'Surat Kuasa', `
alamat_pemberi | Alamat pemberi kuasa | teks | * | |
penerima | Penerima kuasa | orang | * | |
alamat_penerima | Alamat penerima kuasa | teks | * | |
untuk | Untuk | paragraf | * | |`, `
# SURAT KUASA
## Nomor {{nomor}}

Yang bertanda tangan di bawah ini:
nama :: {{ttd.nama}}
jabatan :: {{ttd.jabatan}}
alamat :: {{alamat_pemberi}}

memberi kuasa kepada
nama :: {{penerima.nama}}
jabatan :: {{penerima.jabatan}}
alamat :: {{alamat_penerima}}

untuk {{untuk}}

Surat Kuasa ini dibuat untuk dipergunakan sebagaimana mestinya.

>> {{tempat}}, {{tanggal}}
[ttd Penerima Kuasa, = penerima | Pemberi Kuasa, = ttd]`, { pihak: '{{penerima}}', perihal: 'Kuasa untuk {{untuk}}' }),

    buat('Khusus', 'berita-acara', 'Berita Acara', `
hal | Berita acara tentang | teks | * | |
pertama | Pihak Pertama | orang | * | |
kedua | Pihak Kedua | orang | * | |
kegiatan | Telah melaksanakan | daftar | * | |
rangkap | Dibuat dalam rangkap | teks | * | 2 (dua) |
mengetahui | Mengetahui/Mengesahkan | orang | | |`, `
# BERITA ACARA
## NOMOR : {{nomor}}

Pada hari ini, {{hari}}, tanggal {{tanggal}}, kami masing-masing:
1. {{pertama.nama}}, NIP {{pertama.nip}}, {{pertama.pangkat}}, {{pertama.jabatan}}, yang selanjutnya disebut Pihak Pertama;
2. {{kedua.nama}}, NIP {{kedua.nip}}, {{kedua.pangkat}}, {{kedua.jabatan}}, yang selanjutnya disebut Pihak Kedua,

telah melaksanakan:
{{kegiatan}}

Berita Acara ini dibuat dengan sesungguhnya dalam rangkap {{rangkap}} untuk dipergunakan sebagaimana mestinya.

>> Dibuat di {{tempat}}
[ttd Pihak Kedua, = kedua | Pihak Pertama, = pertama]
[ttd-tengah Mengetahui/Mengesahkan = mengetahui]`, { pihak: '{{kedua}}', perihal: '{{hal}}' }),

    buat('Khusus', 'surat-keterangan', 'Surat Keterangan', `
orang | Yang diterangkan | orang | * | |
isi | Keterangan | paragraf | * | |`, `
# SURAT KETERANGAN
## NOMOR {{nomor}}

Yang bertanda tangan di bawah ini:

nama :: {{ttd.nama}}
jabatan :: {{ttd.jabatan}}

dengan ini menerangkan bahwa:

nama :: {{orang.nama}}
NIP :: {{orang.nip}}
pangkat/golongan :: {{orang.pangkat}}
jabatan :: {{orang.jabatan}}

~ {{isi}}

>> {{tempat}}, {{tanggal}}
[ttd]`, { pihak: '{{orang}}', perihal: 'Surat keterangan: {{isi}}' }),

    buat('Khusus', 'surat-pengantar', 'Surat Pengantar', `
${TUJUAN_SURAT}
barang | Naskah dinas/barang yang dikirimkan | tabel | * | | Naskah Dinas/Barang yang Dikirimkan, Banyaknya, Keterangan
penerima | Penerima (boleh dikosongkan) | orang | | |
telepon | Nomor telepon | teks | | |`, `
>> {{tempat}}, {{tanggal}}

Yth. {{yth}}
di
{{di}}

# SURAT PENGANTAR
## NOMOR : {{nomor}}

[tabel barang]

Diterima tanggal ........................
[ttd Penerima = penerima* | Pengirim = ttd]

Nomor telepon {{telepon}}`, { pihak: '{{yth}}', perihal: 'Pengantar {{barang}}', kop: 'opd' }),

    buat('Khusus', 'pengumuman', 'Pengumuman', `
tentang | Tentang | teks | * | |
isi | Isi pengumuman | paragraf | * | |`, `
# PENGUMUMAN
## NOMOR : {{nomor}}

## TENTANG
## {{tentang:besar}}

~ {{isi}}

>> Dikeluarkan di {{tempat}}
>> pada tanggal {{tanggal}}
[ttd]`, { pihak: 'Umum', perihal: '{{tentang}}' }),

    buat('Khusus', 'laporan', 'Laporan', `
tentang | Tentang | teks | * | |
umum | Umum/latar belakang | paragraf | * | |
landasan | Landasan hukum | daftar | | |
maksud | Maksud dan tujuan | paragraf | * | |
kegiatan | Kegiatan yang dilaksanakan | paragraf | * | |
hasil | Hasil yang dicapai | paragraf | * | |
kesimpulan | Kesimpulan dan saran | paragraf | * | |
penutup | Penutup | paragraf | * | Demikian laporan ini dibuat untuk dipergunakan sebagaimana mestinya. |`, `
# LAPORAN
## TENTANG
## {{tentang:besar}}

**A. Pendahuluan**
1. Umum/latar belakang
~ {{umum}}
2. Landasan hukum
{{landasan:a}}
3. Maksud dan tujuan
~ {{maksud}}

**B. Kegiatan yang dilaksanakan**
~ {{kegiatan}}

**C. Hasil yang dicapai**
~ {{hasil}}

**D. Kesimpulan dan saran**
~ {{kesimpulan}}

**E. Penutup**
~ {{penutup}}

>> Dibuat di {{tempat}}
>> pada tanggal {{tanggal}}
[ttd]`, { perihal: '{{tentang}}', kop: 'opd' }),

    buat('Khusus', 'telaahan-staf', 'Telaahan Staf', `
yth | Yth. | teks | * | |
dari | Dari | teks | * | |
${LAMPIRAN}
hal | Hal | teks | * | |
persoalan | Persoalan | paragraf | * | |
praanggapan | Praanggapan | paragraf | * | |
fakta | Fakta-fakta yang mempengaruhi | paragraf | * | |
analisis | Analisis | paragraf | * | |
kesimpulan | Kesimpulan | paragraf | * | |
saran | Saran | paragraf | * | |`, `
# TELAAHAN STAF

Yth. :: {{yth}}
Dari :: {{dari}}
Tanggal :: {{tanggal}}
Nomor :: {{nomor}}
Lampiran :: {{lampiran}}
Hal :: {{hal}}
---

**I. Persoalan**
~ {{persoalan}}

**II. Praanggapan**
~ {{praanggapan}}

**III. Fakta-fakta yang mempengaruhi**
~ {{fakta}}

**IV. Analisis**
~ {{analisis}}

**V. Kesimpulan**
~ {{kesimpulan}}

**VI. Saran**
~ {{saran}}

[ttd]`, { pihak: '{{yth}}', perihal: '{{hal}}', kop: 'opd' }),

    buat('Khusus', 'notula', 'Notula', `
rapat | Sidang/rapat | teks | * | |
waktu_tanggal | Tanggal rapat | tanggal | * | |
undangan | Surat undangan | teks | | |
waktu | Waktu sidang/rapat | teks | * | |
acara | Acara | daftar | * | |
ketua | Ketua | teks | * | |
sekretaris | Sekretaris | teks | | |
pencatat | Pencatat | teks | * | |
peserta | Peserta sidang/rapat | daftar | * | |
kegiatan | Kegiatan sidang/rapat | paragraf | * | |`, `
# NOTULA

Sidang/Rapat :: {{rapat}}
Hari/Tanggal :: {{waktu_tanggal:hari}}, {{waktu_tanggal}}
Surat Undangan :: {{undangan}}
Waktu Sidang/Rapat :: {{waktu}}
Acara :: {{acara}}

Pimpinan Sidang/Rapat
Ketua :: {{ketua}}
Sekretaris :: {{sekretaris}}
Pencatat :: {{pencatat}}

Peserta Sidang/Rapat :: {{peserta}}

Kegiatan Sidang/Rapat:
{{kegiatan}}

>> Pimpinan Sidang/Rapat
[ttd]`, { perihal: 'Notula {{rapat}}', kop: 'opd' }),

    buat('Khusus', 'surat-undangan', 'Surat Undangan', `
${SIFAT}
${LAMPIRAN}
hal | Hal | teks | * | Undangan |
${TUJUAN_SURAT}
pembuka | Kalimat pembuka | paragraf | * | Dengan hormat, kami mengundang Saudara untuk hadir pada: |
waktu_tanggal | Tanggal acara | tanggal | * | |
waktu | Waktu | teks | * | |
lokasi | Tempat acara | teks | * | |
acara | Acara | teks | * | |
penutup | Kalimat penutup | paragraf | * | Demikian disampaikan, atas perhatian dan kehadiran Saudara diucapkan terima kasih. |
${TEMBUSAN}`, `
${KEPALA_SURAT}
~ {{pembuka}}

hari/tanggal :: {{waktu_tanggal:hari}}, {{waktu_tanggal}}
waktu :: {{waktu}}
tempat :: {{lokasi}}
acara :: {{acara}}

~ {{penutup}}
${PENUTUP}`, { pihak: '{{yth}}', perihal: '{{hal}} {{acara}}', kop: 'opd' }),

    buat('Khusus', 'spmt', 'Surat Pernyataan Melaksanakan Tugas', `
pegawai | Pegawai | orang | * | |
peraturan | Diangkat berdasarkan | teks | * | Surat Keputusan |
nomor_sk | Nomor keputusan | teks | * | |
tahun_sk | Tahun keputusan | teks | * | |
tentang | Tentang | teks | * | |
terhitung | Terhitung mulai tanggal | tanggal | * | |
sebagai | Menjalankan tugas sebagai | teks | * | |
lokasi | Di | teks | * | |
${TEMBUSAN}`, `
# SURAT PERNYATAAN MELAKSANAKAN TUGAS
## NOMOR {{nomor}}

Yang bertanda tangan di bawah ini:
Nama :: {{ttd.nama}}
NIP :: {{ttd.nip}}
Pangkat/Golongan :: {{ttd.pangkat}}
Jabatan :: {{ttd.jabatan}}

Dengan ini menyatakan dengan sesungguhnya bahwa:
Nama :: {{pegawai.nama}}
NIP :: {{pegawai.nip}}
Pangkat/Golongan :: {{pegawai.pangkat}}
Jabatan :: {{pegawai.jabatan}}

Yang diangkat berdasarkan {{peraturan}} Nomor {{nomor_sk}} Tahun {{tahun_sk}} tentang {{tentang}}, terhitung {{terhitung}} telah nyata menjalankan tugas sebagai {{sebagai}} di {{lokasi}}.

~ Demikian surat pernyataan melaksanakan tugas ini saya buat dengan sesungguhnya dengan mengingat sumpah jabatan/pegawai negeri sipil dan apabila di kemudian hari isi surat pernyataan ini ternyata tidak benar yang berakibat kerugian bagi negara, maka saya bersedia menanggung kerugian tersebut.

>> {{tempat}}, {{tanggal}}${PENUTUP}`, { pihak: '{{pegawai}}', perihal: 'Pernyataan melaksanakan tugas sebagai {{sebagai}}', kop: 'opd' }),

    buat('Khusus', 'surat-panggilan', 'Surat Panggilan', `
${SIFAT}
${LAMPIRAN}
hal | Hal | teks | * | Panggilan |
${TUJUAN_SURAT}
kantor | Datang ke kantor | teks | * | {{opd}} |
waktu_tanggal | Tanggal menghadap | tanggal | * | |
pukul | Pukul | teks | * | |
lokasi | Tempat | teks | * | |
menghadap | Menghadap kepada | teks | * | |
alamat | Alamat | teks | * | |
untuk | Untuk | paragraf | * | |
${TEMBUSAN}`, `
${KEPALA_SURAT}
~ Dengan ini diminta kedatangan Saudara di Kantor {{kantor}}, pada:

hari :: {{waktu_tanggal:hari}}
tanggal :: {{waktu_tanggal}}
pukul :: {{pukul}}
tempat :: {{lokasi}}
menghadap kepada :: {{menghadap}}
alamat :: {{alamat}}
untuk :: {{untuk}}

~ Demikian untuk dilaksanakan dan menjadi perhatian sepenuhnya.
${PENUTUP}`, { pihak: '{{yth}}', perihal: '{{hal}}: {{untuk}}' }),

    buat('Khusus', 'surat-izin', 'Surat Izin', `
tentang | Tentang | teks | * | |
dasar | Dasar | daftar | * | |
nama | Nama | teks | * | |
jabatan | Jabatan | teks | | |
alamat | Alamat | teks | * | |
untuk | Untuk | paragraf | * | |
${TEMBUSAN}`, `
# SURAT IZIN
## NOMOR {{nomor}}

## TENTANG
## {{tentang:besar}}

Dasar :: {{dasar:a}}

## MEMBERI IZIN:

Kepada ::
Nama :: {{nama}}
Jabatan :: {{jabatan}}
Alamat :: {{alamat}}
Untuk :: {{untuk}}
${DITETAPKAN}`, { pihak: '{{nama}}', perihal: '{{tentang}}' }),

    buat('Khusus', 'rekomendasi', 'Rekomendasi', `
hal | Rekomendasi tentang | teks | * | |
dasar | Dasar | paragraf | * | |
menimbang | Menimbang | paragraf | * | |
nama | Nama/objek | teks | * | |
identitas | Jabatan/tempat/identitas | teks | * | |
untuk | Untuk | paragraf | * | |`, `
# REKOMENDASI {{hal:besar}}
## NOMOR {{nomor}}

a. Dasar :: {{dasar}}
b. Menimbang :: {{menimbang}}

{{ttd.jabatan}}, memberikan rekomendasi kepada:
a. Nama/Objek :: {{nama}}
b. Jabatan/Tempat/Identitas :: {{identitas}}

Untuk:
{{untuk}}

Demikian rekomendasi ini dibuat untuk dipergunakan seperlunya.

>> {{tempat}}, {{tanggal}}
[ttd]`, { pihak: '{{nama}}', perihal: 'Rekomendasi {{hal}}' }),

    buat('Khusus', 'radiogram', 'Radiogram', `
registrasi | Registrasi No. | teks | | |
panggilan | Panggilan | teks | | |
jenis | Jenis | teks | | |
derajat | Derajat | teks | | |
dari | Dari | teks | * | |
untuk | Untuk | paragraf | * | |
tembusan | Tembusan | teks | | |
klasifikasi | Klasifikasi | pilihan | * | Segera | Biasa, Segera, Sangat Segera
hal | Perihal di buku nomor | teks | * | |
isi | Isi berita | paragraf | * | |
waktu | Waktu pembuatan | teks | * | |`, `
# FORMULIR BERITA
>> Registrasi No : {{registrasi}}

[kotak 22 20 36 22]
**PANGGILAN** | **JENIS** | **NOMOR** | **DERAJAT**
{{panggilan}} | {{jenis}} | {{nomor}} | {{derajat}}
[/kotak]

DARI :: {{dari}}
UNTUK :: {{untuk}}
TEMBUSAN :: {{tembusan}}
---
KLASIFIKASI :: {{klasifikasi:besar}}
Nomor :: {{nomor}}

{{isi}}

>> Tanggal waktu pembuatan {{tanggal}}, {{waktu}}

[kotak 36 12 12 12 14 14]
Pengirim : {{dari}} | No. Kode | Waktu terima | Waktu kirim | Lalu lintas | Paraf operator
Nama : {{ttd.nama}} |  |  |  |  | 
Tanda tangan : //  //  |  |  |  |  | 
[/kotak]`, { pihak: '{{untuk}}', perihal: '{{hal}}' }),

    buat('Khusus', 'sttpp', 'Surat Tanda Tamat Pendidikan dan Pelatihan', `
dasar | Berdasarkan | teks | * | |
orang | Peserta | orang | * | |
lahir | Tempat/tanggal lahir | teks | * | |
instansi | Instansi | teks | * | |
kualifikasi | Kualifikasi | teks | * | |
pelatihan | Pendidikan dan pelatihan | teks | * | |
penyelenggara | Diselenggarakan oleh | teks | * | |
lokasi | Di | teks | * | |
dari | Dari tanggal | tanggal | * | |
sampai | Sampai dengan | tanggal | * | |
meliputi | Yang meliputi | teks | * | |
tema_umum | Tema umum | paragraf | * | |
tema_khusus | Tema khusus | paragraf | * | |`, `
# SURAT TANDA TAMAT PENDIDIKAN DAN PELATIHAN
## Nomor {{nomor}}

{{ttd.jabatan}} berdasarkan {{dasar}}, dan ketentuan-ketentuannya menyatakan bahwa:

Nama :: {{orang.nama}}
Tempat/Tanggal lahir :: {{lahir}}
NIP/NRP :: {{orang.nip}}
Pangkat/Gol. Ruang :: {{orang.pangkat}}
Jabatan :: {{orang.jabatan}}
Instansi :: {{instansi}}
Kualifikasi :: {{kualifikasi}}

# L U L U S

Pada Pendidikan dan Pelatihan {{pelatihan}} yang diselenggarakan oleh {{penyelenggara}} di {{lokasi}} dari tanggal {{dari}} sampai dengan {{sampai}} yang meliputi {{meliputi}}.

>> {{tempat}}, {{tanggal}}
[ttd]
[halaman]
# AGENDA PEMBELAJARAN

**T E M A**
Umum :: {{tema_umum}}

Khusus :: {{tema_khusus}}

>> {{tempat}}, {{tanggal}}
[ttd]`, { kertas: 'lanskap', pihak: '{{orang}}', perihal: 'STTPP {{pelatihan}}' }),

    buat('Khusus', 'sertifikat', 'Sertifikat', `
nama | Diberikan kepada | teks | * | |
nip | NIP | teks | | |
instansi | Instansi | teks | * | |
peran | Sebagai/atas partisipasinya | teks | * | Peserta |
kegiatan | Dalam kegiatan | teks | * | |
penyelenggara | Diselenggarakan oleh | teks | * | |
dari | Dari tanggal | tanggal | * | |
sampai | Sampai tanggal | tanggal | * | |
lokasi | Bertempat di | teks | * | |`, `
### S E R T I F I K A T
## Nomor: {{nomor}}

## Diberikan kepada

Nama :: **{{nama}}**
NIP :: {{nip}}
Instansi :: {{instansi}}

~ Sebagai {{peran}} dalam {{kegiatan}} yang diselenggarakan oleh {{penyelenggara}} dari tanggal {{dari}} s.d. {{sampai}} bertempat di {{lokasi}}.

>> {{tempat}}, {{tanggal}}
[ttd]`, { kertas: 'lanskap', pihak: '{{nama}}', perihal: 'Sertifikat {{kegiatan}}' }),

    buat('Khusus', 'piagam', 'Piagam Penghargaan', `
nama | Nama | teks | * | |
lahir | Tempat/tanggal lahir | teks | | |
nip | NIP/NRP | teks | | |
jabatan | Jabatan | teks | | |
instansi | Instansi | teks | * | |
isi | Atas prestasi atau keteladanan | paragraf | * | |`, `
### PIAGAM PENGHARGAAN
## Nomor: {{nomor}}

{{ttd.jabatan}} dengan ini memberikan penghargaan kepada:

Nama :: **{{nama}}**
Tempat/Tanggal lahir :: {{lahir}}
NIP/NRP :: {{nip}}
Jabatan :: {{jabatan}}
Instansi :: {{instansi}}

~ {{isi}}

>> {{tempat}}, {{tanggal}}
[ttd]`, { kertas: 'lanskap', pihak: '{{nama}}', perihal: 'Piagam: {{isi}}' }),

    buat('Khusus', 'lembaran-daerah', 'Lembaran Daerah', `
nomor_ld | Lembaran daerah nomor | teks | * | |
seri | Seri dan nomor seri | teks | * | |
nomor_perda | Peraturan daerah nomor | teks | * | |
tentang | Tentang | teks | * | |
isi | Isi | paragraf | * | |
diundangkan | Tanggal diundangkan | tanggal | * | |`, `
# LEMBARAN DAERAH
## {{pemda}}

## Nomor {{nomor_ld}} Tahun {{tahun}}, Seri {{seri}}

## PERATURAN DAERAH
## {{pemda}}
## Nomor: {{nomor_perda}}
## TENTANG
## {{tentang:besar}}

{{isi}}

Diundangkan dalam Lembaran Daerah
Nomor :: {{nomor_ld}} Tahun {{tahun}}
Seri :: {{seri}}
Tanggal :: {{diundangkan}}

[ttd]`, { perihal: 'Lembaran Daerah: {{tentang}}', kop: 'opd' }),

    buat('Khusus', 'berita-daerah', 'Berita Daerah', `
nomor_bd | Berita daerah nomor | teks | * | |
seri | Seri dan nomor seri | teks | * | |
jenis | Jenis peraturan | pilihan | * | Peraturan Kepala Daerah | Peraturan Kepala Daerah, Keputusan Kepala Daerah
nomor_peraturan | Nomor peraturan | teks | * | |
tentang | Tentang | teks | * | |
isi | Isi | paragraf | * | |
diundangkan | Tanggal diundangkan | tanggal | * | |`, `
# BERITA DAERAH
## {{pemda}}

## Nomor {{nomor_bd}} Tahun {{tahun}}, Seri {{seri}}

## {{jenis:besar}}
## Nomor : {{nomor_peraturan}}

## TENTANG
## {{tentang:besar}}

{{isi}}

Diundangkan dalam Berita Daerah
Nomor :: {{nomor_bd}} Tahun {{tahun}}
Seri :: {{seri}}
Tanggal :: {{diundangkan}}

[ttd]`, { perihal: 'Berita Daerah: {{tentang}}', kop: 'opd' })
  ];
})();
