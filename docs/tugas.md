# Tugas per tahap

Kerjakan berurutan. Setiap tahap selesai kalau semua kotaknya tercentang dan tesnya lulus.

## 0. Kerangka proyek

- [x] pnpm workspace dengan `packages/engine`, `packages/protocol`, `apps/web`, `apps/room`
- [x] TypeScript strict, lint, format, dan Vitest jalan dari akar proyek
- [x] Perintah `dev`, `test`, `check`, dan `build` ditulis di `CLAUDE.md`

## 1. Engine dan semua aturan rumah

- [x] Tipe sesuai bagian "State dan alur giliran"
- [x] Dek 108 kartu, kocok dengan `rngState`, bagi 7, kartu pembuka selalu angka
- [x] Langkah dasar: main, ambil, simpan, lewati, balik arah, +2, liar, liar +4
- [x] Siji dan Tangkap. Jeda 1 detik dijaga server, bukan engine
- [x] Empat aturan rumah dan tiga panjang match
- [x] Semua baris "Skenario uji wajib" yang menyangkut aturan menjadi tes
- [x] fast-check: 10.000 game dengan opsi acak selesai tanpa macet dan jumlah kartu selalu 108

## 2. Satu perangkat

- [x] Interface `Transport` dan adapter lokal
- [x] `Kartu.svelte` dan `token.css` dipasang, huruf disimpan di proyek
- [x] Layar: beranda, buat room versi satu HP, meja main, pilih warna, kena +2 atau +4, oper HP, hasil
- [x] Ketiga panjang match bisa dimainkan sampai habis di layar 390 x 844

## 3. Room online

- [x] `POST /api/rooms`, kode 5 karakter, lobi dengan QR dan bagikan tautan
- [x] Skema pesan Valibot dipakai klien dan server
- [x] Durable Object: simpan state, `hibernate`, alarm untuk waktu giliran dan hapus room
- [x] Token pemain, sambung ulang, jeda 2 menit, akhiri match
- [x] Layar: lobi, teman terputus, kode salah, room penuh, tanpa internet
- [x] Playwright: dua browser menamatkan match dengan satu kali putus dan sambung ulang

## 4. Rasa main

- [x] Halaman cara main, bisa dibuka dari beranda dan menu meja main tanpa menghentikan match
- [x] Gerak, suara, dan getar sesuai tabel "Gerak dan suara", dengan tombol matikan suara
- [x] Tampilan laptop dan pintasan keyboard
- [ ] Uji dengan orang yang belum pernah melihat gamenya

## 5. Siap publik

- [x] Batas percobaan masuk per IP
- [x] Judul, deskripsi, ikon, dan gambar pratinjau tautan
- [ ] Rilis ke Cloudflare dan domain
- [ ] Daftar cek "sebelum rilis publik" di dokumen desain

## 6. LAN offline

- [x] `apps/lan`: satu perintah menyalakan server, menampilkan alamat dan QR
- [ ] Dua HP bisa main dengan internet dimatikan (sudah dicoba dengan dua browser lewat alamat IP laptop; belum dengan HP sungguhan)
- [ ] Ditinjau

## 7. Aturan lanjutan

Rencana dan keputusannya ada di `rencana-fitur.md`.

- [x] Tes skenario untuk tiap aturan: kartu awal, target poin, +4 di atas +2, hukuman lupa Siji, tukar tangan 7-0
- [x] Engine, skema protokol, dan tes acak dengan kombinasi aturan acak
- [x] Bagian "Aturan lanjutan" di layar Buat room dan Main di satu HP, ringkasan aturan di Lobi, dan penjelasan di Cara main
- [x] Ditinjau

## 8. Tiga sampai empat pemain

- [x] Tes skenario arah giliran, lewati, balik arah, tumpuk, dan pemain yang dikeluarkan, dengan 3 dan 4 pemain
- [x] Engine dan `PlayerView` untuk banyak lawan; tes 10.000 match dengan 2, 3, dan 4 pemain
- [x] Room dengan jumlah kursi pilihan dan tombol Mulai; satu HP untuk 3–4 orang
- [x] Meja, lobi, dan hasil untuk banyak lawan (tanpa gambar layar baru, lihat `keputusan.md`)
- [x] E2E: match online empat browser dan match empat orang di satu HP
- [ ] Ditinjau

## 9. Penonton

- [x] `SpectatorView` tanpa kartu tangan siapa pun, dengan tes invarian
- [x] Masuk sebagai penonton lewat tautan room atau saat room penuh, maksimal 20 per room
- [x] Meja tanpa tangan dan aksi, jumlah penonton di lobi dan menu
- [ ] Ditinjau

## 10. Musik latar

Rencana dan keputusannya ada di `rencana-fitur.md`.

- [x] Lagu menu dan lagu game dirender dari `apps/web/scripts/music.mjs`, diputar berulang tanpa jeda, lebih pelan dari bunyi efek
- [x] Menyala secara bawaan setelah sentuhan atau tombol pertama, dijeda saat tab tersembunyi, tanpa musik latar di layar hasil
- [x] Jingle menang dan kalah baru, dan splash "Ketuk untuk mulai" dengan jingle Siji
- [x] Saklar "Musik" di menu meja dan di Beranda, disimpan di perangkat
- [ ] Ditinjau

## 11. Permintaan 30 Desember 2026

Dikerjakan satu per satu. Nomornya mengikuti daftar pemilik proyek dan diberi awalan P (P4 ditambahkan belakangan, karena daftar awalnya melompat dari 3 ke 5), supaya tidak tertukar dengan nomor fitur di `rencana-fitur.md`. Pertanyaan di tiap butir dijawab dulu sebelum butir itu dikerjakan, karena jawabannya mengubah aturan main.

- [x] **P1. Ambil sampai dapat, satu per satu.** Setiap ketukan mengambil satu kartu, sampai ada yang cocok. Keputusannya ada di `keputusan.md`.
- [x] **P2. Tombol Siji! hanya bisa ditekan saat kartu sisa satu.** Di satu HP, layar oper menunggu 3 detik supaya tombolnya sempat ditekan.
- [x] **P3. Kursi sampai 10 pemain.** Awalnya diminta 8, lalu dinaikkan. Berlaku untuk online, LAN, Siji Host, dan satu HP. Tata letaknya ada di `keputusan.md`.
- [x] **P4. Chat antar pemain di room.** Aturannya di bagian "Chat" di `desain-teknis.md`.
- [x] **P5. Main secara tim.** Dua tim, aturannya di bagian "Main tim" di `desain-teknis.md`.
- [ ] **P6. Hukuman untuk yang kalah: kartu truth or dare.** Pilihan di pengaturan main.
  - Berdekatan dengan Siji WANI! di `rencana-fitur.md`. Batas di sana juga berlaku: teks tantangan ditulis sendiri, aman untuk semua umur, dan "Dare" tidak dipakai sebagai nama di aplikasi.
  - Tanya: hukuman muncul tiap ronde atau di akhir match? Siapa yang kena kalau pemainnya lebih dari dua? Nama Indonesianya apa, misalnya "Jujur atau Berani"?
- [ ] **P7. Tampilan dan karakter kartu yang lebih Indonesia.**
  - Mengganti gambar kartu dari `referensi/`, jadi aturan "jangan menggambar ulang kartu" di `CLAUDE.md` perlu diperbarui. Buat beberapa kandidat untuk dipilih dulu. Kontras warna tetap lulus `contrast.test.ts`.
- [ ] **P8. Durasi permainan.** Kalau waktu habis, pemenang ditentukan dari total poin sisa kartu tiap pemain.
  - Poin: kartu angka sesuai angkanya, Lewati dan Balik arah 20, +2 40, +4 60.
  - Sekarang: +2 bernilai 20, +4 dan Liar 50 (`cardPoints`). Engine tidak punya jam, jadi server yang mengirim tanda waktu habis.
  - Tanya: poin terkecil yang menang? Liar biasa berapa? Poin baru ini juga dipakai di match dengan target poin? Durasinya per ronde atau per match, dan apa saja pilihannya? Bagaimana kalau seri?
- [ ] **P9. Animasi pengambilan tiap kartu dari dek.** Setelah P1, karena irama kartunya sama.
  - Berlaku untuk ambil biasa, +2, +4, dan hukuman lupa Siji, untuk pemain sendiri maupun lawan. `prefers-reduced-motion` dihormati.
- [ ] **P10. Gulir otomatis ke kartu yang bisa dimainkan.** Kalau kartu balasan atau kartu aktif tersembunyi di tangan, tangan bergulir sampai kartu itu terlihat.
- [ ] **P11. Tombol Stop server di notifikasi Siji Host.**
  - Sekarang: notifikasi di `HostService.java` hanya membuka aplikasi. Teksnya ditambahkan di bagian `android` di `strings.ts`.
- [ ] **P12. Ikon aplikasi Siji Host yang lebih bagus.** Sebaiknya setelah P7, supaya karakternya sama.
  - Sekarang: `build.sh` menyalin `apple-touch-icon.png` dari web, tanpa ikon adaptif Android.
- [ ] **P13. Peringkat saat game selesai: juara 1, 2, 3, dan seterusnya.** Ditambahkan belakangan. Tampil di layar Hasil setelah match selesai.
  - Sekarang: hanya pemenang yang disebut. Ronde berhenti begitu satu pemain kehabisan kartu, jadi urutan pemain lain belum ada.
  - Berkaitan dengan P6 (siapa yang kena hukuman) dan P8 (urutan menurut poin sisa kartu), jadi sebaiknya dikerjakan sebelum keduanya.
  - Tanya: juara 2 dan seterusnya ditentukan dari poin sisa kartu (paling sedikit lebih tinggi), atau permainan dilanjutkan sampai pemain lain ikut habis kartunya? Untuk match dengan target poin dan menang 2 dari 3, apakah urutannya menurut skor match? Bagaimana kalau seri, dan apakah main tim cukup menampilkan tim menang dan kalah?
