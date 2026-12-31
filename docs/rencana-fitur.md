# Rencana fitur setelah rilis pertama

Catatan untuk tiga fitur yang diminta, belum dikerjakan. `desain-teknis.md` menyebut penonton dan lebih dari dua pemain di luar rilis pertama, jadi ketiganya masuk rilis berikutnya. Setelah rencana ini disetujui, bagian "Keputusan dan cakupan" di `desain-teknis.md` dan daftar tahap di `tugas.md` perlu diperbarui lebih dulu.

Fitur:

1. Aturan main buatan pembuat room.
2. Tiga sampai empat pemain.
3. Penonton: hanya melihat jalannya permainan.
4. Game baru: Siji Numpuk (menara balok).
5. Game baru: Siji WANI! (kartu tantangan).
6. Musik latar yang khas, bisa dimatikan.
7. Aplikasi Android: HP jadi server lewat hotspot, tanpa internet.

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

## 4 dan 5. Game baru: Siji Numpuk dan Siji WANI!

Keduanya dicatat 30 Desember 2026. Siji Numpuk sudah dirancang, Siji WANI! belum. Keduanya dikerjakan setelah fitur 1–3, karena butuh 3–4 pemain dan room yang sudah matang.

**Batas yang berlaku untuk keduanya:** yang diambil hanya jenis permainannya, yaitu menara balok bergiliran dan kartu tantangan. Nama, aturan tertulis, gambar, dan tampilan produk aslinya tidak dipakai. Aturan `CLAUDE.md` tentang nama dan gambar UNO juga berlaku untuk "Stacko" dan "Dare". Keduanya juga merek dagang Mattel, jadi tidak muncul di kode, UI, metadata, aset, maupun materi promosi. Mekaniknya dirancang sendiri dengan tokoh dan warna Siji, lalu dicek ulang di daftar "sebelum rilis publik".

### Siji Numpuk: menara balok

Pemain bergiliran menarik satu balok dari menara dan menaruhnya di puncak. Yang merobohkan menara kalah. Dulu dicatat dengan nama "Siji Tumpuk"; namanya diganti supaya tidak tertukar dengan aturan "Tumpuk +2 dan +4".

**Status (31 Desember 2026):** rancangan disetujui pemilik proyek, termasuk semua butir yang awalnya usulan. Tahap 1, coba rasa, siap dicoba di HP: `/coba-numpuk.html` di server dev.

#### Aturan

- **Menara:** 48 balok, 16 tingkat, tiga balok per tingkat, arahnya bersilang tiap tingkat. Ada 12 balok untuk tiap warna Siji: koral, kunyit, laut, plum.
- **Pemain:** 2 sampai 10, online, LAN, Siji Host, dan satu HP. Penonton boleh. Belum ada main tim dan durasi.
- **Warna:** tiap giliran server mengundi satu warna. Pemain menarik balok warna itu. Kalau tidak ada lagi balok warna itu yang bisa diambil tanpa merobohkan menara, warnanya bebas.
- **Balok yang boleh ditarik:** semua di bawah tingkat teratas yang penuh. Kalau tingkat teratas belum penuh, tingkat penuh di bawahnya juga tidak boleh. Game tidak menandai balok yang berbahaya; menilainya adalah bagian dari permainan.
- **Pegang dulu:** mengetuk balok memperlihatkan seberapa seret balok itu kepada semua orang. Pemain boleh memegang paling banyak tiga balok per giliran sebelum menarik salah satunya, dan boleh kembali ke balok yang sudah dipegang.
- **Tarik:** tarikan cepat atau miring menggeser balok di atasnya, dan geseran itu menetap. Melepas balok di tengah jalan mengembalikannya ke tempat semula, tetapi geserannya tetap terjadi. Tarikan lebih dari 2,5 detik membuat tangan gemetar.
- **Taruh:** pemain memilih satu dari tempat kosong di tingkat teratas. Pilihannya bisa mengimbangi menara yang miring.
- **Selesai:** yang merobohkan menara, saat menarik atau menaruh, menjadi juara terakhir, dan yang lain menang bersama. Kalau "Jujur atau Berani" menyala, ia yang kena.
- **Menara habis:** kalau tidak ada satu balok pun yang bisa diambil dengan aman, match selesai dan semua selamat.
- **Waktu habis:** saat menarik, giliran lewat. Saat menaruh, server memilih tempat kosong pertama yang tidak merobohkan menara. Pemain yang keluar sambil membawa balok diperlakukan sama. Tiga kali habis waktu berarti keluar dari match, sama seperti Siji kartu.
- **Pengaturan room:** batas waktu giliran (mati, 20, 30 detik) dan "Jujur atau Berani".
- **Main lagi:** yang kalah jalan dulu, sama seperti Siji kartu.

#### Teknologi

| Bagian | Pilihan | Alasan | Ditolak |
| --- | --- | --- | --- |
| Penentu roboh | TypeScript murni di paket baru `packages/tower` | Jalan di Cloudflare, Node, browser, dan Siji Host tanpa pustaka. Hasilnya selalu sama untuk masukan yang sama | Rapier 3D 0.21 (WASM): 4,4 MB, 1,66 MB setelah gzip, padahal APK Siji Host 2,5 MB. `cannon-es` 36 KB gzip, tetapi tetap simulasi penuh yang tumpukannya harus dibuat stabil |
| Gambar menara | SVG isometrik dari satu sudut tetap | 48 balok cukup ringan, bisa difokus keyboard dan diuji Playwright, dan memakai karakter serta motif yang sudah ada | Three.js: 138 KB gzip, butuh WebGL, dan balok di canvas tidak bisa difokus |
| Gerak | Transisi Svelte dan Web Animations API | Sudah dipakai di proyek | Pustaka animasi baru |
| Gestur | Pointer Events bawaan browser | Satu kode untuk jari, mouse, dan stylus | Pustaka gestur |
| Room, chat, penonton, sambung ulang | `room.ts`, `host.ts`, dan `Transport` yang ada | Tidak ditulis ulang | |

Tidak ada dependensi baru.

**Kenapa satu sudut pandang cukup:** arah balok bersilang tiap tingkat, jadi dari satu sudut selalu terlihat ujung ketiga balok di setiap tingkat, di sisi kiri atau kanan. Menara tidak perlu diputar.

#### Algoritma

Satu balok berukuran 72 × 24 × 19 satuan. Posisinya boleh pecahan. Hanya server yang memutuskan, jadi hasil hitung di HP tidak harus sama persis.

**1. Keseimbangan.** Dihitung untuk setiap batas antar tingkat, dari atas ke bawah:

1. Jumlahkan berat dan posisi semua balok di atas batas itu untuk mendapat titik beratnya.
2. Cari bidang sentuh antara balok di atas dan di bawah batas, yaitu irisan persegi panjangnya.
3. Buat *convex hull* dari sudut-sudut bidang sentuh itu (monotone chain Andrew).
4. Ruang aman = jarak titik berat ke tepi hull terdekat. Nilai negatif berarti di luar tumpuan.

Bagian di atas batas dianggap satu benda kaku. Ini penyederhanaan: satu balok tidak bisa jatuh sendirian, hanya menara dari tingkat tertentu ke atas.

**2. Gangguan dari tarikan.** Klien mengirim jejak jari `[ms, keluar, samping]`. Server menghitung, dengan `seret` 1 sampai 3 dan `beban` = 2 × tingkat di atas balok ÷ jumlah tingkat:

```
kecepatan  = |Δkeluar| ÷ Δms × 100
kasar      = Σ max(0, kecepatan − (7 − seret)) × |Δkeluar| ÷ 72
miring     = max(0, samping terjauh − 1,5)
rapat      = (seret + beban) ÷ 2
geser maju    = 0,2 × kasar × rapat      menetap pada semua tingkat di atas balok
geser samping = 0,1 × miring × rapat     menetap pada semua tingkat di atas balok
telat         = detik di atas 2,5 detik
goyangan      = 0,325 × kasar × rapat + 0,16 × miring + 1,5 × telat
```

Kedua geseran paling jauh 24 satuan, selebar satu balok.

**3. Roboh atau tidak.** Setelah balok dilepas, menara roboh kalau di salah satu batas ruang amannya tidak lebih besar dari goyangan × (tingkat di atas batas ÷ jumlah tingkat). Setelah balok ditaruh, pemeriksaan diulang tanpa goyangan. Tidak ada undian di sini. Yang acak hanya susunan warna, tingkat seret, dan warna giliran, semuanya dari `rngState`.

**4. Animasi di klien.** Goyangan memakai pegas teredam, dan bagian menara yang lebih tinggi bergerak lebih jauh. Saat roboh, bagian di atas batas yang gagal miring ke arah titik beratnya, lalu tiap balok jatuh dengan rumus gerak parabola. Semua itu hanya tampilan. Dengan `prefers-reduced-motion`, menara langsung berganti ke gambar roboh.

**Hasil uji dengan jari tiruan** (150 match per baris; gerakan jari disimulasikan dengan profil percepatan manusia, sudut meleset, dan gemetar; pemain sesekali salah memilih balok):

| Cara menarik | Giliran sampai selesai (p10 / median / p90) | Menara habis |
| --- | --- | --- |
| Jari hati-hati, 2 detik | 15 / 37 / 56 | 23% |
| Jari biasa, 1,1 detik | 6 / 12 / 18 | 0% |
| Jari buru-buru, 0,6 detik | 1 / 5 / 10 | 0% |
| Sentakan, 0,25 detik | 0 / 1 / 3 | 0% |
| Tombol tahan, teliti | 14 / 41 / 57 | 37% |
| Tombol tahan, biasa | 10 / 25 / 39 | 1% |
| Tombol tahan terus tanpa dilepas | 5 / 11 / 16 | 0% |

Satu pemeriksaan menara sekitar 0,08 ms dan mencari semua balok aman sekitar 2 ms di laptop.

**Yang belum terbukti:** jari tiruan bukan jari sungguhan, jadi angkanya masih perlu dicoba di HP. Tombol tahan masih lebih mudah daripada jari.

#### State dan yang boleh dilihat

```ts
type Block = { id: number; color: Color; grip: 1 | 2 | 3; slot: 0 | 1 | 2; x: number; y: number };
type TowerRules = { timer: 0 | 20 | 30; punishment: boolean };
type TowerPhase = 'lobby' | 'pull' | 'place' | 'paused' | 'matchOver';

type TowerState = {
  rev: number;
  rules: TowerRules;
  phase: TowerPhase;
  pausedFrom: TowerPhase | null;
  turn: Seat;
  levels: Block[][];       // dari bawah ke atas
  color: Color | null;     // warna giliran ini, null = bebas
  grabbed: number | null;  // balok yang sedang dipegang, masih di menara
  touched: number[];       // balok yang sudah dipegang giliran ini
  known: number[];         // balok yang seretnya sudah terlihat
  held: Block | null;      // sudah ditarik, belum ditaruh
  out: boolean[];
  timeouts: number[];
  ending: 'fell' | 'spent' | 'left' | null; // roboh, menara habis, atau tinggal satu pemain
  loser: Seat | null;      // null kalau semua selamat
  punishments: Punishment[] | null;
  rngState: number[];
};
```

`TowerView` sama dengan state, ditambah kursi sendiri (`null` untuk penonton), kecuali yang tidak pernah dikirim: `grip` balok di luar `known` (diganti `null`, dan `known` sendiri tidak ikut) dan `rngState`, karena keduanya membocorkan balok seret dan warna berikutnya. Harus ada tes untuk ini, seperti invarian `PlayerView`.

#### Protokol

| Arah | Pesan | Isi |
| --- | --- | --- |
| HTTP | `POST /api/rooms` | Bentuk lama tetap berarti Siji kartu. Siji Numpuk menambah `game: 'tower'` dan `rules` miliknya |
| Klien ke server | `grab` | `blockId`, `rev` |
| Klien ke server | `pull` | `path`: paling banyak 100 titik `[ms, keluar, samping]`, waktu harus naik, angka dalam batas; `rev` |
| Klien ke server | `place` | `slot`, `rev` |
| Server ke klien | `tower` | `view: TowerView` dan kabar meja yang sama dengan `state` (`names`, `away`, `deadline`, `host`, dan lainnya) |

- Pesan `join`, `watch`, `start`, `next`, `leave`, `end`, `close`, `rules`, `chat`, `punish`, dan `swapCard` dipakai bersama. Pesan milik game lain ditolak `illegal_action`.
- Kejadian `pulled` membawa jejak jari dan tingkat yang roboh, supaya pemain lain melihat ulang tarikannya. Tarikan belum disiarkan langsung selagi jari bergerak.
- **Batas kecurangan:** klien yang diubah bisa mengirim jejak yang sempurna, seperti bot. Server hanya menjamin hasilnya dihitung dengan aturan yang sama dan jejaknya masuk akal.

#### Letak kode

- `packages/tower` (`@siji/tower`): aturan, keseimbangan, dan `towerViewFor()`. Murni seperti engine dan dijaga aturan ESLint yang sama. Hanya boleh mengimpor `@siji/engine`, untuk `Seat`, `Color`, `Punishment`, dan pengacak (`randomInt` dan `shuffle` perlu diekspor).
- **Room tahu gamenya dari `RoomRecord.kind`** (`'cards'` atau `'tower'`). Kalau tidak ada, berarti `'cards'`, jadi room yang tersimpan tetap terbaca. Game dipilih saat room dibuat dan tidak bisa diganti.
- `apps/room/src/games.ts`: tabel kecil berisi `apply`, pembuat state, pembuat view, dan fase yang memakai batas waktu untuk tiap game. `room.ts` memanggil tabel ini, bukan engine kartu langsung.
- `apps/room/src/index.ts` dan `apps/lan/src/host.ts` hanya meneruskan game saat membuat room dan mengirim view yang sesuai. `RoomSummary` mendapat `game`, supaya layar Siji Host menampilkan nama gamenya. Kode Java tidak berubah, tetapi APK baru harus dirilis.
- `GameClient` mendapat `tower` di samping `view`, jadi komponen Siji kartu tidak berubah.
- Satu HP memakai adapter `Transport` sendiri yang kecil. Layar oper HP tidak perlu, karena tidak ada yang rahasia antar pemain; cukup tulisan giliran siapa.

#### Layar

Digambar dulu di `docs/layar-sumber` dan `docs/layar`, dengan gaya warung tenda:

1. **Pilih game** di atas layar Buat room dan Main di satu HP. Aturan di bawahnya mengikuti game.
2. **Menara, giliran sendiri:** warna giliran, menara, dan balok yang dipilih. Di layar 390 px, ujung balok sekitar 50 × 46 px. Menara penuh lebih tinggi dari layar, jadi geseran di luar balok yang dipilih menggulir menara.
3. **Menarik:** ketuk balok untuk memegang, lalu tarik ke arah ujungnya. Ada petunjuk seret dan goyangan, tidak hanya lewat warna.
4. **Menaruh:** tiga tempat di puncak, yang terisi dimatikan.
5. **Roboh dan hasil:** siapa yang merobohkan, lalu hukuman kalau menyala.

Lobi, penonton, terputus, chat, dan Cara main memakai layar yang ada dengan isi tambahan.

**Balok bergerak 2,6 kali lebih jauh daripada jari.** Balok terluar hanya 70 px dari tepi layar 390 px, sedangkan mengeluarkannya butuh 150 px. Tanpa pembesaran, balok itu tidak bisa ditarik keluar.

**Tanpa menarik dengan jari:** WCAG 2.2 AA (2.5.7) meminta pengganti untuk gerakan seret. Tombol "Tahan untuk menarik" menambah kecepatan balok selama ditahan dan menguranginya saat dilepas. Dengan keyboard, panah memilih balok, Enter memegang, dan Spasi ditahan untuk menarik.

#### Urutan kerja

Daftar centangnya ada di `tugas.md`, tahap 12.

1. **Coba rasa.** Rumus di atas dalam `packages/tower` dan satu halaman percobaan yang tidak ikut rilis. Selesai kalau pemilik proyek sudah mencoba di HP dan angkanya disetel. Kalau rasanya tidak seru, rancangan diubah di sini, sebelum room dan layar disentuh.
2. **Aturan.** Tes skenario dulu, lalu `apply` dan view. Selesai kalau semua aturan punya tes, view tidak membocorkan rahasia, dan 500 match acak selalu selesai dengan 48 balok utuh. Jumlahnya bukan 10.000 seperti Siji kartu, karena menghitung keseimbangan lebih berat daripada aturan kartu.
3. **Room.** `RoomRecord.kind`, `games.ts`, protokol, Worker, LAN, dan bundel sandbox. Selesai kalau semua tes Siji kartu lulus tanpa diubah dan tes room Siji Numpuk lulus di workerd, LAN, dan sandbox tanpa `crypto` dan timer.
4. **Layar.** Gambar layar ditinjau, lalu dibuat, termasuk satu HP dan keyboard. Selesai kalau kontras, area sentuh 44 px, dan gerak yang dikurangi terpenuhi.
5. **Rasa main.** Animasi roboh, bunyi, getar, dan Cara main.
6. **E2E dan rilis.** Satu match satu HP dan satu match online dua browser, lalu deploy dan Siji Host baru.

### Siji WANI!: kartu tantangan

Ide dasar: permainan Siji biasa, ditambah kartu tantangan. Saat kartu tertentu dimainkan, pemain berikutnya memilih: mengerjakan tantangan, atau menolak dan menerima hukuman kartu.

- **Bisa dibangun di atas engine sekarang,** sebagai mode atau set aturan baru, sama seperti katalog aturan di fitur 1.
- **Masalah utama: server tidak bisa menilai tantangan sungguhan** (bernyanyi, menirukan sesuatu). Pilihannya:
  - Pemain lain memilih "berhasil/gagal" lewat tombol, dan suara terbanyak menang. Butuh 3–4 pemain supaya adil.
  - Hanya tantangan yang bisa dinilai engine. Contoh: "mainkan dua kartu sekaligus", atau "tebak warna kartu teratas dek". Adil dan otomatis, tapi kurang lucu.
- **Teks tantangan** ditulis sendiri dalam bahasa Indonesia, di `strings.ts`, aman untuk semua umur, dan tidak meminta pemain melakukan hal berbahaya.
- **Tambahan kartu:** kartu baru (wajah, warna, poin) harus digambar dengan gaya `referensi/`. Menambah kartu ke dek juga mengubah `buildDeck` dan tes jumlah kartu.

### Pertanyaan sebelum merancang

**Siji WANI!:** tantangan dinilai oleh suara pemain lain, atau hanya tantangan yang bisa dinilai engine?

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
