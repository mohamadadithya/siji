# Rencana fitur setelah rilis pertama

Catatan untuk tiga fitur yang diminta, belum dikerjakan. `desain-teknis.md` menyebut penonton dan lebih dari dua pemain di luar rilis pertama, jadi ketiganya masuk rilis berikutnya. Setelah rencana ini disetujui, bagian "Keputusan dan cakupan" di `desain-teknis.md` dan daftar tahap di `tugas.md` perlu diperbarui lebih dulu.

Fitur:

1. Aturan main buatan pembuat room.
2. Tiga sampai empat pemain.
3. Penonton: hanya melihat jalannya permainan.
4. Game baru: Siji Tumpuk (menara balok).
5. Game baru: Siji WANI! (kartu tantangan).
6. Musik latar yang khas, bisa dimatikan.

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

## Keputusan (dijawab 30 Desember 2026)

1. **Aturan yang masuk katalog:** kartu awal 5/7/10, target poin 200/500/1000, +4 boleh di atas +2, hukuman lupa Siji 2 atau 4 kartu, dan tukar tangan 7-0. "Main di luar giliran" tidak masuk.
2. **Pemain keluar atau tiga kali habis waktu dengan 3–4 pemain:** dia dikeluarkan, kartunya dikocok kembali ke dek, dan match berlanjut selama masih ada minimal dua pemain.
3. **Room 3–4 kursi:** pembuat room menekan Mulai begitu minimal dua orang masuk. Kursi yang kosong tidak dipakai.
4. **Ronde berikutnya dengan 3–4 pemain:** pemain setelah pemenang ronde, mengikuti arah giliran, jalan lebih dulu. Dengan dua pemain hasilnya sama dengan aturan sekarang (yang kalah jalan lebih dulu).
5. **Penonton tidak pernah mengambil kursi.** Hanya menonton.
6. **Penonton hanya untuk room online,** tidak untuk match satu HP.

## Risiko

- **Ukuran layar HP:** tiga kipas lawan dan tangan sendiri di layar 390 px butuh desain ulang meja yang hati-hati, termasuk target sentuh 44 px.
- **Engine:** perubahan dari tuple dua kursi menyentuh hampir semua fungsi. Tes skenario dua pemain yang ada menjadi jaring pengaman utama, jadi semuanya harus tetap lulus tanpa diubah.
- **Waktu e2e:** match empat pemain jauh lebih panjang, jadi e2e-nya memakai target poin kecil atau satu ronde.

## 4 dan 5. Game baru: Siji Tumpuk dan Siji WANI!

Keduanya dicatat 30 Desember 2026, belum dirancang rinci. Keduanya dikerjakan setelah fitur 1–3, karena butuh 3–4 pemain dan room yang sudah matang.

**Batas yang berlaku untuk keduanya:** yang diambil hanya jenis permainannya, yaitu menara balok bergiliran dan kartu tantangan. Nama, aturan tertulis, gambar, dan tampilan produk aslinya tidak dipakai. Aturan `CLAUDE.md` tentang nama dan gambar UNO juga berlaku untuk "Stacko" dan "Dare". Keduanya juga merek dagang Mattel, jadi tidak muncul di kode, UI, metadata, aset, maupun materi promosi. Mekaniknya dirancang sendiri dengan tokoh dan warna Siji, lalu dicek ulang di daftar "sebelum rilis publik".

### Siji Tumpuk: menara balok

Ide dasar: pemain bergiliran menarik satu balok dari menara dan menaruhnya di puncak. Warna balok yang boleh ditarik ditentukan oleh dadu atau kartu. Yang merobohkan menara kalah.

- **Ini game yang sama sekali berbeda dari Siji kartu.** Inti permainannya fisika (menara bisa goyah dan roboh) dan keterampilan jari, bukan aturan kartu. Engine kartu sekarang tidak bisa dipakai ulang. Yang bisa dipakai ulang: room, kursi, sambung ulang, lobi, penonton, dan gaya visual.
- **Masalah teknis terbesar: server harus memutuskan hasil.** Kalau fisika dihitung di browser, pemain bisa curang. Ada dua pilihan, dan ini harus diputuskan dulu:
  - **Fisika di server.** Server menjalankan simulasi deterministik, klien hanya mengirim "tarik balok X dengan gerakan Y". Adil, tapi berat untuk Durable Object, dan butuh pustaka fisika yang deterministik.
  - **Tanpa fisika sungguhan.** Setiap balok yang ditarik menambah "goyangan" menurut aturan dan rngState. Server memutuskan kapan menara roboh. Mudah dan tetap adil, tapi terasa seperti game peluang, bukan keterampilan.
- **Tampilan:** menara 3D atau isometrik di layar HP, dengan gerakan tarik yang bisa dipakai dengan satu jari dan juga lewat keyboard. Ini butuh desain layar baru di `docs/layar/`.

### Siji WANI!: kartu tantangan

Ide dasar: permainan Siji biasa, ditambah kartu tantangan. Saat kartu tertentu dimainkan, pemain berikutnya memilih: mengerjakan tantangan, atau menolak dan menerima hukuman kartu.

- **Bisa dibangun di atas engine sekarang,** sebagai mode atau set aturan baru, sama seperti katalog aturan di fitur 1.
- **Masalah utama: server tidak bisa menilai tantangan sungguhan** (bernyanyi, menirukan sesuatu). Pilihannya:
  - Pemain lain memilih "berhasil/gagal" lewat tombol, dan suara terbanyak menang. Butuh 3–4 pemain supaya adil.
  - Hanya tantangan yang bisa dinilai engine. Contoh: "mainkan dua kartu sekaligus", atau "tebak warna kartu teratas dek". Adil dan otomatis, tapi kurang lucu.
- **Teks tantangan** ditulis sendiri dalam bahasa Indonesia, di `strings.ts`, aman untuk semua umur, dan tidak meminta pemain melakukan hal berbahaya.
- **Tambahan kartu:** kartu baru (wajah, warna, poin) harus digambar dengan gaya `referensi/`. Menambah kartu ke dek juga mengubah `buildDeck` dan tes jumlah kartu.

### Pertanyaan sebelum merancang

1. **Siji Tumpuk:** fisika di server atau goyangan menurut aturan?
2. **Siji Tumpuk:** satu HP saja, online, atau keduanya?
3. **Siji WANI!:** tantangan dinilai oleh suara pemain lain, atau hanya tantangan yang bisa dinilai engine?
4. **Nama:** "Tumpuk" sudah dipakai untuk aturan "Tumpuk +2 dan +4". Tetap "Siji Tumpuk", atau nama lain (misalnya "Siji Menara")?

## 6. Musik latar

Dicatat 30 Desember 2026. Tujuannya satu lagu pendek yang khas dan mudah diingat, menjadi "suara" Siji, dan bisa dimatikan.

- **Lagunya dibuat sendiri,** tidak meniru lagu yang sudah ada. Gayanya ceria dan memantul seperti gaya visual Siji, dengan satu motif nada pendek (4–6 nada) yang diulang. Motif yang sama bisa dipakai di bunyi menang dan di layar Beranda, supaya mudah diingat.
- **Dua cara membuatnya:**
  - **Disintesis dengan Web Audio,** seperti bunyi efek sekarang. Tanpa file audio, ukurannya hanya beberapa KB, tapi suaranya sederhana, seperti chiptune.
  - **File audio rekaman** (OGG/MP3, diputar berulang). Suaranya lebih kaya, tapi menambah ratusan KB unduhan, dan butuh komposer atau musik bebas lisensi dengan izin yang jelas.
- **Pengaturan:** saklar "Musik" terpisah dari saklar "Suara dan getar" di menu meja, dan juga ada di Beranda. Pilihannya disimpan di perangkat. Teksnya di `strings.ts`.
- **Aturan browser:** musik baru bisa mulai setelah pemain menyentuh layar sekali. Musik berhenti saat tab disembunyikan atau HP terkunci, dan volumenya lebih pelan daripada bunyi efek.
- **Aksesibilitas:** musik tidak boleh menjadi satu-satunya penanda apa pun, dan bisa dimatikan dengan satu ketukan atau tombol keyboard.

**Pertanyaan sebelum mulai:**

1. Musik menyala secara bawaan, atau mati sampai pemain menyalakannya?
2. Musik diputar di semua layar, atau hanya di meja main?
3. Disintesis (ringan, gaya chiptune) atau file rekaman (lebih kaya, lebih berat)?
