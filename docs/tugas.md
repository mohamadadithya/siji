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

- [ ] Halaman cara main, bisa dibuka dari beranda dan menu meja main tanpa menghentikan match
- [ ] Gerak, suara, dan getar sesuai tabel "Gerak dan suara", dengan tombol matikan suara
- [ ] Tampilan laptop dan pintasan keyboard
- [ ] Uji dengan orang yang belum pernah melihat gamenya

## 5. Siap publik

- [ ] Batas percobaan masuk per IP
- [ ] Judul, deskripsi, ikon, dan gambar pratinjau tautan
- [ ] Rilis ke Cloudflare dan domain
- [ ] Daftar cek "sebelum rilis publik" di dokumen desain

## 6. LAN offline

- [ ] `apps/lan`: satu perintah menyalakan server, menampilkan alamat dan QR
- [ ] Dua HP bisa main dengan internet dimatikan
