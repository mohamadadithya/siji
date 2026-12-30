# Rencana fitur setelah rilis pertama

Catatan untuk tiga fitur yang diminta, belum dikerjakan. `desain-teknis.md` menyebut penonton dan lebih dari dua pemain di luar rilis pertama, jadi ketiganya masuk rilis berikutnya. Setelah rencana ini disetujui, bagian "Keputusan dan cakupan" di `desain-teknis.md` dan daftar tahap di `tugas.md` perlu diperbarui lebih dulu.

Fitur:

1. Aturan main buatan pembuat room.
2. Tiga sampai empat pemain.
3. Penonton: hanya melihat jalannya permainan.

## Urutan yang disarankan

1. **Aturan main sendiri dulu.** Paling kecil dan berdiri sendiri: menambah pilihan di `Rules`, tanpa mengubah bentuk state atau protokol.
2. **Lalu 3–4 pemain.** Perubahan terbesar, menyentuh engine, protokol, room, dan hampir semua layar. Beberapa aturan dari langkah 1 (misalnya tukar tangan) baru bermakna penuh dengan lebih dari dua pemain, jadi keduanya perlu dirancang bersamaan, walau dikerjakan berurutan.
3. **Penonton terakhir.** Tampilan penonton paling mudah dibuat setelah meja sudah mendukung banyak lawan. Kalau dibuat lebih dulu untuk dua pemain, tampilannya harus dibuat ulang.

Setiap langkah dikerjakan sebagai tahap sendiri (seperti `tugas.md`): tes skenario dulu, lalu engine, server, UI, e2e. Setelah itu berhenti untuk ditinjau.

## 1. Aturan main buatan pembuat room

### Bentuknya

Pembuat room memilih dari **katalog aturan yang sudah didukung engine**, bukan menulis aturan bebas. Aturan bebas tidak bisa divalidasi server, padahal server harus memutuskan semua hasil. Pilihan yang ada sekarang (panjang match, empat aturan rumah, batas waktu) menjadi bagian dari katalog yang sama.

Kandidat aturan baru (perlu dipilih, lihat pertanyaan di bawah):

| Aturan | Pilihan | Catatan |
| --- | --- | --- |
| Kartu awal | 5, 7, 10 | Mudah. |
| Target poin | 200, 500, 1000 | Memperluas `points500` menjadi target bebas. |
| +4 boleh di atas +2 | ya/tidak | Sekarang diputuskan tidak boleh; jadi pilihan. |
| Hukuman lupa Siji | 2 atau 4 kartu | Mudah. |
| Tukar tangan 7-0 | ya/tidak | 7: tukar dengan pemain pilihan; 0: semua tangan bergeser searah giliran. Dengan dua pemain keduanya sama. |
| Main di luar giliran | ya/tidak | Kartu yang persis sama boleh dimainkan kapan saja. Butuh penanganan balapan dua pesan di server; paling mahal. |
| Ambil maksimal | 1 atau sampai dapat | Sudah ada sebagai `drawUntil`. |

### Perubahan teknis

- **Engine:** `Rules` mendapat bidang baru dengan nilai bawaan yang sama dengan perilaku sekarang. Setiap aturan punya tes skenario sendiri sebelum diterapkan. Tes acak (fast-check) mencakup kombinasi aturan acak, bukan hanya satu set.
- **Protokol:** skema Valibot untuk `Rules` diperluas, dan server menolak kombinasi yang tidak sah.
- **Room:** state lama di SQLite tidak punya bidang baru, jadi saat dibaca diisi nilai bawaan. Room berumur pendek, tapi pembacaan harus tetap aman.
- **UI:** layar Buat room dan Main di satu HP mendapat bagian "Aturan lanjutan" yang tertutup secara bawaan, supaya pemain baru tidak kewalahan. Lobi dan menu meja menampilkan ringkasan aturan yang aktif. Cara main menandai aturan yang aktif di room ini.
- **Preset:** aturan terakhir disimpan di perangkat (`localStorage`), supaya pembuat room tidak mengatur ulang tiap kali. Tanpa akun, jadi tidak ada preset yang dibagikan.

## 2. Tiga sampai empat pemain

### Perubahan engine (inti pekerjaannya)

Engine sekarang menganggap dua kursi di banyak tempat: `Seat = 0 | 1`, tuple `[x, y]` untuk tangan, skor, `called`, `timeouts`, dan fungsi `other(seat)` di sekitar 20 tempat.

- `Seat` menjadi nomor kursi `0..3`. Jumlah pemain disimpan di state (dari room, 2–4).
- Arah giliran disimpan di state. `next(seat)` menggantikan `other(seat)` dan melewati pemain yang sudah keluar.
- **Balik arah** benar-benar membalik arah (dengan dua pemain tetap sama seperti Lewati). **Lewati** melompati pemain berikutnya.
- **+2 dan +4** mengenai pemain berikutnya. Tumpukan berjalan terus searah sampai ada yang tidak bisa membalas.
- **Tantang +4:** yang menantang adalah pemain yang terkena.
- **Tangkap:** semua lawan bisa menekan Tangkap; yang tercepat diterima server.
- **Skor:** pemenang ronde mendapat jumlah poin semua kartu lawan.
- **Keluar atau tiga kali habis waktu:** dengan dua pemain, lawan langsung menang. Dengan 3–4 pemain perlu keputusan (lihat pertanyaan).
- `PlayerView` berubah dari `opponentCount` menjadi daftar lawan: kursi, jumlah kartu, sudah teriak Siji, sedang tersambung. `revealed` menjadi sisa kartu per lawan. Aturan tetap berlaku: tidak ada kartu lawan sebelum `roundOver`. Tes invariannya diperluas untuk 3 dan 4 pemain.
- Tes: semua tes skenario dua pemain tetap lulus tanpa diubah. Ada skenario baru untuk arah, lewati, dan tumpukan dengan tiga dan empat pemain. Tes 10.000 match acak dijalankan dengan 2, 3, dan 4 pemain.

### Protokol, room, dan UI

- **Room:** jumlah kursi dipilih saat membuat room. Token, nama, dan status tersambung per kursi menjadi array sepanjang jumlah kursi. Room penuh pada jumlah itu.
- **Mulai main:** sekarang otomatis saat pemain kedua masuk. Dengan 3–4 kursi perlu keputusan (lihat pertanyaan).
- **Jeda:** game dijeda kalau ada pemain yang terputus, seperti sekarang. Hitung mundur dan pilihan "akhiri" berlaku untuk pemain yang terputus itu.
- **Satu HP:** tetap bisa untuk 3–4 orang. Oper HP berputar mengikuti arah giliran, dan layar Oper HP menyebut nama berikutnya.
- **Meja:** di HP, lawan diletakkan di atas (satu), atau kiri-atas-kanan (tiga). Tiap lawan berupa kipas kecil dengan nama, jumlah kartu, dan penanda giliran. Panah arah giliran ada di papan kayu. Tata letak laptop memakai ruang samping. Ini butuh gambar layar baru di `docs/layar/` sebelum dibuat.
- **Lobi:** empat kursi. **Hasil:** urutan pemain menurut poin.
- **E2E:** satu match online empat browser, dan satu match empat orang di satu HP.

## 3. Penonton

- **Masuk:** lewat tautan room dengan pilihan "Tonton saja", atau ditawarkan saat room penuh (sekarang muncul error "room penuh").
- **Yang dilihat:** tampilan khusus penonton, `SpectatorView`. Isinya jumlah kartu semua pemain, kartu teratas, warna aktif, giliran, skor, dan sisa dek. **Tidak pernah ada kartu di tangan siapa pun**, kecuali `revealed` di layar Hasil. Aturan ini wajib dites seperti invarian `PlayerView`.
- **Yang tidak bisa dilakukan:** penonton tidak mengirim aksi apa pun selain keluar. Server menolak pesan lain dari koneksi penonton.
- **Server:** koneksi penonton tidak punya kursi. Kalau terputus, game tidak dijeda dan tidak ada hitung mundur. Jumlah penonton per room dibatasi (misalnya 20) supaya biaya Durable Object terkendali. Penonton tidak disimpan di SQLite, hanya koneksi aktif.
- **UI:** meja tanpa tangan dan tombol aksi, dengan label "Kamu menonton". Pemain bisa melihat jumlah penonton di lobi dan menu.
- **Satu HP:** tidak berlaku.

## Pertanyaan yang perlu dijawab sebelum mulai

Semua pertanyaan ini mengubah aturan main, jadi sesuai `CLAUDE.md` perlu jawaban dulu:

1. Aturan mana dari katalog di atas yang masuk? Apakah "main di luar giliran" ikut, mengingat biayanya?
2. Dengan 3–4 pemain, kalau satu pemain keluar atau tiga kali habis waktu: apakah dia dikeluarkan dan sisanya lanjut (kartunya kembali ke dek), atau match selesai?
3. Room 3–4 kursi: mulai otomatis saat penuh, atau pembuat room menekan "Mulai" begitu minimal dua orang masuk?
4. Untuk ronde berikutnya dengan 3–4 pemain: siapa yang mulai? (Usul: pemain setelah pemenang ronde, mengikuti arah.)
5. Bolehkah penonton mengambil kursi yang kosong (misalnya pemain yang keluar)? Apakah pemain diberi tahu ada yang menonton?
6. Apakah penonton juga boleh ada di match satu HP lewat perangkat lain? (Usul: tidak, karena satu HP tidak memakai server.)

## Risiko

- **Ukuran layar HP:** tiga kipas lawan dan tangan sendiri di layar 390 px butuh desain ulang meja yang hati-hati, termasuk target sentuh 44 px.
- **Engine:** perubahan dari tuple dua kursi menyentuh hampir semua fungsi. Tes skenario dua pemain yang ada menjadi jaring pengaman utama, jadi semuanya harus tetap lulus tanpa diubah.
- **Waktu e2e:** match empat pemain jauh lebih panjang, jadi e2e-nya memakai target poin kecil atau satu ronde.
