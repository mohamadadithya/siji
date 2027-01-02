# Rencana fitur setelah rilis pertama

Catatan untuk tiga fitur yang diminta, belum dikerjakan. `desain-teknis.md` menyebut penonton dan lebih dari dua pemain di luar rilis pertama, jadi ketiganya masuk rilis berikutnya. Setelah rencana ini disetujui, bagian "Keputusan dan cakupan" di `desain-teknis.md` dan daftar tahap di `tugas.md` perlu diperbarui lebih dulu.

Fitur:

1. Aturan main buatan pembuat room.
2. Tiga sampai empat pemain.
3. Penonton: hanya melihat jalannya permainan.
4. ~~Game baru: Siji Tumpuk (menara balok).~~ Dibatalkan 31 Desember 2026.
5. Game baru: Siji WANI! (kartu tantangan).
6. Musik latar yang khas, bisa dimatikan.
7. Aplikasi Android: HP jadi server lewat hotspot, tanpa internet.
8. Game baru: Siji Ngitung (mencocokkan dan menjumlahkan angka).
9. Game baru: Siji Nolak (ambil jajanannya, atau bayar untuk menolak).
10. Lawan bot: main sendirian melawan komputer.
11. Game baru: Siji-do (balapan pulang di papan, semacam ludo).
12. Game baru: Siji Juragan (jual-beli kota di papan).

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

Keduanya dicatat 30 Desember 2026. Siji Tumpuk dibatalkan, Siji WANI! sudah dirancang. Keduanya dikerjakan setelah fitur 1–3, karena butuh 3–4 pemain dan room yang sudah matang.

**Batas yang berlaku untuk keduanya:** yang diambil hanya jenis permainannya, yaitu menara balok bergiliran dan kartu tantangan. Nama, aturan tertulis, gambar, dan tampilan produk aslinya tidak dipakai. Aturan `CLAUDE.md` tentang nama dan gambar UNO juga berlaku untuk "Stacko" dan "Dare". Keduanya juga merek dagang Mattel, jadi tidak muncul di kode, UI, metadata, aset, maupun materi promosi. Mekaniknya dirancang sendiri dengan tokoh dan warna Siji, lalu dicek ulang di daftar "sebelum rilis publik".

### Siji Tumpuk: menara balok (dibatalkan)

Dibatalkan pemilik proyek pada 31 Desember 2026, setelah sempat berganti nama menjadi Siji Numpuk. Alasannya: menara balok kurang seru kalau bukan benda fisik. Rancangan, aturan, dan halaman percobaannya ada di riwayat git, commit `deb6d38`.

### Siji WANI!: kartu tantangan

Siji biasa ditambah kartu WANI!. Pemain yang memainkannya menantang pemain berikutnya: kerjakan aksi nyata di depan yang lain, atau menolak dan mengambil kartu.

**Status (31 Desember 2026):** rancangan disetujui pemilik proyek, termasuk semua butir yang awalnya usulan.

#### Aturan

- **Bentuknya aturan rumah,** pilihan "Siji WANI!" di pengaturan: mati, **sekumpul**, atau **jarak jauh**. Bukan game terpisah.
- **Kartu:** dek ditambah 4 kartu liar WANI!. Kartu ini boleh dimainkan kapan saja, dan pemainnya memilih warna. Poinnya 50, sama seperti kartu liar.
- **Yang ditantang** adalah pemain berikutnya searah giliran. Tantangannya langsung terbaca semua orang, baru ia memilih **Wani!** atau **Nyerah**.
- **Juri** adalah semua pemain yang masih main, selain pelempar dan yang ditantang.
- **Akibatnya:** menyerah ambil 2 kartu, gagal ambil 4. Kalau berhasil, ia membuang 1 kartu pilihannya, tanpa harus cocok. Setelah itu giliran pindah ke pemain sesudahnya, seperti pada +2.
- **Kartu buangan hadiah** masuk ke bawah tumpukan buang. Kartu teratas, warna aktif, dan efek kartu tidak berubah.
- **Hadiah tidak bisa memenangkan ronde.** Kalau kartunya tinggal satu, ia tidak membuang apa pun. Kalau hadiah membuat kartunya tinggal satu, ia harus menekan "Siji!" seperti biasa.
- **WANI! sebagai kartu terakhir** langsung memenangkan ronde, tanpa tantangan.
- **Minimal tiga orang.** Kalau yang main cuma dua, orang ketiga menjadi juri khusus, dengan 20 tantangan satu lawan satu sendiri. Sebelum 3 Januari 2027, penantangnya yang menilai.
- **Tidak bisa digabung dengan Main tim,** karena semua juri berpihak.
- **Aturan Tumpuk dan Tantang** tidak berlaku untuk WANI!.

**Main jarak jauh.** Juri harus bisa melihat atau mendengar aksinya, padahal Siji tidak punya suara dan video. Karena itu pilihan "jarak jauh" hanya mengundi tantangan kata-kata, yang bisa dikerjakan dan dinilai lewat chat room. Pilihan "sekumpul" mengundi semua tantangan, untuk pemain di satu tempat atau yang sambil telepon video. Di satu HP hanya ada "sekumpul", karena tidak ada chat.

#### Algoritma

Tetap di engine kartu yang ada, TypeScript murni, tanpa dependensi baru.

**1. Alur giliran**

```mermaid
stateDiagram-v2
  turn --> dared: main WANI!, tantangan diundi
  dared --> turn: nyerah, ambil 2
  dared --> judging: wani
  judging --> turn: gagal, ambil 4
  judging --> reward: berhasil
  judging --> turn: berhasil, kartu tinggal satu
  reward --> turn: buang 1 kartu
```

Selama `dared`, `judging`, dan `reward`, `turn` tetap menunjuk pemain yang ditantang. Dengan begitu batas waktu, jeda, dan sambung ulang memakai jalur yang sudah ada.

**2. Undi tantangan tanpa pengulangan.** Engine hanya tahu nomor tantangan; teksnya di `strings.ts`. Nomor 0–19 berisi tantangan kata-kata, jadi "jarak jauh" mengundi dari nomor itu saja. Nomor diambil acak lewat `rngState` dari yang belum muncul di room itu. Kalau semua sudah muncul, daftarnya dikosongkan kecuali yang terakhir, jadi tidak pernah ada tantangan yang sama dua kali berturut-turut. Daftarnya tetap terbawa ke match berikutnya.

**3. Suara juri.** Dengan `n` juri, `b` suara berhasil, dan `g` suara gagal:

```
2 × b ≥ n   berhasil, langsung diputuskan
2 × g > n   gagal, langsung diputuskan
waktu habis: berhasil kalau b ≥ g, selain itu gagal
```

- Seri menguntungkan yang berani, dan juri yang diam dihitung abstain.
- Keputusan keluar begitu hasilnya tidak bisa berubah lagi, jadi tidak perlu menunggu semua juri.
- Tiap juri memilih sekali. Sebelum diputuskan, yang terlihat hanya siapa yang sudah memilih, bukan pilihannya, supaya juri tidak saling ikut.
- Kalau juri keluar, `n` dihitung ulang. Kalau tidak ada juri tersisa, tantangannya batal dan yang ditantang mendapat giliran biasa.

**4. Taruhan.** Dihitung dalam jumlah kartu, menyerah bernilai −2, gagal −4, dan berhasil +1. Mencoba lebih menguntungkan kalau peluang berhasilnya di atas 40%, karena `p × 1 − 4 × (1 − p) > −2` berarti `p > 0,4`. Jadi tantangan sebaiknya terasa sulit tetapi mungkin.

**5. Batas waktu**

| Fase | Waktu | Kalau habis |
| --- | --- | --- |
| `dared` | batas waktu giliran | dianggap menyerah, dan dihitung sebagai habis waktu |
| `judging` | selalu 60 detik, juga kalau batas waktu giliran mati | diputuskan dengan suara yang ada; tidak dihitung sebagai habis waktu |
| `reward` | batas waktu giliran | hadiah hangus, dan dihitung sebagai habis waktu |

Suara juri tidak mengulang hitungan waktu.

**6. Pemain keluar.** Kalau yang ditantang keluar, tantangan batal dan giliran pindah. Kalau pelempar keluar, tantangan tetap jalan.

**Berapa sering muncul:** di simulasi 1.000 match per baris, dengan kartu liar biasa yang jumlahnya sama-sama 4 sebagai pembanding, satu ronde berisi rata-rata 3,2 kartu (3 pemain), 3,6 (4 pemain), 4,5 (6 pemain), dan 7,0 (10 pemain). Ronde tanpa kartu itu 6% dengan 3 pemain dan 1% dengan 6 pemain. Pemain simulasi memilih langkah acak, jadi ronde sungguhan lebih pendek dan angkanya sedikit lebih kecil.

#### State, view, dan protokol

```ts
type Rules = { /* ... */ dare: 'off' | 'together' | 'remote' };
type ActionKind = /* ... */ | 'dare'; // kartu WANI!, warna null
type Phase = /* ... */ | 'dared' | 'judging' | 'reward';

type Dare = {
  challenge: number;           // nomor tantangan, teksnya di strings.ts
  from: Seat;                  // pelempar
  votes: (boolean | null)[];   // per kursi, rahasia sampai diputuskan
};
// GameState mendapat: dare: Dare | null; daresSeen: number[]
```

- `PlayerView` dan `SpectatorView` mendapat `dare` dengan `voted: boolean[]` sebagai ganti `votes`. `daresSeen` tidak dikirim. Harus ada tes bahwa isi suara tidak bocor sebelum diputuskan.
- **Pesan baru dari klien:** `answerDare` (`brave`, `rev`), `vote` (`success`, `challenge`), dan `dropCard` (`cardId`, `rev`).
- `vote` tidak membawa `rev`, karena suara juri lain menaikkan `rev` dan membuat suara yang datang bersamaan tertolak. Sebagai gantinya server mencocokkan nomor tantangannya.
- **Kejadian baru:** `dared`, `dareAnswered`, `voted` (tanpa isi suaranya), `judged` (dengan jumlah suara), dan `droppedCard`.
- **Dek disusun ulang saat match dimulai,** kalau kartu WANI! perlu masuk atau keluar karena aturan atau jumlah pemain berubah.
- **Room lama** tidak punya `dare`, `daresSeen`, dan aturannya, jadi dibaca sebagai mati.

#### Satu HP

Yang ditantang menerima HP dan memilih seperti biasa. Saat dinilai, layar tidak menampilkan kartu siapa pun, dan meja sepakat lalu menekan **Berhasil** atau **Gagal** sekali. Adapter lokal mengirimnya sebagai suara semua juri, jadi aturannya tetap satu di engine.

#### Isi tantangan

Empat puluh tantangan di `strings.ts`, 20 di antaranya tantangan kata-kata, ditulis sendiri dan ditinjau pemilik proyek. Syaratnya:

- Selesai dalam 30 detik, sambil duduk, tanpa alat.
- Berhasil atau gagalnya jelas. "Sebut 5 nama buah dalam 10 detik" bisa dinilai, "jadi lucu" tidak.
- Lucu karena situasinya: tugasnya konyol, tetapi harus dikerjakan dengan serius. Banyak yang gagal kalau pemainnya sendiri tertawa, jadi lucu dan sulitnya datang bersamaan.
- Aman untuk semua umur: tidak berbahaya, tidak menyentuh orang lain, tidak mempermalukan, dan tidak meminta data pribadi.
- Tidak sama dengan 60 kartu "Jujur atau Berani", karena keduanya bisa menyala bersama.

#### Yang perlu digambar

Kartu WANI! dengan karakter baru di `apps/web/src/cards/`, lalu tiga keadaan layar: ditantang, dinilai (yang ditantang, juri, pelempar, dan penonton melihat hal yang berbeda), dan memilih kartu hadiah.

#### Urutan kerja

1. **Engine.** Tes skenario dulu, lalu aturan. Selesai kalau semua tes Siji lama lulus, tes rahasia mencakup suara juri, dan 10.000 match acak menyertakan aturan `dare`.
2. **Room.** Protokol, batas waktu 60 detik, Worker, LAN, dan sandbox Siji Host.
3. **Isi.** Empat puluh tantangan, ditinjau pemilik proyek.
4. **Layar.** Kartu, tiga keadaan layar, satu HP, penonton, dan keyboard.
5. **Rasa main.** Bunyi, getar, animasi, Cara main, dan ringkasan aturan di lobi.
6. **E2E dan rilis.** Satu match online tiga browser dengan WANI!, lalu deploy dan Siji Host baru.

## 6. Musik latar

Dicatat 30 Desember 2026. Tujuannya satu lagu pendek yang khas dan mudah diingat, menjadi "suara" Siji, dan bisa dimatikan.

- **Lagunya dibuat sendiri,** tidak meniru lagu yang sudah ada. Gayanya ceria dan memantul seperti gaya visual Siji, dengan satu motif nada pendek (4–6 nada) yang diulang. Motif yang sama bisa dipakai di bunyi menang dan di layar Beranda, supaya mudah diingat.
- **Dua cara membuatnya:**
  - **Disintesis dengan Web Audio,** seperti bunyi efek sekarang. Tanpa file audio, ukurannya hanya beberapa KB, tapi suaranya sederhana, seperti chiptune.
  - **File audio rekaman** (OGG/MP3, diputar berulang). Suaranya lebih kaya, tapi menambah ratusan KB unduhan, dan butuh komposer atau musik bebas lisensi dengan izin yang jelas.
- **Pengaturan:** saklar "Musik" terpisah dari saklar "Suara dan getar" di menu meja, dan juga ada di Beranda. Pilihannya disimpan di perangkat. Teksnya di `strings.ts`.
- **Aturan browser:** musik baru bisa mulai setelah pemain menyentuh layar sekali. Musik berhenti saat tab disembunyikan atau HP terkunci, dan volumenya lebih pelan daripada bunyi efek.
- **Aksesibilitas:** musik tidak boleh menjadi satu-satunya penanda apa pun, dan bisa dimatikan dengan satu ketukan atau tombol keyboard.

**Keputusan (30 Desember 2026):** fitur ini dikerjakan berikutnya, dan musiknya disintesis dengan Web Audio. Tidak memakai Magnific atau layanan AI lain, dan tidak ada file audio rekaman.

**Jawaban (30 Desember 2026):**

- **Musik menyala secara bawaan.** Browser baru mengizinkan suara setelah sentuhan atau tombol pertama, jadi musik mulai saat itu. Pemain yang mematikannya tetap mati di kunjungan berikutnya.
- ~~**Musik diputar di semua halaman kecuali saat bermain.**~~ Diganti keputusan di bawah.

**Keputusan baru (30 Desember 2026):** musik memakai file rekaman, bukan sintesis langsung di browser. File-file itu tetap dibuat sendiri dengan skrip `apps/web/scripts/music.mjs` (sintesis yang dirender ke file), tanpa Magnific atau layanan AI lain. Pemilik proyek memilih dari enam kandidat:

- **"Pasar Ceria"** (marimba, ukulele, 120 bpm) diputar di semua halaman di luar game, termasuk lobi.
- **"Santai Sore"** (electric piano, swing, 92 bpm) diputar di dalam game.
- **Layar hasil tanpa musik latar,** hanya jingle menang atau kalah, yang juga diganti dengan jingle baru.
- **Jingle "Siji!"** diputar di layar splash baru: logo Siji dan tombol "Ketuk untuk mulai". Ketukan itu memutar jingle, lalu Beranda muncul. Splash tampil setiap kali aplikasi dibuka di alamat utama, sekali per tab. Tautan room langsung masuk tanpa splash.

## 7. Aplikasi Android: HP jadi server lewat hotspot

Dicatat 30 Desember 2026. Mode LAN (`pnpm lan`) butuh laptop, Node, dan terminal, jadi tidak cocok untuk pemain awam. Di aplikasi ini, satu HP Android menyalakan hotspot dan menjalankan room, lalu HP lain cukup menyambung ke hotspot itu dan membuka Siji di browser. HP lain tidak perlu memasang apa pun, termasuk iPhone.

Syarat utamanya: aplikasi kecil, dan tanpa Node.

### Kenapa harus aplikasi

Browser tidak bisa membuka port atau menerima sambungan masuk, jadi HP host tidak bisa menjadi server lewat situs web saja. Harus ada aplikasi asli, minimal untuk server HTTP dan WebSocket.

iPhone tidak bisa menjadi host, karena iOS tidak mengizinkan aplikasi menyalakan hotspot atau menjalankan server di latar belakang dengan andal. iPhone tetap bisa ikut main sebagai pemain.

### Rancangan supaya tetap ringan

Ukuran hasil build sekarang: web app sekitar 412 KB (JS 180 KB, font 92 KB, suara 32 KB), dan aturan room (`room.ts` beserta engine) hanya sekitar 22 KB setelah dibundel dan diminifikasi. Jadi yang membuat aplikasi berat hanyalah runtime yang ikut dibawa, bukan Siji sendiri.

| Bagian | Pilihan | Alasan | Ditolak |
| --- | --- | --- | --- |
| Aturan game dan room | Bundel JS 24 KB (`apps/lan/dist/room-host.js`) dijalankan di `WebView` tersembunyi | Memakai Android System WebView yang sudah ada di HP, tanpa pustaka tambahan dan tanpa runtime sendiri. Jalan juga di Android 8–9 yang WebView-nya dari Chrome | Node di dalam aplikasi (nodejs-mobile, menambah puluhan MB). Menulis ulang aturan ke Java (dua sumber aturan, pasti berbeda lama-lama). `androidx.javascriptengine` (`JavaScriptSandbox`): proses terpisah, tapi menarik AAR AndroidX dan belum terbukti di Android 8–9 |
| Server HTTP dan WebSocket | Java dengan pustaka kecil, misalnya NanoHTTPD dan modul WebSocket-nya (sekitar 100 KB) | Kecil dan cukup untuk beberapa pemain | Ktor (beberapa MB) |
| Tampilan host | Satu layar: halaman `/host` dari web app yang sama, dibuka di `WebView` aplikasi. Isinya status server, QR dan alamat, tombol salin alamat, "Main di browser", dan "Matikan server". Host main di browser seperti pemain lain | Memakai font, warna, karakter kartu, QR, dan teks yang sudah ada, jadi tidak ada UI yang digambar ulang di Java. QR Wi-Fi di langkah 4 bisa memakai `qrPath` yang sama | Layar native Java (dicoba, terlihat seperti UI Android dasar). Game di `WebView` aplikasi (dicoba, share dan tombol kembali harus dijembatani sendiri). Capacitor atau React Native |
| Web app | Hasil `pnpm build` disalin ke `assets/` aplikasi | Satu sumber tampilan untuk semua mode | |
| QR | Digambar web app dengan `qrPath` yang sudah ada | Tanpa pustaka QR di Java (zxing sekitar 500 KB) | |

Perkiraan ukuran APK: 2–4 MB setelah R8. Targetnya di bawah 5 MB.

Bundel room diperlakukan seperti berjalan di JavaScript murni, tanpa timer, jaringan, atau penyimpanan, walau `WebView` sebenarnya punya. Ini cocok dengan bentuk `room.ts` sekarang: semua fungsinya menerima `now` dari luar, dan batas waktu giliran dihitung lewat `nextAlarm` dan `wake`. Jadi pembagiannya:

- **Java:** socket, file, timer (`Handler`), hotspot, dan layanan latar depan.
- **JavaScript:** semua keputusan aturan.

Pesan dikirim bolak-balik sebagai teks JSON.

### Satu inti room untuk Node dan Android

Logika di `apps/lan/src/server.ts` (kursi tiap sambungan, `publish`, urutan pemeriksaan pesan, penonton, alarm) jangan sampai ditulis ulang di Java. Langkah pertama: pisahkan inti itu menjadi modul murni tanpa `ws` dan `http`, berbentuk peristiwa masuk dan perintah keluar.

- **Masuk:** buat room, sambungan dibuka, pesan diterima, sambungan ditutup, alarm berbunyi. Semuanya membawa `now`.
- **Keluar:** daftar "kirim pesan ini ke sambungan X", "tutup sambungan X", dan "jadwalkan alarm pada waktu T".

Server Node LAN dan aplikasi Android hanya menjadi adapter tipis di atas inti yang sama, dan tes `apps/lan` ikut menjaga keduanya. Kode acak (kode room, token, seed) diberikan dari luar. Kalau tidak, aturannya harus memakai `crypto.getRandomValues` yang mungkin tidak ada di sandbox.

### Alur host dan pemain

Pemain tetap butuh dua langkah: sambung ke Wi-Fi host, lalu membuka game. Keduanya lewat scan QR, jadi tidak ada yang perlu diketik selain nama.

**Host:**

1. Buka aplikasi, lalu tekan "Main". Aplikasi menyalakan hotspot lewat `WifiManager.startLocalOnlyHotspot` (nama dan sandi acak, tanpa membagikan kuota), lalu membuat room.
2. Layar "Ajak teman" menampilkan dua QR berurutan dengan nomor langkah: Wi-Fi di atas, room di bawah. QR room baru muncul setelah room dibuat.
3. Host menekan "Buka di browser" dan main di Chrome seperti pemain lain. Server tetap menyala di latar belakang lewat foreground service.

**Pemain:**

1. **Scan QR Wi-Fi** (`WIFI:T:WPA;S:<nama>;P:<sandi>;;`). Kamera iPhone dan kamera Android 10 ke atas langsung menawarkan sambungan tanpa mengetik sandi. Nama dan sandi juga ditulis besar sebagai teks, untuk HP Android 8–9 yang kameranya tidak membaca QR Wi-Fi.
2. **Scan QR room.** Ini QR lobi yang sudah ada, berisi `http://<IP host>:<port>/?room=KODE`, jadi pemain langsung sampai di layar isi nama tanpa mengetik kode. Aplikasi membuka browser host di alamat IP, bukan `127.0.0.1`, jadi tautan di QR lobi sudah memakai IP yang bisa dibuka HP lain.
3. Isi nama, lalu main.

Layar harus jelas soal urutan: kalau QR room di-scan sebelum tersambung ke Wi-Fi host, halamannya tidak terbuka. Layar bantuan pemain juga menyebut "tetap sambungkan walau tanpa internet", karena beberapa HP menawarkan pindah ke data seluler.

**Kalau semua orang sudah di satu Wi-Fi:** pilihan "Pakai Wi-Fi yang sudah ada" melewati hotspot dan QR Wi-Fi, jadi cukup QR room. Pilihan ini juga menjadi cadangan untuk HP yang menolak hotspot lokal.

**Kenapa tidak bisa satu scan:**

- **Portal masuk ala Wi-Fi hotel** (halaman terbuka otomatis setelah tersambung) butuh kendali atas DNS dan port 80. Aplikasi tanpa root tidak bisa mengaturnya di hotspot lokal. Jendela portal juga berupa browser mini yang bisa tertutup sendiri dan tidak menyimpan data, jadi buruk untuk game.
- **Alamat tetap seperti `siji.local`** tidak andal. Android 11 ke atas mengacak rentang IP hotspot lokal, dan dukungan `.local` di HP tidak merata. Jadi alamat dan port (di atas 1024, misalnya 3000) selalu dibawa lewat QR.

### Batasan dan risiko

- **Izin:** hotspot lokal butuh izin `NEARBY_WIFI_DEVICES` (Android 13 ke atas) atau lokasi (Android 8–12).
- **Wi-Fi host terputus:** di sebagian HP, Wi-Fi host terputus selama hotspot lokal menyala. Itu tidak masalah, karena mode ini memang tanpa internet.
- **Hotspot tanpa internet:** beberapa HP pemain otomatis pindah ke data seluler. Biasanya alamat lokal tetap lewat Wi-Fi, tapi harus diuji di beberapa merek. Layar bantuan perlu menyebut "tetap sambungkan walau tanpa internet".
- **Server terhenti di latar belakang:** sebagian merek (Xiaomi, Oppo, Vivo) mematikan aplikasi di latar belakang. Server berjalan di foreground service dengan notifikasi tetap, dan host diminta tidak menutup aplikasi.
- **Dukungan perangkat (dicek di kode sumber AndroidX, 30 Desember 2026):**
  - Bagian ini awalnya untuk `androidx.javascriptengine`, yang tidak jadi dipakai (lihat keputusan 30 Desember 2026 di bawah).
  - `WebView` ada di semua HP Android 8 ke atas. Di Android 8–9 sering disediakan oleh aplikasi Chrome, dan tetap jalan.
  - `WebView` tersembunyi terikat ke proses aplikasi, bukan proses terpisah. Supaya tidak berhenti saat host pindah ke browser, server dan `WebView` itu dipegang foreground service bertipe `specialUse` (Android 14 ke atas mewajibkan tipe).
- **Fitur yang hilang di `http://`:** pasang PWA, share, dan clipboard tidak tersedia di browser (sudah tercatat di bagian LAN). Tombol "Bagikan tautan" dan "Kirim ulang tautan" disembunyikan kalau keduanya tidak ada; QR dan kode tetap tampil.
- **Teks UI:** teks layar aplikasi dan notifikasi ada di bagian `android` di `strings.ts`. Supaya tetap satu sumber, `strings.xml` dibuat dari `strings.ts` saat build.
- **Paket baru:** `apps/android` (Java, dibangun dengan skrip shell langsung memanggil `aapt2`, `javac`, `d8`, `zipalign`, dan `apksigner` dari Android SDK, tanpa Gradle). Butuh JDK 17 dan Android SDK. Tes Vitest tetap menjaga aturannya, termasuk bundel di konteks tanpa `crypto` dan timer. Di HP cukup uji manual: dua sambungan masuk, lalu match dimulai.

### Urutan kerja

1. Pisahkan inti room dari `apps/lan/src/server.ts`, dengan tes yang sudah ada tetap hijau.
2. Bundel inti itu menjadi satu file JS tanpa API Node, lalu tes bundel itu dengan Vitest dalam mode tanpa `crypto` dan timer.
3. Buat kerangka aplikasi Android: `WebView` untuk tampilan, server NanoHTTPD, dan `WebView` tersembunyi yang memuat bundel. Uji dengan Wi-Fi biasa.
4. Tambahkan hotspot lokal dan QR Wi-Fi di halaman `/host`. Selesai 30 Desember 2026, lihat `docs/keputusan.md`.
5. Uji di beberapa merek HP, ukur ukuran APK, lalu buat APK bertanda tangan untuk diunduh langsung. APK rilis 1.0 berukuran 2,5 MB, dirilis lewat tag `v1.0`, dan bisa diunduh dari `/unduh`. Yang tersisa: uji di HP Android 8–10 dan merek lain.

**Keputusan (dijawab 30 Desember 2026):**

- **Distribusi:** file APK langsung untuk saat ini, belum lewat Play Store. Pengguna perlu mengizinkan pemasangan dari sumber tidak dikenal, jadi halaman unduhan harus menjelaskan caranya. Kunci tanda tangan APK disimpan aman di luar repo. Pembaruan harus ditandatangani dengan kunci yang sama, karena kalau kunci hilang, pengguna harus menghapus aplikasi dulu.
- **Nama dan ikon:** "Siji Host", dengan ikon Siji yang sudah ada.
- **Versi Android:** mulai Android 8 (API 26), versi pertama yang punya `startLocalOnlyHotspot`. Nama dan sandi hotspot dibaca dari `SoftApConfiguration` di Android 11 ke atas, dan dari `WifiConfiguration` di Android 8–10. Uji minimal di satu HP Android 8–10 dan satu HP Android 13 ke atas.
- **Mesin aturan dan build (dijawab 30 Desember 2026):** aturan room berjalan di `WebView` tersembunyi, bukan `JavaScriptSandbox`, dan aplikasi ditulis dengan Java lalu dibangun dengan skrip shell tanpa Gradle. Tujuannya build lebih cepat dan APK lebih kecil: dependensinya hanya NanoHTTPD, tanpa stdlib Kotlin dan AAR AndroidX. Harganya, mesin aturan tidak lagi di proses terpisah, jadi foreground service wajib.
- **Host main di browser (dijawab 30 Desember 2026):** aplikasi hanya menyalakan server. Host membuka Siji di browser seperti pemain lain, jadi foreground service dipakai sejak langkah 3, bukan langkah 4.

## 8. Game baru: Siji Ngitung

Dicatat 31 Desember 2026. Pemain menghabiskan kartu dengan mencocokkan angka ke kartu di etalase, memakai satu kartu yang angkanya sama atau dua kartu yang jumlahnya sama.

**Status (31 Desember 2026):** rancangan disetujui pemilik proyek. Engine, room, kartu, dan layar sudah selesai. Bunyi, animasi, dan Cara main belum.

**Batasnya sama seperti WANI!:** yang diambil hanya jenis permainannya. DOS adalah merek dagang Mattel, jadi nama, aturan tertulis, dan gambarnya tidak muncul di kode, UI, metadata, aset, maupun materi promosi.

### Aturan

- **Tujuan:** habiskan kartu di tangan lebih dulu.
- **Etalase:** baris kartu terbuka di tengah meja. Awalnya dua kartu, paling banyak enam.
- **Dek 108 kartu:**

| Kartu | Jumlah | Nilai saat dicocokkan | Poin |
| --- | --- | --- | --- |
| Angka 1, 3, 4, 5 | 3 per warna, total 48 | angkanya | angkanya |
| Angka 6 sampai 10 | 2 per warna, total 40 | angkanya | angkanya |
| Bebas (punya warna) | 2 per warna, total 8 | 1 sampai 10, mana saja yang pas | 40 |
| Loro (tanpa warna) | 12 | selalu 2, warnanya mengikuti | 20 |

- **Mencocokkan:** pilih satu kartu etalase, lalu mainkan satu kartu berangka sama (**cocok satu**) atau dua kartu yang jumlahnya sama (**cocok dua**). Warna tidak harus sama.
- **Dalam satu giliran** pemain boleh mencocokkan beberapa kartu etalase, tetapi tiap kartu etalase hanya sekali.
- **Bonus sewarna:** kalau semua kartu di satu kecocokan sewarna, termasuk kartu etalasenya:
  - cocok satu: taruh 1 kartu dari tangan ke etalase di akhir giliran
  - cocok dua: sama, dan pemain berikutnya langsung ambil 1 kartu
- **Tidak bisa atau tidak mau mencocokkan:** ambil 1 kartu. Sesudah itu masih boleh mencocokkan. Kalau tetap tidak, taruh 1 kartu dari tangan ke etalase.
- **Akhir giliran, berurutan:** kartu yang sudah cocok dibuang, etalase diisi dari dek sampai dua kartu, lalu pemain menaruh kartu yang menjadi kewajiban atau bonusnya.
- **Etalase penuh:** kalau sudah enam kartu, kartu yang ditaruh masuk ke bawah tumpukan buang.
- **"Siji!"** ditekan saat kartu tinggal satu, sama seperti Siji biasa. Kesempatan menangkap terbuka setelah giliran selesai, karena jumlah kartu masih naik turun selama giliran.
- **Menang ronde:** kartu habis, baik karena mencocokkan maupun menaruh. Sisa bonus menaruh hangus. Kartu yang harus diambil pemain berikutnya tetap diambil sebelum skor dihitung.

**Contoh.** Etalase berisi koral 7 dan laut 5. Pemain memainkan koral 4 dan koral 3 ke koral 7: jumlahnya pas dan semuanya koral, jadi pemain berikutnya ambil 1. Lalu ia memainkan plum 5 ke laut 5: cocok, tanpa bonus. Tiga kartu keluar, etalase diisi dua kartu baru, lalu ia menaruh 1 kartu lagi sebagai bonus. Totalnya empat kartu dalam satu giliran.

**Sengaja berbeda dari permainan yang menginspirasinya:**

- Seruannya "Siji!" di satu kartu, bukan di dua kartu.
- Cocok dua sewarna hanya mengenai pemain berikutnya, bukan semua lawan. Alasannya di bagian simulasi.
- Etalase dibatasi enam kartu supaya muat di layar 390 px.
- Pemain tidak perlu menyebut nilai Bebas atau warna Loro, karena engine yang menghitungnya.

### Algoritma

**1. Cocok atau tidak.** Setiap kartu punya rentang nilai: angka `n` adalah `[n, n]`, Loro `[2, 2]`, Bebas `[1, 10]`. Jumlah beberapa rentang juga rentang tanpa celah, jadi cukup diperiksa apakah dua rentang bertemu. Tidak perlu mencoba nilai Bebas satu per satu.

```ts
const low = (card: Card) => /* nilai terkecil */;
const high = (card: Card) => /* nilai terbesar */;

function fits(target: Card, played: Card[]): boolean {
  return sum(played.map(low)) <= high(target) && sum(played.map(high)) >= low(target);
}
```

Contoh: Bebas + 10 adalah `[11, 20]`, jadi tidak pernah cocok dengan 10. Bebas + 4 adalah `[5, 14]`, jadi cocok dengan 5 sampai 10. Aturan ini sudah dibandingkan dengan mencoba semua nilai, untuk setiap kartu etalase dengan setiap kartu dan pasangan kartu di dek. Hasilnya selalu sama.

**2. Sewarna atau tidak.** Kumpulkan warna kartu etalase dan kartu yang dimainkan, lewati Loro. Sewarna kalau yang tersisa paling banyak satu warna. Bonus tidak pernah merugikan pemainnya, jadi diberikan otomatis tanpa bertanya.

**3. Langkah yang sah.** Untuk tiap kartu etalase yang belum dicocokkan, coba tiap kartu di tangan dan tiap pasangan. Dengan 20 kartu di tangan dan 6 kartu etalase, itu 6 × (20 + 190) = 1.260 pemeriksaan ringan, jadi tidak perlu dioptimalkan. Fungsi yang sama dipakai server untuk memvalidasi dan UI untuk menyorot kartu.

**4. Alur giliran**

```mermaid
stateDiagram-v2
  turn --> turn: cocokkan
  turn --> turn: ambil 1 (sekali, sebelum ada yang cocok)
  turn --> place: selesai, ada kartu yang harus ditaruh
  turn --> next: selesai, tidak ada yang ditaruh
  place --> place: taruh, masih ada sisa
  place --> next: taruh yang terakhir
  turn --> roundOver: kartu habis
  place --> roundOver: kartu habis
  next: giliran pemain berikutnya
```

```
cocokkan(target, kartu):
  tolak kalau target sudah dicocokkan, atau tidak fits(target, kartu)
  pindahkan kartu dari tangan ke target
  kalau sewarna: owed += 1
  kalau sewarna dan dua kartu: pemain berikutnya ambil 1
  kalau tangan kosong: ronde selesai

ambil:
  tolak kalau drew, atau sudah ada yang cocok
  ambil 1; drew = true

selesai:
  tolak kalau belum ada yang cocok dan belum ambil
  kalau belum ada yang cocok: owed = 1
  buang kartu etalase yang sudah cocok bersama pasangannya
  isi etalase dari dek sampai 2 kartu
  kalau owed > 0: fase = place, selain itu tutupGiliran

taruh(kartu):
  etalase < 6: masuk etalase, selain itu ke bawah tumpukan buang
  owed -= 1
  kalau tangan kosong: ronde selesai
  kalau owed == 0: tutupGiliran

tutupGiliran:
  kalau kartu tinggal 1 dan belum "Siji!": bisa ditangkap
  drew = false; owed = 0; giliran pindah
```

**5. Kasus tepi**

| Kasus | Hasil |
| --- | --- |
| Dek habis | Tumpukan buang dikocok ulang, seperti sekarang |
| Dek dan tumpukan buang habis | Tidak ada kartu yang diambil, tetapi 1 kartu tetap ditaruh. Kartu di tangan selalu berkurang, jadi ronde tidak bisa macet |
| Waktu habis di `turn` | Kalau belum ada yang cocok dan belum ambil, ambil 1. Etalase dirapikan, kewajiban menaruh hangus, giliran pindah |
| Waktu habis di `place` | Sisa yang harus ditaruh hangus, giliran pindah |
| Pemain keluar di tengah giliran | Kartunya kembali ke dek, etalase dirapikan dan diisi, giliran pindah |
| Durasi match habis | Dihitung setelah giliran selesai, lewat `settle` yang sudah ada |
| Dua ketukan cepat | Ditolak lewat `rev`, seperti `play` |

### Hasil simulasi

Pemain simulasi selalu memilih langkah yang paling banyak mengurangi kartu. Tiap baris 1.500 ronde, tangan 7 kartu.

| Pemain | Giliran per ronde (median) | Giliran per orang | Giliran yang ada cocoknya | Lebih dari satu cocok |
| --- | --- | --- | --- | --- |
| 2 | 8 | 4,2 | 67% | 21% |
| 3 | 8 | 3,1 | 73% | 28% |
| 4 | 9 | 2,6 | 76% | 33% |
| 6 | 11 | 2,0 | 82% | 41% |
| 10 | 13 | 1,4 | 88% | 50% |

- **Tidak ada ronde yang macet.** Dengan aturan di atas, dek dan tumpukan buang juga tidak pernah habis bersamaan, termasuk 10 pemain dengan 10 kartu (800 ronde).
- **Kenapa hanya pemain berikutnya yang ambil 1:** kalau semua lawan ambil, dek dan tumpukan buang habis di 21% ronde dengan 8 pemain dan 67% dengan 10 pemain, dan ronde terpanjang makin lama.
- **Etalase** rata-rata berisi 2,7 kartu. Batas enam jarang tersentuh, paling banyak sekali dalam 50 ronde.
- **Sekitar seperempat ronde selesai dari dua kartu langsung habis,** jadi tanpa sempat ada "Siji!".
- **Poin per ronde** rata-rata 17 berdua, 60 berempat, dan 116 berenam. Target 200 berarti sekitar 12 ronde pendek untuk berdua, jadi target 500 dan 1.000 sebaiknya disembunyikan untuk dua pemain.

Pemain sungguhan bisa melewatkan kecocokan, jadi rondenya akan sedikit lebih panjang.

### Cara memasangnya

**Satu engine, dipilih lewat aturan `game`,** bukan paket terpisah. Ronde, skor, tim, jeda, batas waktu, tangkap, peringkat, hukuman, chat, penonton, LAN, dan Siji Host sudah bekerja di atas `GameState` yang sama, jadi semuanya ikut tanpa ditulis ulang. Host juga bisa berganti game di lobi atau setelah match lewat `setRules` yang sudah ada.

```ts
type Rules = { /* ... */ game: 'siji' | 'ngitung' };
type ActionKind = /* ... */ | 'two' | 'any';   // Loro dan Bebas
type Phase = /* ... */ | 'place';
type ShelfCard = { card: Card; matched: Card[] };

// GameState dan TableView mendapat tiga field, semuanya informasi terbuka:
//   shelf: ShelfCard[]; owed: number; drew: boolean

type Action = /* ... */
  | { type: 'match'; targetId: string; cardIds: string[]; rev?: number }  // 1 atau 2 kartu
  | { type: 'place'; cardId: string; rev?: number }
  | { type: 'endTurn'; rev?: number };          // `draw` memakai yang sudah ada

type GameEvent = /* ... */
  | { type: 'matched'; seat: Seat; target: Card; cards: Card[]; sameColor: boolean }
  | { type: 'placed'; seat: Seat; card: Card }
  | { type: 'shelfFilled'; cards: Card[] };
```

| Bagian | Perubahan |
| --- | --- |
| `packages/engine/src/counting.ts` (baru) | `fits`, `sameColor`, `matchesFor`: fungsi murni, pasangan dari `legal.ts` |
| `deck.ts` | Dek kedua dan poin untuk Loro dan Bebas |
| `engine.ts` | Aksi baru, `deal`, `useDeck`, `timeout`, `removePlayer`. Aksi milik game lain ditolak |
| `view.ts` | Tiga field baru, dan tes rahasia yang mencakupnya |
| `packages/protocol` | `game` di `rulesSchema` dan tiga pesan baru |
| `room.ts`, `local.ts`, LAN | Hanya tes. Fase `place` ikut batas waktu lewat `inPlay` |
| `cards.ts`, `snacks.ts` | Muka 10, Loro, dan Bebas, siang dan malam |
| `CountingTable.svelte` (baru) | Meja sendiri, karena `Table.svelte` sudah 1.833 baris. Tangan dan deret lawan dipisah menjadi komponen yang dipakai keduanya |
| `RulesForm.svelte`, `finalRules` | Pilihan game di atas. Aturan yang tidak berlaku disembunyikan dan dikirim mati |
| `Watch`, `HowToPlay`, `Results`, `cues.ts`, `strings.ts` | Tampilan penonton, cara main, bunyi, dan teks |

**Aturan rumah yang tetap berlaku:** panjang match, target poin, jumlah kartu, denda "Siji!", batas waktu, durasi, main tim, dan hukuman juara terakhir. **Yang tidak berlaku:** Tumpuk, +4 di atas +2, Tantang, Ambil sampai bisa, 7-0, WANI!, dan 18+, karena 18+ hanya ada kalau WANI! menyala. Room 18+ yang berganti ke Siji Ngitung tetap 18+, jadi kartu barunya tetap butuh versi malam.

**Room lama** tidak punya `game`, jadi dibaca sebagai `siji`. Match satu HP yang tersimpan sebelum aturan ini ada tidak bisa dilanjutkan, seperti setiap kali aturan bertambah.

### Layar main

- Ketuk satu atau dua kartu di tangan. Di atas tangan muncul hitungannya, misalnya "4 + 3 = 7".
- Kartu etalase yang cocok menyala dan bisa diketuk. Yang tidak cocok meredup.
- Kalau satu kartu sudah dipilih, kartu lain yang bisa menjadi pasangannya ikut ditandai.
- Kartu yang sudah cocok tetap terlihat di bawah kartu etalasenya sampai giliran selesai, supaya lawan bisa mengikuti.
- Satu tombol utama berganti sesuai keadaan: "Ambil kartu", "Selesai", atau "Taruh di etalase".
- Etalase enam kartu disusun 3 × 2. Semua area sentuh minimal 44 px, dan semuanya tombol biasa sehingga bisa lewat keyboard.

### Urutan kerja

1. **Engine.** Tes skenario dulu (contoh di atas, bonus, Bebas, Loro, kasus tepi), lalu aturan. Selesai kalau semua tes Siji lama lulus tanpa diubah selain field `game`, tes rahasia mencakup field baru, dan 10.000 match acak menyertakan kedua game.
2. **Room.** Protokol, Worker, LAN, dan bundel sandbox Siji Host.
3. **Kartu.** Muka 10, Loro, dan Bebas, ditinjau pemilik proyek.
4. **Layar.** Pilihan game, meja, satu HP, penonton, dan keyboard.
5. **Rasa main.** Bunyi, getar, animasi, Cara main, dan ringkasan aturan.
6. **E2E dan rilis.** Satu match di satu HP dan satu match online dua browser, lalu deploy dan Siji Host baru.

### Keputusan

Dijawab pemilik proyek, 31 Desember 2026.

1. **"Siji!" ditekan saat kartu tinggal satu,** sama seperti Siji biasa, walau seperempat ronde selesai langsung dari dua kartu.
2. **Cocok dua sewarna mengenai pemain berikutnya,** di semua jumlah pemain.
3. **Nama kartunya Loro dan Bebas, dan barisnya etalase.** Di kode namanya `two`, `any`, dan `shelf`.

**Tidak masuk versi pertama:** pengurangan (9 − 4 = 5), kartu aksi, WANI! di Siji Ngitung, dan menarik kartu ke etalase.

## 9. Game baru: Siji Nolak

Dicatat 31 Desember 2026. Kamu tamu di hajatan, dan tuan rumah terus menawarkan jajanan. Ambil satu piring, atau tolak dengan halus memakai segelas teh. Yang paling tidak kekenyangan menang.

**Status (31 Desember 2026):** tema, nama, dan arti "Siji!" disetujui pemilik proyek. Uji kartu fisik diganti simulasi pemain mirip manusia, dan hasilnya layak dilanjutkan. Engine, protokol, room, dan meja polosnya sudah jadi. Gambar, bunyi, dan animasinya belum.

**Asalnya:** mekanik "ambil atau bayar untuk menolak" sudah terbukti di permainan kartu No Thanks! (2004, 3 sampai 7 pemain). Yang diambil hanya jenis permainannya. Nama, aturan tertulis, dan gambarnya tidak muncul di kode, UI, metadata, aset, maupun materi promosi.

### Aturan

- **Tujuan:** punya angka **kenyang** paling kecil di akhir ronde.
- **Kartu:** angka 1 sampai 10 dalam empat warna, masing-masing satu, total 40. Tidak ada kartu jahil. Empat kartu acak disisihkan tertutup, atau 24 kalau hanya berdua.
- **Modal:** tiap pemain mulai dengan 7 gelas teh dan satu "Siji!". Sama untuk 2 sampai 10 pemain.
- **Meja:** dua piring terbuka, masing-masing satu kartu. Di awal ronde tiap piring sudah berisi 1 teh.
- **Di giliranmu pilih satu:**
  - **Ambil** satu piring: kartunya dan semua teh di atasnya jadi milikmu. Piringnya langsung diisi kartu baru, tanpa teh.
  - **Tolak:** taruh 1 tehmu di salah satu piring. Kamu yang memilih piringnya.
  - **"Siji!"** (sekali seronde, gratis): pemain berikutnya **harus ambil satu**, tidak boleh menolak. Ia boleh membalas dengan "Siji!" miliknya, dan paksaan pindah ke pemain sesudahnya.
- **Teh habis:** tidak bisa menolak lagi, jadi ambil satu piring atau pakai "Siji!".
- **Ronde selesai** begitu dek habis dan di meja tinggal siji piring. Piring itu tidak dimakan siapa pun.
- **Kenyang** = angka kartu yang diambil, dikurangi 1 untuk tiap teh yang tersisa. Kartu **sewarna yang angkanya berurutan** cukup dihitung yang terkecil: laut 4, 5, 6 bernilai 4, bukan 15.
- **Seri** diputus berurutan: kartu paling sedikit, teh paling banyak, lalu siapa yang gilirannya paling dekat.
- **Semuanya terbuka:** kartu dan teh semua pemain terlihat. Yang rahasia hanya isi dek dan kartu yang disisihkan.

**Contoh.** Kamu punya laut 4 dan 5. Di meja ada laut 6 dengan 2 teh dan koral 9 tanpa teh. Laut 6 menyambung urutanmu, jadi untukmu nilainya 0, dan mengambilnya malah mengurangi kenyang 2. Pemain lain rugi kalau mengambilnya. Kamu bisa menolak dulu dengan menaruh teh di laut 6 supaya isinya bertambah saat giliranmu kembali, dengan risiko ada yang mengambilnya lebih dulu. Atau teriak "Siji!", supaya pemain berikutnya terpaksa memilih antara laut 6 dan koral 9.

### Bedanya dengan permainan asalnya

| | Permainan asalnya | Siji Nolak |
| --- | --- | --- |
| Tawaran | satu kartu | dua piring, bisa memilih |
| Menolak | koin ke kartu itu | teh ke piring pilihanmu, jadi bisa memancing atau menabung |
| Memaksa lawan | tidak ada | "Siji!" sekali seronde, boleh dibalas |
| Urutan angka | satu deret panjang | per warna, 1 sampai 10 |
| Koin lawan | dirahasiakan | terbuka, supaya satu HP tidak perlu dioper |
| Akhir ronde | kartu terakhir harus diambil | selesai saat tinggal siji piring |
| Modal | berbeda menurut jumlah pemain | selalu 7 |
| Jumlah pemain | 3 sampai 7 | 2 sampai 10 |

### Kelemahan yang ditutup

Diuji dengan pemain simulasi: **jempol** (mengambil kalau akibatnya di bawah ambang tertentu, dengan ambang terbaik), **pintar** (juga menghitung urutan, teh, dan keinginan lawan), dan **ahli** (memainkan tiap pilihan sampai selesai 24 kali sebelum memutuskan). "Versi asli" di sini satu piring tanpa "Siji!", dengan kartu 1 sampai 10 yang sama.

| Kelemahan | Penangkalnya | Hasil |
| --- | --- | --- |
| Terlalu banyak hoki | Dua piring dan pilihan tempat teh | Ahli lebih sering menang daripada di versi asli, di semua jumlah pemain |
| Berdua cukup "ambil saja yang murah" | Sisihkan 24 kartu | Ahli menang 94% lawan jempol. Dengan 4 kartu disisihkan hanya 77% |
| Pemain pertama rugi | 1 teh di tiap piring awal | Peluang menang pemain pertama 0,96 sampai 1,06 kali jatah adil. Tanpa itu 0,71 dengan 10 pemain |
| Teh habis berarti tidak punya pilihan | Selalu ada dua piring, ditambah "Siji!" | Tidak ada giliran tanpa pilihan |
| "Siji!" jadi senjata sepihak | Boleh dibalas | Tanpa balasan, keunggulan ahli dengan 6 pemain turun dari 3,7 ke 1,9 kali. Dengan balasan 3,6 kali |
| Yang unggul pasti menang | Muncul dari dua piring dan "Siji!" | Pemimpin di tengah ronde akhirnya menang 59% berdua, 36% berempat, 20% bersepuluh |
| Ronde bertele-tele | Dua piring, dan berhenti di siji piring | 34 sampai 99 langkah, paling lama 119 |
| Sering seri di meja besar | Tiga pemutus seri | Nilai seri di 4 sampai 16% ronde, semuanya terputus |
| Bisa macet | Teh tidak pernah bertambah | Setiap tolakan memakai 1 teh, jadi piring pasti terambil |
| Hitungannya bikin pusing | Aplikasi yang menghitung | Tiap piring menampilkan akibatnya untukmu, misalnya "+4" atau "−2" |

**Seberapa besar pengaruh strategi.** Peluang menang satu ahli melawan meja berisi pemain jempol, 600 sampai 700 ronde per angka. Dalam kurung kelipatan dari jatah adil. Ahlinya tahu cara main lawannya, jadi ini batas atas.

| Pemain | Versi asli | Siji Nolak |
| --- | --- | --- |
| 2 | 88% (1,8x) | 94% (1,9x) |
| 3 | 81% (2,4x) | 90% (2,7x) |
| 4 | 66% (2,6x) | 86% (3,5x) |
| 6 | 45% (2,7x) | 70% (4,2x) |
| 8 | 31% (2,5x) | 44% (3,5x) |
| 10 | 26% (2,6x) | 29% (2,9x) |

**Koreksi.** Hitungan pertama memakai pemain pembanding yang terlalu pelit mengambil, jadi angkanya terlalu bagus untuk berdua. Setelah ambangnya disetel, "ambil kalau akibatnya paling banyak 5 atau 6" ternyata mengalahkan pemain pintar di meja dua orang. Dari situlah aturan 24 kartu berasal.

**Akal sederhana** melawan meja berisi pemain pintar, 6.000 ronde per angka, 1,00 berarti jatah adil:

- Selalu menolak, selalu mengambil yang termurah, mengejar satu warna, menimbun teh, dan asal pilih: 0,01 sampai 0,47.
- Ambang tetap 3 sampai 6: 0,18 sampai 1,16. Yang di atas 1,01 hanya ambang 6 dengan tiga pemain, dan ahli tetap mengalahkan jempol di sana 90%.
- "Siji!" secepatnya: 0,72 sampai 1,07. Tidak pernah dipakai: 0,50 sampai 0,93. Disimpan sampai terpaksa: 0,86 sampai 1,25, jadi menahannya sering lebih baik daripada buru-buru.

### Pengganti uji kartu fisik

Pemain mirip manusia: kemampuannya berbeda-beda, salah menilai, dan sesekali asal pilih. Batas lulus ditetapkan sebelum simulasi dijalankan, 40 sampai 200 ronde per baris.

| Pertanyaan | Ukuran dan batasnya | Hasil |
| --- | --- | --- |
| Pilihannya terasa sulit? | Mengambil, menolak, atau "Siji!" hampir sama kuat di minimal 30% giliran | 47 sampai 73%, lulus |
| "Siji!" bikin kesal? | Peluang menang korban turun rata-rata paling banyak 10 poin | Hampir nol, dan paling banyak 10 poin di 90% kejadian. Lulus |
| Aturan urutan membuat pemula kalah telak? | Yang mengabaikannya masih punya 0,4 jatah adil | 0,39 bertiga dan 0,43 berempat, selebihnya di atas 0,9. Pas di batas |
| Bosan menunggu? | Tawaran untukmu berubah di minimal 50% penantian | 65 sampai 70%, lulus. Berdua 28%, tetapi menunggunya hanya satu langkah |
| Tolak-tolakan terus? | 95% jeda antar-pengambilan paling lama 2 putaran | 0,4 sampai 2,0 putaran, lulus |
| Ada yang sudah pasti kalah di tengah ronde? | Paling banyak 25% pemain | 4 sampai 17% sampai enam pemain, 28% bersepuluh. **Bersepuluh meleset sedikit** |
| Pemenangnya terlalu cepat ketahuan? | Pemimpin di 75% ronde menang paling banyak 75% | 45 sampai 74%, lulus |

**Kesimpulan: layak dibuat.** Paling kuat untuk 3 sampai 6 pemain, berdua bagus dengan aturan 24 kartu, dan 8 sampai 10 pemain tetap jalan tetapi lebih santai dan lebih bergantung pada hoki.

### Kelemahan yang masih tersisa

- **Simulasi tidak bisa mengukur tawa dan kesal.** Karena itu meja polos dicoba orang sungguhan di HP sebelum gambar, bunyi, dan animasi dibuat.
- **Pemula bertiga dan berempat lebih sering kalah.** Cara main harus menjelaskan urutan sewarna dan kapan menolak.
- **Dengan 8 sampai 10 pemain hokinya tetap lebih besar,** dan sebagian kursi masih untung atau rugi sampai seperempat dari jatah adil. Ronde berikutnya dimulai pemain sesudah pemenang.
- **Duduk sesudah pemain yang ceroboh menguntungkan.** Ini bawaan semua game bergiliran.
- **Pemain yang suka menghitung bisa lama berpikir,** karena semuanya terbuka. Batas waktu yang sudah ada menanganinya.

### Algoritma

**1. Kenyang.** Untuk tiap warna, sebuah angka hanya dihitung kalau angka tepat di bawahnya tidak dimiliki.

```ts
const fullness = (cards: Card[]) =>
  sum(cards.filter((card) => !has(cards, card.color, card.value - 1)).map((card) => card.value));

// Yang ditampilkan di piring untuk pemain ini.
const effect = (cards: Card[], plate: Plate) =>
  fullness([...cards, plate.card]) - fullness(cards) - plate.tea;
```

**2. Alur giliran**

```
ambil(piring):
  kartu dan teh pindah ke pemain; forced = false
  isi piring dari dek, tanpa teh
  kalau piring yang berisi tinggal 1: ronde selesai
  giliran pindah

tolak(piring):
  tolak permintaan kalau forced, atau teh = 0
  teh pemain -1, teh piring +1; giliran pindah

siji:
  tolak permintaan kalau "Siji!" sudah dipakai
  tandai terpakai; forced = true; giliran pindah
```

Membalas "Siji!" adalah aksi yang sama: yang sedang dipaksa memakai miliknya, lalu paksaan pindah. Tiap orang hanya punya satu, jadi rantainya pasti putus.

**3. Kasus tepi**

| Kasus | Hasil |
| --- | --- |
| Waktu habis | Kalau boleh menolak, teh ditaruh di piring yang tehnya paling sedikit. Kalau tidak, ambil piring yang akibatnya paling ringan |
| Pemain keluar | Kartu dan tehnya ikut keluar. Kalau ia sedang dipaksa, paksaan pindah ke pemain berikutnya |
| Tinggal satu pemain | Ia menang, seperti sekarang |
| Dua ketukan cepat | Ditolak lewat `rev`, seperti `play` |

### Cara memasangnya

Tetap satu engine, dipilih lewat `game: 'nolak'`, seperti Siji Ngitung.

| Bagian | Perubahan |
| --- | --- |
| `packages/engine/src/refusing.ts` (baru) | `fullness` dan `effect`: fungsi murni |
| `types.ts`, `engine.ts` | `plates`, `taken`, `tea`, `shouted`, `forced`, dan tiga aksi: `take`, `refuse`, `force` |
| `view.ts` | Field baru semuanya terbuka. Kartu yang diambil disimpan di `taken`, bukan `hands`, supaya aturan "kartu lawan tidak pernah dikirim" dan tesnya tetap berlaku apa adanya. Kartu yang disisihkan tidak pernah dikirim |
| `packages/protocol` | `game` dan tiga pesan baru |
| `local.ts` | Tanpa layar oper HP, karena tidak ada yang rahasia |
| Meja baru | Dua piring besar, tombol Ambil dan Tolak di tiap piring, tombol "Siji!", kartu sendiri per warna, dan deret pemain berisi angka kenyang dan sisa teh |
| Gambar | Angka 1 sampai 10 sudah ada, siang dan malam. Yang baru hanya piring, gelas teh, dan logo |

**Aturan rumah yang berlaku:** satu ronde (bawaan), menang 2x, batas waktu, dan hukuman juara terakhir. Menang 2x rata-rata selesai dalam 2 sampai 4 ronde.

**Tidak masuk versi pertama:** target poin (poin per rondenya kecil, jadi butuh terlalu banyak ronde), main tim (belum disimulasikan), jumlah teh yang bisa diatur, dan kartu jahil.

### Urutan kerja

1. **Engine,** tes skenario dulu, lalu match acak dan tes rahasia.
2. **Room,** protokol, LAN, dan bundel Siji Host.
3. **Meja polos** dengan kartu yang sudah ada: satu HP, online, penonton, dan keyboard. **Berhenti di sini untuk dicoba orang sungguhan.**
4. **Gambar** piring, gelas teh, dan logo.
5. **Bunyi, animasi, dan Cara main.**
6. **E2E dan rilis.**

### Keputusan

Dijawab pemilik proyek, 31 Desember 2026.

1. **Temanya hajatan,** dengan teh dan angka kenyang, bukan koin dan poin.
2. **Namanya Siji Nolak.**
3. **"Siji!" di game ini berarti "ambil satu!",** bukan "kartuku tinggal satu". Rekaman suaranya sama.

## 10. Lawan bot

Dicatat 31 Desember 2026. Satu orang bermain melawan satu sampai sembilan bot, di semua game Siji, tanpa internet.

**Status (31 Desember 2026):** rancangan disetujui pemilik proyek. Sudah bisa dimainkan di ketiga game, belum dirilis.

### Bentuknya

- **Tombol baru di Beranda:** "Lawan bot". Isinya nama pemain, pilihan game, jumlah bot, tingkat, dan aturan rumah yang berlaku.
- **HP tidak pernah dioper.** Layar selalu dari sisi pemain manusia, seperti main online.
- **Tiga tingkat kesulitan,** dipilih sebelum match dan berlaku untuk semua bot:
  - **Gampang:** sering asal pilih, sering lupa "Siji!", dan jarang menangkap pemain yang lupa.
  - **Biasa** (bawaan): bermain wajar, tetapi sesekali meleset.
  - **Jago:** bermain sebaik mungkin dan tidak pernah lupa.
- **Pilihan terakhir diingat,** dan tingkatnya tertulis di meja dan di Hasil.
- **Nama bot memakai tokoh kartu,** misalnya Tumpeng, Klepon, dan Lemper, supaya jelas bukan orang.
- **Bot berpikir 0,8 sampai 1,6 detik per langkah,** supaya langkahnya sempat terbaca. Ia memencet "Siji!" setelah jeda singkat, dan baru menangkap pemain yang lupa setelah 2 sampai 4 detik.

### Bot tidak boleh curang

Bot menerima `PlayerView` miliknya, yaitu data yang sama dengan yang dikirim ke pemain lain. Ia tidak pernah menerima `GameState`, jadi tidak bisa melihat kartu lawan atau isi dek. Langkahnya lewat `apply` seperti langkah pemain, jadi langkah yang tidak sah tetap ditolak.

### Algoritma

Satu fungsi murni, tanpa waktu dan tanpa `Math.random`:

```ts
chooseMove(view: PlayerView, level: 'easy' | 'normal' | 'hard', random: () => number): Action
```

| Game | Gampang | Jago |
| --- | --- | --- |
| Siji | Kartu sah acak | Memberi nilai tiap kartu: menyimpan kartu liar, memilih warna yang paling banyak dipegang, dan menahan +2 atau +4 untuk lawan yang kartunya tinggal sedikit |
| Siji Ngitung | Kecocokan pertama yang ada | Mengutamakan dua kartu sewarna, lalu kecocokan yang paling banyak menghabiskan kartu dan poin |
| Siji Nolak | Mengambil kalau akibatnya di bawah ambang tertentu | Strategi "pintar" dari simulasi. Kalau perlu lebih kuat, memainkan tiap pilihan sampai selesai beberapa kali seperti "ahli" |

**Biasa** memakai strategi Jago, tetapi di sebagian giliran memilih seperti Gampang. Besar bagiannya disetel lewat simulasi sampai kekuatannya kira-kira di tengah. Jadi yang ditulis hanya dua strategi per game, bukan tiga.

Bot Jago dimulai dari aturan nilai yang sederhana. Cara yang lebih berat hanya dipakai kalau simulasi menunjukkan aturan itu kurang kuat.

### Cara memasangnya

| Bagian | Perubahan |
| --- | --- |
| `packages/bot` (baru) | `chooseMove` untuk ketiga game. Hanya bergantung pada `@siji/engine` |
| `apps/web/src/transport/local.ts` | Menerima daftar kursi bot, menjadwalkan langkahnya, dan selalu mengirim tampilan kursi manusia tanpa layar oper HP |
| Match tersimpan | Mencatat kursi bot dan tingkatnya, jadi match bisa dilanjutkan setelah halaman dimuat ulang |
| `Home.svelte`, `Setup.svelte`, `strings.ts` | Tombol, pilihan jumlah dan tingkat kesulitan, serta nama bot |

Engine, protokol, room, dan Siji Host tidak berubah. UI tetap hanya bicara ke `Transport`.

### Aturan rumah

- **Berlaku:** semua aturan kartu, panjang match, batas waktu giliran untuk manusia, dan durasi match.
- **Tidak berlaku:** WANI! dan versi 18+ (butuh juri dan tantangan sungguhan), "Jujur atau Berani" (bot tidak bisa menjalani hukuman), dan main tim.

### Pengujian

- **Tidak macet:** 10.000 match acak ketiga game, semuanya bot, selesai tanpa langkah yang ditolak.
- **Tingkatnya terasa:** satu Jago melawan meja Gampang menang minimal 1,3 kali jatah adil di tiap game, dan Biasa ada di antara keduanya. Angka Siji mungkin paling kecil karena hokinya besar.
- **Cukup ringan:** paling lama 50 ms per langkah di laptop, supaya HP murah tetap lancar.
- **Tidak curang:** bot memilih langkah yang sama walau kartu lawan dan isi dek diacak ulang.
- **E2E:** satu match penuh melawan bot, termasuk memuat ulang halaman di tengah match.

### Urutan kerja

1. **`packages/bot`** beserta simulasi kekuatannya.
2. **`local.ts`,** termasuk jeda, "Siji!", menangkap, dan match tersimpan.
3. **Layar** dan E2E.
4. **Deploy dan rilis Siji Host.**

**Waktunya:** sesudah meja polos Siji Nolak, sebelum gambar dan bunyinya. Dengan begitu Siji Nolak bisa dicoba sendirian melawan bot, tanpa kartu fisik dan tanpa mengumpulkan teman.

### Keputusan

Dijawab pemilik proyek, 31 Desember 2026.

1. **Ada pilihan tingkat kesulitan:** Gampang, Biasa, dan Jago.
2. **Satu orang saja per HP.** Beberapa orang ditambah bot di satu HP belum dibuat, supaya tidak perlu layar oper HP.
3. **Bot mengisi kursi kosong di room online,** kalau host menyalakannya. Diminta pemilik proyek 2 Januari 2027; cara kerjanya ada di `desain-teknis.md`, bagian "Bot di room".

## 11. Game baru: Siji-do

Dicatat 31 Desember 2026. Game papan semacam ludo untuk satu sampai empat orang.

**Status (31 Desember 2026):** nama, dadu, dan empat pion sudah diputuskan pemilik proyek. Aturannya sudah disetel lewat simulasi dan disetujui. Engine, protokol, room, bot, dan papan polosnya sudah jadi, dan menunggu dicoba pemilik proyek. Papannya kemudian diubah dari 24 petak mengelilingi persegi 7 × 7 menjadi bentuk silang dengan tiga ukuran, dan dua dadu per giliran menjadi satu, atas permintaan pemilik proyek.

### Temanya

Jajanan titipan berkeliling pasar, lalu berlomba pulang ke lapak masing-masing. Yang ketahuan pemain lain di petak yang sama digusur, dan harus mulai lagi dari gerobaknya.

### Aturan

- **Pemain:** dua sampai empat kursi. Main sendirian berarti melawan satu sampai tiga bot.
- **Papan:** bentuk silang seperti ludo, dengan tiga ukuran. Berdua duduk berseberangan, bertiga menyisakan satu sudut kosong.

  | Jarak pulang | Kotak | Petak keliling | Langkah sampai pulang |
  | --- | --- | --- | --- |
  | Dekat | 9 × 9 | 28 | 29 |
  | Sedang | 11 × 11 | 36 | 38 |
  | Jauh (bawaan, seukuran ludo biasa) | 15 × 15 | 52 | 56 |

- **Pion:** empat per orang, semuanya mulai di gerobak.
- **Giliranmu:** lempar satu dadu, lalu pilih satu pion.
  - Pion di jalur maju sebanyak angka dadunya.
  - Pion di gerobak hanya keluar dengan angka 6, ke petak startnya.
  - Jalan dengan angka 6, menggusur lawan, dan memulangkan pion masing-masing memberi satu lemparan lagi.
  - Angka 6 ketiga berturut-turut tidak bisa dipakai, dan gilirannya hangus.
  - Kalau tidak ada pion yang bisa jalan, gilirannya langsung lewat.
- **Gusur:** berhenti di petak yang ditempati pion lawan mengembalikannya ke gerobak, berapa kali pun. Melewatinya tidak apa-apa. Dua pion sewarna di satu petak jadi benteng yang tidak bisa digusur; lawan tetap boleh lewat dan berhenti di situ.
- **Petak aman:** petak start di keempat lengan dan satu petak bintang per lengan, untuk siapa pun.
- **Lorong pulang:** setelah satu putaran, pion belok ke lorong warnanya sendiri. Pemain lain tidak bisa masuk, jadi di sana aman.
- **"Siji!":** ubah dadumu menjadi angka 1 sebelum jalan. Tiap orang mulai dengan satu "Siji!", dan mendapatkannya lagi saat digusur. Paling banyak menyimpan satu.
- **Pulang:** dari ujung lorong pion masuk ke titik kumpul di tengah papan, dan angkanya harus pas. Angka yang lebih kecil tetap memajukannya di lorong. Kalau kelebihan, pion itu tidak bisa jalan.
- **Menang:** yang keempat pionnya pulang lebih dulu. Urutan lainnya dihitung dari jumlah pion yang pulang, lalu total petak yang ditempuh.
- **Waktu habis:** server melempar dadu kalau belum, lalu menjalankan pion paling depan yang belum pulang.

### Bedanya dengan ludo biasa

| Ludo biasa | Siji-do |
| --- | --- |
| Hasil dadu diterima saja | Bisa diubah jadi 1 dengan "Siji!" |
| Yang digusur hanya rugi | Yang digusur mendapat "Siji!"-nya lagi |
| Satu ukuran papan | Tiga ukuran: 28, 36, atau 52 petak keliling |

### Hasil di papan silang

Diukur di engine, 1 Januari 2027, dengan satu dadu, keluar hanya dengan 6, lempar lagi setelah 6, gusur, dan pulang, giliran hangus di angka 6 ketiga, pion yang bisa digusur berkali-kali, benteng, masuk ke tengah dengan angka pas, dan bot Biasa, 2.340 sampai 11.000 match per baris.

| Jarak pulang | Berdua | Bertiga | Berempat | Digusur per orang, berempat | Lemparan tanpa langkah, berempat |
| --- | --- | --- | --- | --- | --- |
| Dekat | 105 lemparan | 166 | 236 | 3,1 | 27% |
| Sedang | 129 | 208 | 299 | 4,2 | 22% |
| Jauh | 183 | 312 | 470 | 7,0 | 16% |

Angka lemparan adalah median. Yang terpanjang 1.004 lemparan, di papan Jauh berempat. Peluang tiap kursi 0,94 sampai 1,06 kali jatah adil. Dengan tudung saji dan tanpa angka pas, papan Jauh berempat dulu 357 lemparan.

### Hasil simulasi papan pertama

Bagian ini mengukur papan 24 petak dengan dua dadu dan tudung saji (pion yang pernah digusur menjadi kebal), yang semuanya sudah diganti. Perbandingan antarversi aturannya tetap berlaku, angka panjang match-nya tidak.

Berempat, tiga versi diukur dengan cara yang sama. "Santai" adalah pemain yang paham aturan tetapi sering salah menilai. "Asal gusur" berarti semua orang selalu menggusur kalau bisa. "Ludo biasa" memakai jalur 40 petak.

| Ukuran | Ludo biasa | Rencana sebelumnya | Siji-do |
| --- | --- | --- | --- |
| Median giliran, meja santai | 304 | 113 | 69 |
| 95% selesai dalam, meja santai | 441 | 157 | 79 |
| Digusur per orang, meja santai | 4,1 | 4,0 | 2,2 |
| Langkah yang hilang karena digusur, meja santai | 44% | 40% | 20% |
| Median giliran, meja asal gusur | 284 | 104 | 77 |
| Pemain pintar di meja santai (1 = jatah adil) | 1,25 | 2,58 | 1,94 |
| Pemain santai di meja pintar | 0,76 | 0,18 | 0,37 |

Satu giliran Siji-do berisi dua langkah pion. Jadi dibanding rencana sebelumnya yang berkurang adalah lemparan dan pergantian giliran. Jumlah langkah pionnya tetap sekitar 140 per match.

| Kursi | Median giliran | 95% selesai dalam | Giliran per orang | Peluang menang yang memimpin di tengah match | Nyaris pasti kalah di tengah match |
| --- | --- | --- | --- | --- | --- |
| 2 | 36 | 43 | 18 | 69% | 0% |
| 3 | 54 | 63 | 18 | 51% | 4% |
| 4 | 69 | 79 | 17 | 48% | 6% |

- **Panjangnya terjamin:** dari 6.000 match dengan pemain asal-asalan, yang terpanjang 112 giliran.
- **Urutan jalan adil:** peluang tiap kursi 0,97 sampai 1,05 kali jatah adil, dari 12.000 sampai 16.000 match.
- **Tidak ada akal-akalan yang menang:** delapan cara dicoba, misalnya selalu menggusur, tidak pernah menggusur, menimbun "Siji!", dan memajukan satu pion saja. Semuanya di bawah jatah adil di meja pintar.
- **"Siji!" membantu tanpa menentukan:** memakainya menaikkan peluang menang 5 sampai 14% dibanding tidak pernah memakainya.

Yang dicoba lalu dibuang:

- **Digusur hanya mundur ke petak aman terakhir:** tegangnya hilang, dan strateginya berkurang.
- **Lempar lagi karena angka 6 atau menggusur:** waktu itu hasilnya tidak lebih baik. Untuk angka 6 kemudian dipakai lagi atas keputusan pemilik proyek.
- **Menyelesaikan ronde terakhir supaya giliran sama banyak:** 17 sampai 25% match berakhir seri dan perlu pemecah seri.

Simulasi mengukur strategi dan panjang match, bukan keseruan.

### Algoritma

Posisi pion disimpan sebagai jumlah petak yang sudah ditempuh: `-1` di gerobak, `0` dan seterusnya di jalur, lalu lorong, sampai `homeSteps` yang berarti sudah pulang. Semua ukuran papan memakai rumus yang sama, dengan `arm` panjang lengannya (3, 4, atau 6).

```ts
const startGap = 2 * arm + 1; // jarak antarpetak start
const ringLength = 4 * startGap;
const laneStart = ringLength - 1; // satu petak sebelum kembali ke start
const homeSteps = laneStart + arm - 1;
const cellOf = (seat, steps) => (cornerOf(seat) * startGap + steps) % ringLength;
const isSafe = (cell) => cell % startGap === 0 || cell % startGap === 2 * arm - 4;
```

1. **Lempar:** satu angka 1 sampai 6 dari `rngState`, disimpan di state.
2. **"Siji!" (boleh dilewati):** dadunya menjadi 1, dan simpanannya habis. Tidak bisa kalau setelah itu tidak ada pion yang bisa jalan.
3. **Langkah sah:** tiap pion yang belum pulang. Tujuannya `0` untuk pion di gerobak, yang hanya sah dengan angka 6, selain itu `steps + die`, yang tidak boleh melewati `homeSteps`. Kalau tidak ada langkah yang sah, lemparannya langsung mengakhiri giliran.
4. **Jalankan:** pindahkan pion. Kalau tujuannya di jalur dan tidak aman, tiap pion lawan di `cellOf` yang sama kembali ke `-1`, dan pemiliknya mendapat "Siji!" kalau belum punya.
5. **Selesai?** Kalau keempat pion pemain itu sudah di `homeSteps`, match langsung berakhir.
6. **Giliran:** pindah setelah satu pion jalan, kecuali dadunya 6, ada yang tergusur, atau pionnya pulang. Angka 6 ketiga berturut-turut langsung mengakhiri giliran.

**Bot Jago** mencoba tiap pion, dengan dan tanpa "Siji!", lalu memberi nilai tiap hasil akhirnya: petak yang ditempuh, dikurangi kemajuan lawan, dikurangi risiko pion sendiri digusur, ditambah peluang menggusur dan nilai "Siji!" yang disimpan. Risikonya dihitung dari lemparan berikutnya tiap lawan. **Gampang** sering asal pilih, dan **Biasa** campuran keduanya, seperti di tiga game lain.

### Cara memasangnya

| Bagian | Perubahan |
| --- | --- |
| `packages/engine` | `Rules.game` bertambah `'sijido'`, aturan baru di `racing.ts`, langkah baru `roll`, `makeOne` ("Siji!"), dan `move(pawn)`. Paling banyak empat kursi di game ini |
| `packages/protocol` | Pesan `roll`, `makeOne`, dan `move`, serta tampilan berisi posisi pion, sisa "Siji!", dan hasil dadu |
| `apps/room`, `apps/lan` | Kursi dibatasi empat. Orang kelima masuk sebagai penonton |
| `packages/bot` | Strategi Gampang dan Jago |
| `apps/web` | Papan silang tiga ukuran, dadu, pilihan game, Hasil, penonton, dan Cara main. Meja kartu yang ada tidak bisa dipakai ulang |

- **Dadu dilempar server.** Klien hanya mengirim `roll`, jadi hasilnya tidak bisa diakali. `rngState` tidak pernah dikirim.
- **Satu HP tanpa oper,** seperti Siji Nolak, karena tidak ada yang dirahasiakan.
- **Ganti game di room yang isinya lebih dari empat orang:** Siji-do tidak bisa dipilih, dengan alasan yang tertulis.
- **Papan di HP:** di layar 360 px petaknya sekitar 36 px (Dekat), 29 px (Sedang), atau 21 px (Jauh). Karena lebih kecil dari 44 px, ketukan di papan menuju pion terdekat yang bisa jalan.
- **Mengetuk:** ketuk dadunya, lalu pion yang mau jalan. Petak tujuan tiap pion ditandai, dan pion lawan yang akan tergusur tampak kaget. Kalau tidak ada pilihan, pionnya jalan sendiri.
- **Aturan yang ditawarkan:** batas waktu mikir dan panjang match (satu ronde atau menang 2x). WANI!, 18+, dan main tim tidak berlaku.

### Risiko

- **Berdua, yang unggul lebih sulit dikejar:** pemimpin di tengah match menang 69%, diukur di papan pertama.
- **Papan Jauh berempat lama:** sekitar 470 lemparan. Untuk main cepat ada Dekat dan Sedang.
- **Pilihannya lebih sedikit daripada rancangan dua dadu,** jadi hokinya lebih terasa.
- **Layarnya paling besar pekerjaannya,** karena ini game papan pertama di Siji.

### Urutan kerja

1. **Engine:** tes skenario, tes acak, dan tes rahasia.
2. **Protokol dan room,** termasuk batas empat kursi.
3. **Bot dan papan polos,** lalu dicoba pemilik proyek.
4. **Gambar, bunyi, animasi, dan Cara main.**
5. **E2E, deploy, dan rilis Siji Host.**

### Keputusan

Dijawab pemilik proyek, 31 Desember 2026.

1. **Pakai dadu,** bukan kartu langkah.
2. **Namanya Siji-do.**
3. **Empat pion per orang,** untuk semua jumlah pemain.
4. **Aturan di atas disetujui,** termasuk "Siji!" yang mengubah dadu menjadi 1.
5. **Papannya berstruktur seperti ludo biasa,** dengan lorong pulang dan titik kumpul di tengah, dan ukurannya bisa dipilih.
6. **Satu dadu per giliran,** menggantikan dua dadu. Dadunya sendiri yang diketuk untuk melempar, tanpa tombol terpisah.
7. **Pion diketuk langsung di papan** dan berjalan petak demi petak, tanpa tombol "Gusur", "Pulang", dan sejenisnya.
8. **Semua pion mulai di gerobak dan hanya keluar dengan angka 6.** Start bertingkat dibuang.
9. **Jalan dengan angka 6 memberi satu lemparan lagi,** seperti ludo biasa.
10. **Ukuran bawaannya tetap Jauh,** walau match-nya lebih lama.
11. **Pion bisa digusur berkali-kali,** 1 Januari 2027. Tudung saji dihapus setelah dicoba pemilik proyek, karena terbaca seperti bug.
12. **Masuk ke tengah harus dengan angka pas,** 1 Januari 2027.
13. **Menggusur dan memulangkan pion memberi lemparan lagi, dan angka 6 ketiga berturut-turut menghanguskan giliran,** 1 Januari 2027. Match tetap selesai begitu ada juara 1.
14. **Dua pion sewarna di satu petak menjadi benteng yang tidak bisa digusur,** 1 Januari 2027.

## 12. Game baru: Siji Juragan

Dicatat 1 Januari 2027. Game papan jual-beli kota seperti Monopoly, untuk satu sampai empat orang.

**Status (1 Januari 2027):** rancangan kedua, disetujui pemilik proyek. Yang sudah dikerjakan: dua celah lama yang berlaku untuk semua game, engine, protokol, room, bot, papan, gambar, bunyi, animasi, dan Cara main. Belum dirilis. Rancangan pertama diuji ulang khusus untuk kecurangan, dan dua aturannya ternyata bisa diakali: match yang selesai begitu ada yang bangkrut, dan beli paksa. Keduanya diganti.

**Perubahan 2 Januari 2027,** setelah dicoba pemain: papan 32 petak, dua petak untuk tiap macam kartu, modal dan gaji lebih besar, Bank (pinjaman dan gadai), sertifikat yang diserahkan setelah membeli, dan gambar rumah serta hotel di petaknya. Angka di bagian ini sudah mengikuti perubahan itu, kecuali yang disebut hasil simulasi lama.

**Akhir match diganti, 2 Januari 2027,** atas permintaan pemilik proyek: match tidak lagi selesai setelah 10 atau 15 putaran, tetapi begitu tinggal satu pemain yang belum bangkrut, seperti permainan aslinya. Tiap pemain mulai dengan dua sertifikat acak supaya awal match tidak sepi.

### Temanya

Setiap pemain adalah juragan yang keliling Indonesia, membeli kota, membangunnya bertahap sampai landmark, lalu menarik sewa dari juragan lain yang mampir. Juragan terakhir yang belum bangkrut menang.

Sampai 1 Januari 2027 petaknya lapak jajanan pasar. Pemilik proyek menggantinya menjadi kota, dengan landmark bertahap, sertifikat, KRL, dan pembangkit listrik.

Cara mainnya memakai pola umum game jual-beli tanah: lempar dadu, beli, sewa, bangun. Nama, papan, petak, kartu, tokoh, dan gambarnya dibuat sendiri. Nama, logo, tata letak, teks kartu, dan gambar Monopoly tidak dipakai di kode, UI, metadata, maupun aset.

### Aturan

- **Pemain:** dua sampai empat kursi. Main sendirian berarti melawan satu sampai tiga bot.
- **Modal:** pemain pertama 100 koin, dan tiap urutan berikutnya 6 koin lebih banyak (106, 112, 118), supaya urutan jalan adil. Harga kota rata-rata 14% dari modal. Setiap pemain juga mendapat dua sertifikat acak, bisa kota, transportasi, atau layanan umum.
- **Giliranmu:**
  1. Lempar dua dadu, maju sebanyak jumlahnya, lalu jalankan petaknya.
  2. Dadu kembar memberi satu lemparan lagi. Kembar ketiga berturut-turut tidak dijalankan: kamu langsung masuk Penjara.
  3. Setelah lemparan terakhir, pilih satu penutup: bangun, tawarkan tukar, atau selesai.
- **Petak yang belum dimiliki:** kota, transportasi, dan layanan umum boleh dibeli sesuai harganya, atau dilewati. Kalau uangnya kurang, boleh ke Bank dulu. Yang dibeli dari sebuah kota baru tanahnya. Setelah membeli, sertifikatnya diserahkan.
- **Kota lawan:** bayar sewanya. Sewa = sewa dasar × jumlah kota sewarna milik pemiliknya × pengali tahapnya: tanah 1, rumah 2, hotel 4, landmark 7.
- **Transportasi lawan** (Stasiun KRL, Pelabuhan, Bandara, Terminal bus): sewanya 6 × jumlah transportasi milik pemiliknya, paling banyak 24.
- **Layanan umum lawan** (Pembangkit listrik, Perusahaan air): sewanya jumlah dadu, atau dua kalinya kalau pemiliknya punya keduanya.
- **"Siji!":** bayar sewa 1 koin saja. Tiap orang mulai dengan satu, dan mendapatkannya lagi saat berhenti di Parkir gratis. Paling banyak menyimpan satu.
- **Bangun:** di akhir giliran, naikkan satu kota mana pun milikmu satu tahap: rumah, hotel, lalu landmark. Rumah berharga setengah harga tanahnya, hotel sama dengan harga tanah, dan landmark satu setengah kalinya, dibulatkan ke atas.
- **Tukar guling:** tawarkan satu milikmu untuk satu milik lawan, keduanya tanpa bangunan dan tidak digadaikan. Selisih harganya dihitung dan dibayar otomatis dengan koin. Lawan menerima atau menolak dalam 20 detik. Tiap orang punya tiga tawaran per match.
- **Gajian:** setiap melewati atau berhenti di Mulai, dapat 15 koin.
- **Bank** buka di giliranmu sendiri:
  - **Pinjaman:** 10 koin sekali pinjam, paling banyak 20. Setiap gajian, 5 koin pokok dan bunga 10% dari sisa utang langsung terpotong. Boleh dilunasi lebih cepat, asal tidak di giliran yang sama dengan meminjamnya.
  - **Gadai:** dapat setengah nilai propertinya (harga ditambah biaya semua bangunannya). Propertinya tetap milikmu dan tetap dihitung untuk warnanya, tetapi tidak menghasilkan sewa, tidak bisa dibangun, dan tidak bisa ditukar. Menebusnya seharga uang gadainya ditambah 10%.
- **Uang kurang:** pinjam atau gadaikan sampai cukup. Kalau Bank sudah tidak bisa memberi apa-apa lagi, kamu bangkrut: bayar seadanya, lalu keluar dari match dan menonton sisanya. Kalau yang tidak terbayar sewa, semua milikmu jatuh ke pemilik kota itu, lengkap dengan bangunannya, dan yang digadaikan tetap tergadai. Kalau pajak, kartu, atau uang jaminan, semuanya kembali dijual Bank tanpa bangunan.
- **Di Penjara:** lempar kembar untuk keluar, tanpa lemparan tambahan. Setelah dua giliran gagal, bayar 4 koin lalu jalan. Selama tertahan kamu tetap menerima sewa.
- **Selesai:** begitu tinggal satu pemain yang belum bangkrut, tanpa batas putaran. Pemain lain diurutkan dari yang paling lama bertahan. Keluar dari match dihitung sama dengan tersingkir saat itu.
- **Waktu habis:** server menyelesaikan seluruh giliran itu: melempar, tidak membeli, membayar sewa penuh, dan tidak membangun. Kalau uangnya kurang, server meminjam dulu, lalu menggadaikan yang sewanya paling kecil.

### Papan

Persegi 9 × 9 dengan 32 petak di tepinya, berputar searah jarum jam dari kanan bawah. Keempat sudutnya Mulai, Penjara, Parkir gratis, dan Masuk penjara. Tengahnya untuk dadu, keterangan petak, dan tombol keputusan.

```
16  17  18  19  20  21  22  23  24
15                              25
14                              26
13                              27
12                              28
11                              29
10                              30
 9                              31
 8   7   6   5   4   3   2   1   0
```

| Petak | Nomor | Akibatnya |
| --- | --- | --- |
| Mulai | 0 | Start. Melewatinya atau berhenti di situ memberi 15 koin |
| Pajak penghasilan | 3 | Bayar 10% dari kekayaanmu, dibulatkan ke atas |
| Penjara | 8 | Kalau hanya berkunjung, tidak terjadi apa-apa |
| Kas warga | 10, 19 | Satu kartu Kas warga |
| Parkir gratis | 16 | "Siji!"-mu kembali kalau sudah terpakai |
| Kejutan | 6, 22 | Satu kartu Kejutan |
| Masuk penjara | 24 | Langsung ke Penjara dan tertahan, tanpa melewati Mulai |
| PBB | 30 | Bayar 1 koin per milikmu, ditambah 1 koin per tahap bangunan |
| Terminal bus | 4 | Dijual 14 koin, tanpa bangunan |
| Pelabuhan | 12 | Dijual 14 koin, tanpa bangunan |
| Bandara | 20 | Dijual 14 koin, tanpa bangunan |
| Stasiun KRL | 28 | Dijual 14 koin, tanpa bangunan |
| Pembangkit listrik | 13 | Dijual 12 koin, tanpa bangunan |
| Perusahaan air | 26 | Dijual 12 koin, tanpa bangunan |

Kotanya 16, empat sewarna di tiap sisi: Sumatra (merah muda), Kalimantan dan Sulawesi (hijau muda), Bali sampai Papua (biru muda), dan Jawa (cokelat). Warna pemain tidak dipakai untuk kota.

| Petak | Kota | Landmark | Warna | Harga | Biaya rumah / hotel / landmark | Sewa tanah / rumah / hotel / landmark dengan satu kota | Sewa tertinggi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Banda Aceh | Masjid Raya Baiturrahman | merah muda | 6 | 3 / 6 / 9 | 2 / 4 / 8 / 14 | 56 |
| 2 | Bukittinggi | Jam Gadang | merah muda | 7 | 4 / 7 / 11 | 2 / 4 / 8 / 14 | 56 |
| 5 | Palembang | Jembatan Ampera | merah muda | 8 | 4 / 8 / 12 | 2 / 4 / 8 / 14 | 56 |
| 7 | Medan | Istana Maimun | merah muda | 9 | 5 / 9 / 14 | 2 / 4 / 8 / 14 | 56 |
| 9 | Pontianak | Tugu Khatulistiwa | hijau muda | 10 | 5 / 10 / 15 | 3 / 6 / 12 / 21 | 84 |
| 11 | Banjarmasin | Pasar Terapung | hijau muda | 11 | 6 / 11 / 17 | 3 / 6 / 12 / 21 | 84 |
| 14 | Manado | Taman Laut Bunaken | hijau muda | 12 | 6 / 12 / 18 | 3 / 6 / 12 / 21 | 84 |
| 15 | Makassar | Benteng Rotterdam | hijau muda | 13 | 7 / 13 / 20 | 3 / 6 / 12 / 21 | 84 |
| 17 | Ambon | Gong Perdamaian Dunia | biru muda | 14 | 7 / 14 / 21 | 4 / 8 / 16 / 28 | 112 |
| 18 | Jayapura | Jembatan Youtefa | biru muda | 15 | 8 / 15 / 23 | 4 / 8 / 16 / 28 | 112 |
| 21 | Labuan Bajo | Pulau Komodo | biru muda | 16 | 8 / 16 / 24 | 4 / 8 / 16 / 28 | 112 |
| 23 | Denpasar | Monumen Bajra Sandhi | biru muda | 17 | 9 / 17 / 26 | 4 / 8 / 16 / 28 | 112 |
| 25 | Magelang | Candi Borobudur | cokelat | 18 | 9 / 18 / 27 | 5 / 10 / 20 / 35 | 140 |
| 27 | Bandung | Gedung Sate | cokelat | 20 | 10 / 20 / 30 | 5 / 10 / 20 / 35 | 140 |
| 29 | Surabaya | Patung Sura dan Baya | cokelat | 22 | 11 / 22 / 33 | 6 / 12 / 24 / 42 | 168 |
| 31 | Jakarta | Monas | cokelat | 24 | 12 / 24 / 36 | 6 / 12 / 24 / 42 | 168 |

Dengan dua, tiga, atau empat kota sewarna di satu tangan, semua sewanya dikali dua, tiga, atau empat.

Di simulasi pemain santai berempat, rata-rata 11 landmark berdiri di akhir match.

Angka di bagian ini memakai satuan engine. Di layar, 1 satuan ditulis Rp100 juta.

Ada dua tumpukan, Kejutan dan Kas warga, masing-masing dua belas kartu. Peluangnya selalu sama karena kartunya diundi, tidak ditumpuk. Ceritanya dari kehidupan sehari-hari di Indonesia.

| Kejutan | Akibatnya |
| --- | --- |
| Musim mudik | Dapat 8 koin |
| Jualanmu viral | Dapat 6 koin |
| Panen raya | Dapat 5 koin |
| Telat lapor SPT | Bayar 6 koin |
| Absen ronda | Bayar 3 koin |
| Banjir kiriman | Bayar 1 koin per milikmu |
| Ngecat buat 17-an | Bayar 2 koin per tahap bangunan |
| Pulang kampung | Ke Mulai, sekalian gajian |
| Ikut rombongan | Maju 3 petak, lalu jalankan petaknya |
| Jalan-jalan ke Monas | Maju ke Jakarta, lalu jalankan petaknya |
| Mudik naik kapal | Maju ke Pelabuhan, lalu jalankan petaknya |
| Parkir sembarangan | Ke Penjara dan tertahan |

| Kas warga | Akibatnya |
| --- | --- |
| THR cair | Dapat 10 koin |
| Bazar RT laris | Dapat 6 koin |
| Bagi hasil koperasi | Dapat 4 koin |
| Sisa iuran warga | Dapat 3 koin |
| Juara panjat pinang | Dapat 2 koin |
| Kebanyakan gorengan | Bayar 5 koin |
| Patungan pos ronda | Bayar 4 koin |
| Tahun ajaran baru | Bayar 3 koin |
| Kondangan | Bayar 2 koin |
| Arisan cair | Terima 3 koin dari tiap lawan. Yang koinnya kurang membayar seadanya |
| Gotong royong | Satu tahap bangunan gratis di kotamu yang biayanya paling murah |
| Pengeras suara baru | "Siji!"-mu kembali kalau sudah terpakai |

### Bedanya dengan Monopoly biasa

| Yang biasa | Siji Juragan | Alasannya |
| --- | --- | --- |
| Mulai dengan uang saja | Ditambah dua sertifikat acak | Uang sewa di lima putaran pertama naik sekitar tiga kali lipat |
| Tukar-menukar bebas, termasuk memberi uang | Tukar guling satu lawan satu, selisihnya dihitung server | Tukar bebas adalah celah sekongkol terbesar |
| Satu warna lengkap untuk membangun | Satu kota sudah cukup | Berdua, warna lengkap hanya muncul di 17% match |
| Lelang | Tidak ada | Butuh tawaran rahasia serentak, jadi di satu HP layarnya harus dioper |
| Sewa harus ditagih | Terpotong sendiri | Tidak ada sewa yang lolos karena pemiliknya lengah |

### Mencegah kecurangan

**Prinsipnya: tidak ada cara memberi uang ke pemain lain.** Koin hanya pindah antarpemain lewat sewa, kartu Arisan, dan selisih Tukar guling. Jumlahnya selalu dihitung server, dan tidak ada pesan dari klien yang berisi jumlah koin. Karena itu, selain sewa yang memang terutang dan warisan dari pemain yang bangkrut karenanya, keputusan seorang pemain tidak pernah menambah kekayaan pemain lain.

| Celah | Penutupnya |
| --- | --- |
| Salah hitung langkah, ambil uang bank, lupa bayar sewa | Server yang menggerakkan pion dan memindahkan koin. Klien hanya mengirim niat |
| Melempar ulang dadu yang jelek | Satu lemparan per langkah, dijaga `rev`, dan hasilnya disimpan sebelum dikirim. Putus koneksi tidak membatalkannya |
| Menebak dadu berikutnya | Room mencampur acak baru dari `crypto` ke `rngState` sebelum setiap langkah. Lihat catatan di bawah |
| Mengintip kartu kejutan | Tidak ada tumpukan yang bisa diintip. Kartunya diundi saat petaknya diinjak |
| Memberi properti atau uang ke teman | Tukar guling bernilai sama, dan properti tidak bisa dijual. Gadai hanya ke Bank |
| Sengaja membayar sewa teman | Pion hanya digerakkan dadu dan kartu. Tidak ada petak yang bisa dipilih |
| Keluar saat teman unggul | Match tetap jalan. Properti yang ditinggalkan kembali kosong tanpa bangunan, tidak jatuh ke siapa pun |
| Sengaja bangkrut di kota teman | Petak tujuan ditentukan dadu, dan jatah Bank harus habis dulu. Di simulasi cara ini merugikan keduanya, lihat di bawah |
| Keluar supaya tidak membayar utang | Sisa jatah pinjaman dan gadainya dipakai dulu untuk membayar penagihnya, baru pemain itu keluar |
| Mengulur waktu saat giliran | Jam dihitung sejak giliran mulai dan sejak tiap lemparan, bukan per keputusan. Dengan batas 30 detik, satu giliran paling lama 2 menit 20 detik, termasuk menunggu jawaban tawaran |
| Mengulur waktu dengan putus-sambung | Jatah jeda 5 menit per orang per match. Lihat catatan di bawah |
| Membanjiri lawan dengan tawaran | Tiga tawaran per match, dan tawaran menutup giliran. Tawaran yang tidak dijawab dianggap ditolak dan tidak dihitung sebagai lalai |
| Pesan palsu, di luar giliran, atau ketukan ganda | Skema Valibot, pengecekan giliran dan fase, dan `rev` |
| Mengganti aturan di tengah match | Sudah ditolak server |
| Bot memihak sesama bot | Bot hanya menerima `PlayerView`, dan menilai tawaran dengan ukuran yang sama untuk siapa pun |
| Tidak percaya hitungannya | Riwayat uang: setiap koin yang masuk dan keluar tercatat dengan alasannya, dan bisa dibuka siapa pun |

Dua di antaranya adalah celah di kode yang sudah ada, dan berlaku untuk semua game. Keduanya sudah ditutup 1 Januari 2027:

- **Dadu berasal dari sfc32, yang bukan generator kriptografis.** Satu match berempat memperlihatkan sekitar 140 angka dadu, kira-kira 360 bit informasi, sedangkan state-nya 128 bit dan kodenya terbuka. Jadi secara teori state-nya bisa dihitung balik. Belum dicoba apakah praktis. Sekarang setiap pesan dan alarm mencampurkan acak baru.
- **Jeda bisa diulang tanpa batas.** `presence()` di `apps/room/src/room.ts` dulu memberi 2 menit baru setiap kali pemain terputus. Dicoba langsung di kode room: pemain yang kembali tiap 119 detik membekukan match 10 menit, dan lawannya tidak pernah bisa mengakhirinya. Sekarang ada jatah 5 menit per orang per match.

**Sekongkol.** Simulasi menghitung seberapa sering salah satu dari dua orang menang, kalau mereka bekerja sama dibanding kalau keduanya main sendiri-sendiri dengan kemampuan yang sama. Berempat, 10.000 sampai 20.000 match per angka.

| Aturan | Cara sekongkol | Main sendiri-sendiri | Bersekongkol | Tambahannya |
| --- | --- | --- | --- | --- |
| Tukar-menukar bebas | Menyerahkan semua properti dan uang | 2,21 | 3,87 | 76% |
| Rancangan pertama, keluar dihitung bangkrut | Keluar saat temannya unggul | 2,04 | 2,92 | 43% |
| **Siji Juragan** | Selalu setuju bertukar, dan menyimpan "Siji!" untuk lawan lain | 2,18 | 2,33 | 7% |
| **Siji Juragan** | Keluar saat temannya unggul | 2,00 | 1,79 | malah rugi 11% |
| Siji Juragan tanpa Tukar guling | Menyimpan "Siji!" untuk lawan lain | 2,17 | 2,24 | 3% |

Angkanya kelipatan jatah adil, dan 4,00 berarti pasti menang. Bertiga tambahannya 5%. Dari 48 cara yang dicari, yang terbaik untuk satu orang menaikkan peluang temannya menjadi 1,59 kali jatah adil, dari 25% ke 40%, tetapi penolongnya mengorbankan peluangnya sendiri sehingga berdua mereka lebih jarang menang.

**Diukur ulang dengan Bank dan papan 32 petak** (2 Januari 2027): saling bertukar dan menyimpan "Siji!" menambah 5,2% berempat (12.000 match) dan 6,5% bertiga (6.000 match). Keluar saat temannya unggul malah rugi 13,7% berempat dan 7,9% bertiga.

**Diukur lagi dengan aturan bangkrut dan dua sertifikat awal** (2 Januari 2027, berempat): saling bertukar dan menyimpan "Siji!" menambah 6% (2,20 menjadi 2,34, masing-masing sekitar 7.500 match). Kalau penolongnya juga meminjam sebanyak mungkin dan tidak pernah membayar kembali supaya cepat bangkrut, berdua mereka malah 5% lebih jarang menang (2,08, 3.500 match).

**Yang tidak bisa ditutup:**

- **Satu orang memakai dua HP** mendapat dua kursi, jadi peluangnya dua kali lipat. Server tidak bisa membedakannya dari dua orang. Jalan keluarnya hanya saling kenal di room.
- **Pemilik laptop atau HP server** di mode LAN dan Siji Host bisa mengubah programnya. Kalau tidak saling percaya, pakai room online.
- **Satu HP dan lawan bot** menyimpan match di browser, jadi bisa diubah lewat DevTools. Di sini `rngState` sengaja tidak dicampur acak baru, supaya memuat ulang halaman tidak menjadi cara melempar ulang.
- **Host bisa menutup room** saat hampir kalah. Match-nya batal tanpa pemenang. Ini fitur yang sudah ada.

### Hasil simulasi

**Aturan sekarang** (2 Januari 2027, main sampai tinggal satu, 2.900 sampai 6.800 match per susunan di engine, pemain santai):

| Ukuran | 2 kursi | 3 kursi | 4 kursi |
| --- | --- | --- | --- |
| Median lemparan (95% selesai dalam) | 67 (132) | 88 (149) | 109 (172) |
| Kira-kira menit, 11 detik per lemparan | 12 (24) | 16 (27) | 20 (32) |
| Lemparan terbanyak | 271 | 268 | 363 |
| Median putaran (95%) | 29 (57) | 29 (52) | 29 (52) |
| Yang bangkrut pertama menonton, dalam menit | - | 4 (14) | 8 (18) |
| Sewa yang dibayar per match | 11 | 21 | 34 |
| Peluang menurut urutan jalan | 1,01 / 0,99 | 1,00 / 1,02 / 0,98 | 1,01 / 0,97 / 1,05 / 0,97 |

Semua match selesai sendiri. Tanpa bonus 6 koin per urutan, pemain pertama berempat menang 1,10 kali jatah adil dan yang terakhir 0,91.

**Aturan sebelumnya, 15 putaran** (2 Januari 2027, 4.000 match per susunan di engine, pemain santai):

| Ukuran | 15 putaran, empat kursi | Sebelum ada Bank |
| --- | --- | --- |
| Median lemparan (95% selesai dalam) | 70 (76) | 70 (76) |
| Match yang ada bangkrutnya | 41% | 56 sampai 58% |
| Landmark jadi per match | 6,2 | 2 sampai 2,5 |
| Yang memimpin di tengah akhirnya menang | 45% | 48% |

- **Per match berempat** ada sekitar 5 pinjaman, 4,5 gadai, dan 9 kartu. Tiap pemain gajian sekitar 3 kali.
- **Urutan jalan adil:** peluang tiap kursi 0,95 sampai 1,05 kali jatah adil, di 10 maupun 15 putaran.
- **Bertiga** median 53 lemparan, dan di 19% match ada yang bangkrut.

**Simulasi lama, papan 28 petak dengan modal 60.** Diukur di luar engine, 15.000 match per baris, dengan pemain santai yang kadang melewatkan pembelian. Satu lemparan berarti dua dadu.

| Putaran | Kursi | Median lemparan | 95% selesai dalam | Terpanjang | Ada yang kehabisan modal | Yang memimpin di tengah akhirnya menang |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 2 | 23 | 27 | 33 | 1% | 70% |
| 10 | 3 | 35 | 39 | 46 | 5% | 55% |
| 10 | 4 | 46 | 51 | 60 | 12% | 47% |
| 15 (bawaan) | 2 | 35 | 39 | 46 | 7% | 68% |
| 15 (bawaan) | 3 | 52 | 57 | 64 | 32% | 53% |
| 15 (bawaan) | 4 | 70 | 76 | 86 | 58% | 48% |
| 20 (dibuang) | 4 | 93 | 100 | 110 | 88% | 58% |

- **Lamanya** kira-kira 13 menit berempat dan 6 menit berdua, dengan anggapan 5 detik per lemparan, 5 detik per keputusan, dan 3 detik untuk menutup giliran.
- **Urutan jalan adil:** peluang tiap kursi 0,95 sampai 1,06 kali jatah adil.
- **Keputusan berpengaruh** (satu pemain di meja santai berempat): yang menjaga cadangan uang dan menyimpan "Siji!" untuk sewa mahal 1,42; menimbun uang 0,75; tidak pernah memakai "Siji!" 0,71; tidak pernah bertukar 0,70; tidak pernah membangun 0,63; tidak pernah membeli 0,03.
- **Tukar guling menghidupkan warna lengkap:** di match berempat, 54% punya pemain dengan satu warna lengkap. Tanpa bertukar hanya 2 sampai 3%.

Yang dicoba lalu dibuang:

- **Beli paksa 1,5 kali nilai:** tidak pernah memakainya 1,01 dan selalu memakainya 1,02, jadi hampir tidak berpengaruh, padahal menambah satu keputusan per sewa.
- **Selesai saat ada yang bangkrut pertama:** membuka celah keluar demi teman. Sekarang yang lain main terus sampai tinggal satu.
- **Sewa naik mulai putaran 16** untuk mempercepat akhir: berempat sekitar 17 menit, bukan 20 lebih. Pemilik proyek memilih tanpa percepatan.
- **Tukar hanya kalau keduanya mendapat properti sewarna:** tambahan sekongkolnya hanya turun dari 7% ke 6%, dan aturannya lebih sulit dijelaskan.
- **20 putaran:** di 88% match ada yang kehabisan modal, rata-rata di putaran ke-14, lalu bermain enam putaran tanpa harapan.
- **Dadu yang bisa dibuktikan adil** (server dan pemain saling mengunci angka acak): hanya berguna melawan pemilik server LAN, dan `crypto.subtle` tidak tersedia di halaman `http://`.

Simulasi mengukur panjang, keadilan, dan sekongkol, bukan keseruan. Pemainnya sederhana, jadi cara curang yang lebih cerdik mungkin belum ketemu. 

**Simulasi lama diukur ulang di engine** (1 Januari 2027, papan 28 petak, 6.000 sampai 12.000 match per angka). Hasilnya sama dengan simulasi, dalam batas kebetulan:

- **Sekongkol:** saling bertukar dan menyimpan "Siji!" menambah 7% berempat (2,37 dibanding 2,21) dan 8% bertiga (2,18 dibanding 2,02). Keluar saat temannya unggul malah rugi 9%.
- **Panjang:** 15 putaran berempat 70 lemparan, 95% selesai dalam 76, terpanjang 83. Kehabisan modal di 56% match, rata-rata di putaran ke-12 atau ke-13.
- **Urutan jalan:** 0,93 sampai 1,05 kali jatah adil.
- **Keputusan:** pemain hati-hati 1,41; menimbun uang 0,76; tanpa "Siji!" 0,73; tanpa bertukar 0,66; tanpa membangun 0,62; tanpa membeli 0,04.

`packages/engine/test/collusion.test.ts` mengulang pengukuran sekongkol berempat di setiap `pnpm test`, dan gagal kalau tambahannya 10% atau lebih.

### Algoritma

Semua state permainannya terbuka. Yang rahasia hanya `rngState`.

```ts
type Market = {
  seats: Seat[]; // urutan jalan
  lap: number; // mulai dari 1
  cells: number[]; // per kursi, 0 sampai 31
  coins: number[];
  loans: number[]; // utang ke Bank
  properties: { owner: Seat | null; level: number; pawned: boolean }[]; // 16 kota urut petak, lalu 6 lainnya
  shouts: boolean[]; // masih punya "Siji!"
  jailed: number[]; // sisa giliran di Penjara, 0 = bebas
  offersLeft: number[];
  ledger: (Payment & { lap: number })[]; // riwayat uang ronde ini
  dice: [number, number] | null;
  doubles: number; // kembar berturut-turut di giliran ini
  card: Surprise | null; // kartu kejutan terakhir
  borrowed: boolean; // sudah meminjam di giliran ini, jadi belum boleh melunasi
  debt: { amount: number; to: Seat | null; reason: PaymentReason } | null; // to null = ke Bank
  offer: { from: Seat; give: number; take: number; due: number } | null; // due: dibayar penawar, negatif = diterima
};
```

| Fase | Yang memutuskan | Langkah sah | Kalau waktu habis |
| --- | --- | --- | --- |
| `turn` | Pemain giliran | `roll`, Bank | Lempar |
| `buy` | Pemain giliran, di properti kosong yang terbeli dengan uangnya ditambah sisa jatah Bank | `buy` kalau uangnya cukup, `pass`, Bank | `pass` |
| `rent` | Pemain giliran, hanya kalau masih punya "Siji!" | `payRent` dengan `siji` ya atau tidak | Bayar penuh |
| `debt` | Pemain giliran yang koinnya kurang | `borrow`, `pawn` | Pinjam, lalu gadaikan yang sewanya paling kecil |
| `closing` | Pemain giliran, setelah lemparan terakhir | `build`, `offerSwap`, `endTurn`, Bank | `endTurn` |
| `offer` | Pemilik properti yang diminta | `answerSwap` | Tolak |

"Bank" di tabel berarti `borrow`, `repay`, `pawn`, dan `redeem`, sejauh bisa dilakukan. Setelahnya fase yang sama berlanjut.

- **Satu jalan untuk uang:** semua perpindahan lewat `pay(from, to, amount, reason)`, yang mencatat event `paid`. Riwayat uang dan tes neraca memakai event yang sama.
- **Fase yang tidak ada pilihannya dilewati.** Properti yang tidak terbeli, sewa tanpa "Siji!", dan penutup tanpa bangunan atau tawaran yang mungkin langsung lanjut. Bank saja tidak cukup untuk membuka fase `closing`.
- **Langkah sah dihitung satu fungsi,** `marketMoves(market, phase, seat)`, yang dipakai engine, bot, dan layar.
- **Pemain yang keluar:** sewa yang terutang dibayar dengan sisa jatah pinjaman dan gadainya, tawaran yang melibatkannya batal, lalu miliknya kembali kosong. Kalau tinggal satu pemain, ia menang, seperti di game lain.

**Bot Jago** menyimpan cadangan 6 koin, mengutamakan warna yang sudah dimiliki, membangun di properti dengan tambahan sewa terbesar per koin, dan memakai "Siji!" untuk sewa 6 ke atas. Tawaran diterima kalau sewanya sendiri naik dan kenaikan lawan paling banyak 1,5 kalinya. Kalau uangnya kurang untuk properti kedua dan seterusnya di satu warna, ia meminjam dulu, dan melunasi utangnya saat uangnya longgar. **Gampang** sering asal pilih, dan **Biasa** campuran keduanya.

### Layar

- **Papan di HP:** di layar 360 px satu petak sekitar 35 px. Petak hanya menampilkan gambar dan pemiliknya. Rumah dan hotel digambar utuh di petaknya, beratap warna pemilik. Ketukan menuju petak terdekat, seperti di Siji-do.
- **Tengah papan** menampilkan dadu dan kabar. Setelah mendarat di properti yang harus diputuskan, sertifikatnya muncul sebagai popup dengan tombol keputusannya.
- **Tombol keputusan** ada di bar bawah, paling banyak tiga ditambah tombol Bank, dekat jempol. Di laptop ada di panel kanan.
- **Akibat selalu tertulis di tombol,** misalnya "Beli Rp1,4 M, sisa Rp900 jt" atau "Siji! Rp100 jt, bukan Rp2,4 M".
- **Kepala meja:** koin dan kekayaan tiap pemain, tanda "Siji!", dan putaran ke berapa.
- **Tukar guling:** pilih milikmu, pilih milik lawan, lalu lihat selisih koin dan sewa kedua pihak sebelum dan sesudahnya. Semua orang melihat tawaran dan jawabannya.
- **Bank** (`Bank.svelte`) menampilkan uang, utang, cicilan berikutnya, dan semua sertifikatmu dengan tombol gadai atau tebus.
- **Riwayat uang** dibuka dari menu meja.
- **Satu HP tanpa oper,** seperti Siji-do, karena tidak ada yang dirahasiakan.
- **Keyboard dan pembaca layar:** tiap petak adalah tombol yang menyebut nama, pemilik, dan sewanya. Kepemilikan ditandai warna dan bentuk, bukan warna saja.

### Cara memasangnya

| Bagian | Perubahan |
| --- | --- |
| `packages/engine` | `Rules.game` bertambah `'juragan'`, aturan main di `trading.ts`, state `market`, lima fase baru, dan peringkat menurut siapa yang bertahan paling lama |
| `packages/protocol` | Pesan `buy`, `pass`, `payRent`, `build`, `borrow`, `repay`, `pawn`, `redeem`, `offerSwap`, dan `answerSwap`. `roll` dan `endTurn` sudah ada. Aturan kapan jam mulai lagi ditaruh di sini, dipakai room dan satu HP |
| `apps/room` | Acak baru sebelum tiap langkah, dan jatah jeda per orang |
| `apps/lan`, `apps/android` | `receive` dan `alarm` ikut membawa byte acak, jadi `HostServer.java` berubah dan butuh rilis Siji Host |
| `packages/bot` | Strategi Gampang dan Jago |
| `apps/web` | Papan persegi, kartu petak, tukar guling, riwayat uang, dan Cara main. Dadu (`RollingDie.svelte`), gerak pion (`walk.ts`), dan pion (`Pawn.svelte`) dari Siji-do dipakai ulang |

- **Batas empat kursi** sudah ada lewat `seatLimit`, tinggal dipakai.
- **Aturan yang ditawarkan:** batas waktu mikir dan "Jujur atau Berani". WANI!, 18+, main tim, target poin, dan durasi tidak berlaku.
- **Batas waktu mikir** terpilih 30 detik saat Siji Juragan dipilih untuk room, dan host tetap bisa mematikannya.

### Pengujian

- **Neraca:** di setiap langkah match acak, perubahan koin sama persis dengan jumlah event `paid`, dan tidak ada koin negatif.
- **Tidak ada pemberian:** di state acak, setiap langkah pilihan (beli, lewat, bangun, pinjam, gadai, tebus, tukar, selesai) tidak menambah kekayaan pemain lain.
- **Fase × langkah:** tabel semua pasangan, dan yang tidak sah harus ditolak tanpa mengubah state.
- **Keluar di setiap fase,** termasuk saat berutang, menawar, ditawari, dan dijeda.
- **Acak baru:** dua room dengan state sama tetapi byte acak berbeda menghasilkan dadu berbeda. `rngState` tidak pernah ada di `PlayerView` maupun tampilan penonton.
- **Waktu:** satu giliran tidak pernah melewati batasnya, dan jatah jeda habis walau pemainnya terus putus-sambung.
- **Sekongkol:** simulasi penolong diulang di engine dengan bot. Tambahannya paling banyak 10%, kalau lebih aturannya ditinjau lagi.
- **Tidak macet:** 3.000 match acak selesai tepat saat tinggal satu pemain. Satu match acak sekarang ratusan langkah, jadi jumlah langkah yang diuji tetap sebanyak sebelumnya.

### Risiko

- **Pekerjaan layarnya besar:** papan, kartu petak, dan tukar guling semuanya baru.
- **Yang bangkrut duluan menunggu,** berempat median 8 menit. Ia bisa menonton, mengobrol, atau keluar.
- **Panjang match tidak terjamin.** 5% match berempat lebih lama dari 32 menit.
- **Berdua, yang unggul sulit dikejar:** 68%, mirip Siji-do.
- **Tawaran bisa jarang diterima orang sungguhan.** Simulasi menganggap setengah tawaran yang menguntungkan kedua pihak diterima.

### Urutan kerja

1. **Dua celah lama:** acak baru dan jatah jeda. Berguna untuk semua game, jadi bisa dirilis duluan.
2. **Engine:** tes skenario, tes acak, neraca, dan simulasi sekongkol.
3. **Protokol dan room,** termasuk jam per giliran.
4. **Bot dan papan polos,** lalu dicoba pemilik proyek.
5. **Gambar, bunyi, animasi, dan Cara main.**
6. **E2E, deploy, dan rilis Siji Host.**

### Keputusan

Dijawab pemilik proyek, 1 Januari 2027. Semua usulan disetujui.

1. **Match selesai setelah 15 putaran,** tanpa ada yang tersingkir.
2. **Tukar guling bernilai sama,** bukan tukar-menukar bebas.
3. **Membangun cukup dengan satu kota** (awalnya dua properti sewarna, diganti saat petaknya menjadi kota).
4. **Jatah jeda 5 menit per orang per match,** untuk semua game.
5. **Namanya Siji Juragan.**

Dijawab pemilik proyek, 2 Januari 2027, setelah masukan pemain:

1. **Papannya 32 petak,** bukan 36 atau 40, supaya rumah dan hotel masih terbaca di HP.
2. **Daya belinya yang dinaikkan,** bukan nominal harganya yang diturunkan.
3. **Pinjaman dicicil dari gaji,** dan gadai dapat setengah nilai dengan tebusan tambah 10%.
4. **Match selesai saat tinggal satu yang belum bangkrut,** tanpa batas putaran dan tanpa percepatan. Ini menggantikan keputusan 15 putaran di atas.
5. **Aset yang bangkrut jatuh ke penagih sewanya,** bukan selalu ke Bank.
6. **Tiap pemain mulai dengan dua sertifikat acak.**
