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
- [x] **P6. Hukuman untuk yang kalah: Jujur atau Berani.** Aturannya di bagian "Jujur atau Berani" di `desain-teknis.md`. Isi 60 kartu di `strings.ts` masih perlu ditinjau pemilik proyek.
- [x] **P7. Tampilan dan karakter kartu yang lebih Indonesia.** Karakter jajanan pasar di atas motif batik, lihat `keputusan.md`.
- [x] **P8. Durasi permainan.** Untuk match satu ronde: 5, 10, atau 15 menit. Kalau waktu habis, poin sisa kartu paling kecil menang. Aturannya di bagian "Durasi permainan" di `desain-teknis.md`.
- [x] **P9. Animasi pengambilan tiap kartu dari dek.** Berlaku untuk ambil biasa, +2, +4, dan hukuman lupa Siji, untuk pemain sendiri maupun lawan. Rinciannya di `keputusan.md`.
- [x] **P10. Gulir otomatis ke kartu yang bisa dimainkan.** Kalau kartu balasan atau kartu aktif tersembunyi di tangan, tangan bergulir sampai kartu itu terlihat. Rinciannya di `keputusan.md`.
- [x] **P11. Tombol Stop server di notifikasi Siji Host.** Tombol "Matikan server". Rinciannya di `keputusan.md`.
- [x] **P12. Ikon aplikasi Siji Host yang lebih bagus.** Tumpeng di warung bertenda, ikon adaptif Android. Rinciannya di `keputusan.md`.
- [x] **P13. Peringkat saat game selesai: juara 1, 2, 3, dan seterusnya.** Aturannya di bagian "Peringkat" di `desain-teknis.md`.
- [x] **P14. Gaya UI/UX yang bernuansa Indonesia.** Warung tenda, lihat `keputusan.md`.

## 12. Siji WANI!

Rancangannya ada di `rencana-fitur.md`, bagian "Siji WANI!".

- [x] Rancangan ditinjau
- [x] Engine: tes skenario, fase `dared`, `judging`, dan `reward`, suara juri yang rahasia, tes acak dengan aturan `dare`, pilihan sekumpul dan jarak jauh
- [x] Room: protokol, batas waktu penilaian 60 detik, Worker, LAN, dan bundel sandbox
- [x] Isi 40 tantangan, 20 yang pertama bisa dikerjakan lewat chat, ditinjau pemilik proyek
- [x] Kartu WANI!, layar ditantang, dinilai, dan hadiah, termasuk satu HP, penonton, dan keyboard
- [x] Bunyi, getar, animasi, Cara main, dan ringkasan aturan
- [x] E2E online tiga browser
- [x] Waktu juri bisa dipilih
- [x] Versi 18+: isi kartu, tema pasar malam, kartu dan tokoh malam, dan konfirmasi umur untuk semua yang masuk
- [x] Tantangan khusus untuk dua pemain, dinilai penantang
- [x] Tantangan rombongan untuk enam orang atau lebih, kartu hukuman untuk berdua, dan musik malam di lobi dan hasil
- [ ] Isi tantangan berdua dan rombongan ditinjau pemilik proyek
- [ ] Isi kartu 18+ ditinjau pemilik proyek
- [x] Deploy dan rilis Siji Host 1.6
- [ ] Ditinjau

## 13. Siji Ngitung

Rancangannya ada di `rencana-fitur.md`, bagian "Game baru: Siji Ngitung".

- [x] Rancangan ditinjau
- [x] Engine: tes skenario, `counting.ts`, dek kedua, fase `place`, tes rahasia, dan tes acak untuk kedua game
- [x] Room: protokol, Worker, LAN, dan bundel sandbox
- [x] Kartu 10, Loro, dan Bebas, siang dan malam, ditinjau pemilik proyek
- [x] Layar: pilihan game, meja, satu HP, penonton, dan keyboard
- [x] Bunyi, getar, animasi, Cara main, dan ringkasan aturan
- [x] E2E satu HP dan online dua browser
- [x] Deploy dan rilis Siji Host 1.7
- [ ] Ditinjau

## 14. Siji Nolak

Rancangannya ada di `rencana-fitur.md`, bagian "Game baru: Siji Nolak".

- [x] Rancangan, simulasi, tema, dan nama
- [x] Pengganti uji kartu fisik: simulasi pemain mirip manusia
- [x] Engine: tes skenario, `refusing.ts`, tes rahasia, dan tes acak untuk ketiga game
- [x] Room: protokol, Worker, LAN, dan bundel sandbox
- [x] Layar dengan meja polos: pilihan game, satu HP tanpa oper, penonton, dan keyboard
- [ ] Dicoba orang sungguhan di HP sebelum lanjut
- [ ] Gambar piring, gelas teh, dan logo, siang dan malam, ditinjau pemilik proyek
- [ ] Bunyi, getar, animasi, Cara main, dan ringkasan aturan
- [ ] E2E satu HP dan online dua browser
- [x] Deploy dan rilis Siji Host 1.8
- [ ] Ditinjau

## 15. Lawan bot

Rancangannya ada di `rencana-fitur.md`, bagian "Lawan bot". Dikerjakan sesudah meja polos Siji Nolak.

- [x] Rancangan disetujui pemilik proyek
- [x] `packages/bot`: ketiga game, tiga tingkat kesulitan, dan simulasi kekuatannya
- [x] Mode satu HP: giliran bot, "Siji!", menangkap, dan match tersimpan
- [x] Layar: tombol di Beranda, jumlah bot, tingkat kesulitan, dan nama bot
- [x] E2E satu match melawan bot
- [x] Deploy dan rilis Siji Host 1.8
- [ ] Ditinjau

## 16. Siji-do

Rancangannya ada di `rencana-fitur.md`, bagian "Game baru: Siji-do".

- [x] Rancangan disetujui pemilik proyek
- [x] Engine: tes skenario, `racing.ts`, tes rahasia, dan tes acak
- [x] Protokol dan room, termasuk batas empat kursi
- [x] Bot dan papan polos: pilihan game, satu HP tanpa oper, penonton, dan keyboard
- [x] Papan silang seperti ludo dengan tiga ukuran: Dekat, Sedang, Jauh
- [x] Pion berjalan petak demi petak dan diketuk langsung di papan
- [x] Satu dadu per giliran, dan dadunya adalah tombolnya
- [ ] Dicoba pemilik proyek sebelum lanjut
- [x] Logo, bunyi, dan contoh match di Cara main
- [x] E2E, deploy, dan rilis Siji Host 1.8
- [x] Rilis logo, bunyi, dan contoh match: Siji Host 1.9
- [x] Aturan disamakan dengan ludo biasa, dan rilis Siji Host 2.0
- [ ] Ditinjau

## 17. Siji Juragan

Rancangannya ada di `rencana-fitur.md`, bagian "Game baru: Siji Juragan".

- [x] Rancangan disetujui pemilik proyek
- [x] Dua celah lama, untuk semua game: acak baru sebelum tiap langkah, dan jatah jeda per orang
- [x] Engine: tes skenario, `trading.ts`, tes rahasia, tes acak, neraca koin, dan simulasi sekongkol
- [x] Protokol dan room, termasuk jam per giliran
- [x] Bot dan papan polos
- [x] Dicoba pemilik proyek sebelum lanjut
- [x] Gambar, bunyi, animasi, dan Cara main
- [x] Petak menjadi kota: landmark bertahap, sertifikat, KRL, Pelabuhan, Pembangkit listrik, dan Perusahaan air
- [x] Harga dalam rupiah yang realistis, dua pajak, Penjara, Parkir gratis, Kejutan, dan Kas warga. Mulai di kanan bawah
- [x] E2E, deploy, dan rilis Siji Host 2.1
- [x] Masukan pemain: papan 32 petak, 24 kartu dengan kearifan lokal, modal dan gaji lebih besar, Bank (pinjam, gadai, tebus), sertifikat setelah membeli, dan gambar rumah serta hotel di petak
- [x] Deploy web untuk masukan itu (2 Januari 2027)
- [x] Rilis Siji Host untuk masukan itu (2.3)
- [x] Match selesai saat tinggal satu yang belum bangkrut, asetnya ke penagih sewa, dan dua sertifikat awal
- [x] Tombol Bangun, tanda pemain tanpa nama, dan bar bawah yang tidak menggeser papan
- [x] Dadu tetap di tengah papan, landmark 3D, warna wilayah sendiri, dan harga di atas nama petak
- [x] Deploy web dan rilis Siji Host 2.3 untuk aturan bangkrut (2 Januari 2027)
- [ ] Ditinjau

## 18. Bot di room online

- [x] Room, LAN, dan protokol: bot di kursi kosong, dijalankan server lewat alarm
- [x] Tombol dan tingkat bot di lobi dan Hasil, khusus host
- [x] Tes room dan E2E
- [x] Deploy web (2 Januari 2027)
- [ ] Ditinjau
- [x] Rilis Siji Host 2.4 (3 Januari 2027)

## 19. Juri WANI! dan koneksi lemah

- [x] WANI! minimal tiga orang: kalau yang main dua, orang ketiga menjadi juri khusus
- [x] Peringatan koneksi lemah dan sambung ulang sendiri
- [x] Room kembali ke lobi kalau tinggal bot
- [x] Deploy web dan rilis Siji Host 2.4 (3 Januari 2027)
- [ ] Ditinjau
