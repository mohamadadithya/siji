# Siji: desain teknis

Siji adalah game kartu cepat untuk dua sampai sepuluh orang, dibangun sebagai web app dengan **room online berkode**: pemain pertama membuat room, pemain kedua scan QR atau mengetik kode, lalu keduanya main lewat WebSocket. Cara ini jalan di satu Wi-Fi maupun beda jaringan. Mode satu perangkat dan mode LAN tanpa internet memakai engine yang sama, jadi keduanya bisa ditambah tanpa menulis ulang game.

## Metode koneksi

Room online jadi mode utama karena satu alur yang sama melayani pemain sebelahan dan pemain beda kota. Kedua HP cukup punya internet; tidak perlu tahu alamat IP atau mengatur router.

| Mode | Cara masuk | Internet | Cocok untuk | Prioritas |
| --- | --- | --- | --- | --- |
| Room online | Scan QR, tautan, atau kode 5 karakter | Perlu | Satu Wi-Fi atau beda jaringan | Rilis pertama |
| Satu perangkat | Langsung main, HP dioper | Tidak perlu | Satu HP berdua, sekaligus alat uji engine | Rilis pertama |
| LAN offline | Laptop jadi server, HP membuka alamat IP laptop | Tidak perlu | Rumah atau hotspot tanpa kuota | Setelah rilis pertama |
| WebRTC antar-browser | Kode atau QR | Perlu untuk mempertemukan pemain | Menghemat trafik server | Tidak dipakai |

**Kenapa bukan WebRTC.** Koneksinya tetap butuh server untuk mempertemukan dua browser, jadi server tidak hilang. Salah satu browser juga harus memegang seluruh dek, sehingga pemain itu bisa mengintip kartu lawan. Trafik game kartu terlalu kecil untuk membayar kerumitan itu.

**Batasan mode LAN offline**

- Halaman harus dibuka dari laptop itu sendiri, misalnya `http://192.168.1.10:3000`, bukan dari situs publik. Chrome [meminta izin jaringan lokal](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access) saat situs publik menyambung ke IP lokal, dan pembatasan untuk WebSocket [dijadwalkan mulai Chrome 147](https://groups.google.com/a/chromium.org/g/Blink-dev/c/O6GMKt44Ups).
- Wi-Fi kafe atau kantor sering memblokir hubungan antarperangkat. Hotspot HP biasanya jadi jalan keluar.
- Alamat `http://` membuat fitur seperti pasang PWA dan tombol salin otomatis tidak tersedia di HP.

## Arsitektur

UI tidak pernah tahu sedang main di mode apa. Ia hanya bicara ke `Transport`, dan yang berganti cuma tempat engine dijalankan.

```mermaid
flowchart TD
  subgraph Browser["Browser tiap pemain"]
    UI["UI Svelte"] <--> GC["GameClient: simpan view, kirim niat"] <--> T["Transport: satu interface, tiga adapter"]
  end
  T -->|WebSocket wss| R["Room online: Durable Object, state di SQLite"]
  T -->|panggilan fungsi| D["Satu perangkat: di tab browser, state di memori"]
  T -->|WebSocket LAN| L["LAN offline: Node.js di laptop, state di memori"]
  R --> E["Engine: TypeScript murni"]
  D --> E
  L --> E
```

Di room online, engine jalan di server, jadi server yang memegang dek dan memutuskan langkah sah. Browser hanya menerima kartunya sendiri.

## Teknologi yang direkomendasikan

Semua bagian memakai TypeScript, supaya aturan game yang sama jalan di browser, di Cloudflare, dan di Node.js.

| Bagian | Pilihan | Alasan | Alternatif |
| --- | --- | --- | --- |
| UI | Svelte 5 + Vite | Animasi kartu pindah tempat sudah tersedia lewat `crossfade` dan `flip` | React + Motion |
| Gambar kartu | DOM, CSS, dan SVG | Kartunya sedikit, teks tetap tajam, tombol bisa diakses keyboard | PixiJS, kalau nanti efeknya berat |
| Engine | TypeScript murni tanpa dependensi | Bisa diuji tanpa browser dan dipakai di semua mode | XState |
| Server room | Cloudflare Durable Objects + PartyServer | Satu object memegang satu room, jadi langkah dua pemain tidak balapan | Colyseus di VPS |
| Koneksi klien | PartySocket | Sambung ulang dan antrean pesan sudah ada | WebSocket bawaan |
| Validasi pesan | Valibot | Pesan dari klien wajib dicek, ukurannya kecil | Zod |
| Server LAN | Node.js + `ws` | Cukup satu perintah di laptop | Bun |
| Tes | Vitest, fast-check, Playwright | Aturan, permainan acak, dan dua browser sekaligus |  |

**Biaya.** Paket gratis memberi [100.000 request dan 100.000 baris tulis per hari](https://developers.cloudflare.com/durable-objects/platform/pricing), dan 20 pesan masuk dihitung sebagai satu request. Kalau satu game 100 langkah dan tiap langkah menulis satu baris, batasnya sekitar 1.000 game per hari. Batas waktu giliran menambah satu baris per langkah untuk alarm, jadi sekitar 500 game. Yang habis lebih dulu adalah baris tulis, bukan request.

**Risiko.** README [PartyServer](https://github.com/cloudflare/partykit) masih menyebut proyeknya *work in progress*. Simpan kodenya di balik satu file adapter, supaya bisa diganti ke Durable Objects langsung.

```
siji/
  packages/engine/      aturan, kocok, viewFor()
  packages/protocol/    skema pesan (Valibot)
  packages/bot/         langkah bot, dari PlayerView saja
  apps/web/             Svelte 5, tiga adapter Transport
  apps/room/            Cloudflare Worker + Durable Object
  apps/lan/             server Node.js untuk mode offline
```

## Aturan untuk dua pemain

Dengan dua pemain, semua kartu aksi berakhir sama: giliran kembali ke orang yang memainkannya. Dasarnya [lembar aturan Mattel](https://service.mattel.com/instruction_sheets/53641.pdf); baris bertanda “pilihan kita” adalah penyederhanaan untuk versi digital.

| Situasi | Yang dilakukan engine |
| --- | --- |
| Mulai | 108 kartu dikocok (112 dengan kartu WANI!), masing-masing dapat 7 |
| Kartu pembuka | Diulang sampai keluar kartu angka (pilihan kita) |
| Langkah sah | Warna sama, angka atau simbol sama, atau kartu liar |
| Lewati dan Balik arah | Lawan kehilangan giliran, pemain jalan lagi |
| +2 | Lawan ambil 2, pemain jalan lagi |
| Liar | Pemain memilih warna, giliran pindah |
| Liar +4 | Lawan ambil 4, pemain memilih warna lalu jalan lagi |
| Syarat liar +4 | Ditolak kalau pemain masih punya warna aktif, kecuali opsi Tantang menyala (pilihan kita) |
| Tidak bisa atau tidak mau main | Ambil 1; kalau kartu itu cocok, boleh langsung dimainkan |
| Sisa satu kartu | Tekan “Siji!” setelah memainkan kartu kedua terakhir. Tombolnya mati selama kartu lebih dari satu. Lawan bisa menangkap mulai 1 detik setelahnya sampai langkah berikutnya; yang tertangkap ambil 2 (atau 4, lihat aturan lanjutan) |
| Dek habis | Tumpukan buangan dikocok ulang, kartu teratas tetap |
| Kartu terakhir +2 atau +4 | Lawan tetap mengambil kartu sebelum skor dihitung, dan tidak boleh menumpuk |
| Skor | Dihitung untuk match sampai target poin, dari kartu sisa lawan |
| Poin kartu | Angka sesuai nilainya, Lewati dan Balik arah 20, +2 40, liar 50, liar +4 60. Berlaku untuk skor, peringkat, dan saat durasi habis |

### Aturan rumah

Empat opsi ini dipilih saat membuat room, semuanya mati secara bawaan, dan tidak bisa diubah setelah match mulai.

| Opsi | Saat menyala | Batasannya |
| --- | --- | --- |
| Tumpuk +2 dan +4 | Yang kena boleh membalas dengan kartu sejenis; jumlahnya digabung ke lawan | +2 hanya di atas +2, +4 hanya di atas +4 |
| Tantang liar +4 | +4 boleh dimainkan kapan saja, dan yang kena boleh menantang | Hanya +4 pertama; +4 yang dipakai menumpuk tidak bisa ditantang |
| Ambil sampai dapat | Tanpa kartu yang cocok, pemain mengambil satu kartu setiap kali mengetuk dek, terus sampai dapat | Kalau masih punya kartu yang cocok, tetap ambil 1 |
| Batas waktu giliran | 20 atau 30 detik per keputusan | Tiga kali berturut-turut habis waktu dianggap keluar |

### Aturan lanjutan

Ditambahkan setelah rilis pertama. Pilihan ini ada di bagian "Aturan lanjutan" yang tertutup secara bawaan di layar Buat room dan Main di satu HP. Nilai bawaannya sama dengan aturan rilis pertama, dan tidak bisa diubah setelah match mulai.

| Opsi | Pilihan (bawaan dicetak tebal) | Aturannya |
| --- | --- | --- |
| Kartu awal | 5, **7**, 10 | Jumlah kartu tiap pemain saat ronde dibagi |
| Target poin | 200, **500**, 1000 | Hanya untuk panjang match "Sampai target poin" |
| Hukuman lupa Siji | **2**, 4 | Jumlah kartu yang diambil saat tertangkap |
| +4 di atas +2 | ya, **tidak** | Hanya berlaku kalau Tumpuk menyala. +2 boleh dibalas +4, lalu tumpukan menjadi +4 dan hanya bisa dibalas +4. Syarat liar +4 tetap berlaku |
| Tukar tangan 7-0 | ya, **tidak** | Main 7: tukar tangan dengan lawan. Main 0: semua tangan bergeser searah giliran; dengan dua pemain sama dengan bertukar. Tanda "Siji!" ikut pindah bersama tangannya, dan pertukaran tidak bisa ditangkap. Kalau 7 atau 0 adalah kartu terakhir, ronde selesai tanpa pertukaran |

**Hasil tantangan.** Curang berarti pemain masih memegang warna aktif saat memainkan +4. Kalau curang, ia sendiri yang mengambil 4 dan giliran pindah ke penantang. Kalau jujur, penantang mengambil 6 dan gilirannya dilewati. Server yang memeriksa, jadi isi tangan tidak perlu ditunjukkan.

**Saat waktu habis.** Giliran biasa: ambil 1 lalu lewat. Kartu ambilan: disimpan. Kena +2 atau +4: ambil semuanya.

### Panjang match

| Pilihan | Selesai saat | Skor |
| --- | --- | --- |
| Satu ronde (bawaan) | Satu pemain kehabisan kartu | Tidak dihitung |
| Menang 2 dari 3 | Satu pemain menang dua ronde | Jumlah ronde |
| Sampai target poin | Total poin mencapai target (bawaan 500) | Poin dari kartu sisa lawan |

Pemain pertama dipilih acak. Pada ronde berikutnya, yang kalah jalan lebih dulu.

### Durasi permainan

Hanya untuk match satu ronde: **bebas**, 5, 10, atau 15 menit. Waktu berjalan sejak kartu dibagikan.

- **Saat waktu habis,** giliran yang sedang jalan diselesaikan dulu, termasuk +2, +4, atau tantangan yang belum dijawab. Kalau ada yang kartunya habis di giliran itu, ia menang seperti biasa.
- **Pemenangnya** pemain dengan poin sisa kartu paling kecil. Kalau sama, yang kartunya paling sedikit.
- **Kalau masih seri,** permainan lanjut dan dihitung ulang setiap satu giliran selesai, sampai ada satu yang unggul.
- **Main tim:** poin satu tim dijumlahkan. Kalau ada yang keluar, yang dibandingkan adalah rata-rata per pemain yang masih main, supaya keluar dari match tidak menguntungkan timnya.
- **Jam berhenti** selama match dijeda karena ada yang terputus. Di mode satu HP, jam juga berhenti selama layar oper HP tampil.

### Kasus tepi

- **Dek dan buangan habis bersamaan:** ambil sebanyak yang ada, lalu giliran pindah.
- **Kartu terakhir adalah +4 dan opsi Tantang menyala:** lawan masih boleh menantang. Kalau terbukti curang, ronde berlanjut.
- **“Siji!” ditekan saat kartu masih lebih dari satu:** diabaikan tanpa hukuman.
- **Mode satu HP:** waktu baru berjalan setelah “Buka kartuku” ditekan. Pemain yang kartunya tinggal satu punya 3 detik untuk menekan “Siji!” sebelum layar oper muncul, dan lawan bisa menangkap sebelum langkah pertamanya.

## Tiga sampai sepuluh pemain

Semua aturan di atas tetap berlaku. Yang berbeda saat ada tiga pemain atau lebih:

- **Arah giliran.** Giliran berjalan searah urutan kursi. Balik arah membalik arah itu. Kalau tinggal dua pemain yang masih main, Balik arah kembali bekerja seperti Lewati.
- **Lewati, +2, dan +4** mengenai pemain berikutnya. Setelah ia mengambil kartu, giliran pindah ke pemain sesudahnya. Tantangan +4 dibalas oleh pemain yang memainkan +4 itu.
- **Tangkap lupa Siji!** boleh dilakukan oleh pemain mana pun selain yang lupa.
- **Tukar tangan 7-0.** Main 7: pemain memilih dengan siapa bertukar, kecuali tinggal satu pemain lain. Main 0: setiap tangan pindah ke pemain berikutnya searah giliran.
- **Skor ronde** adalah jumlah poin sisa kartu semua pemain lain.
- **Ronde berikutnya** dimulai oleh pemain sesudah pemenang ronde, searah giliran. Ronde pertama dimulai pemain acak.
- **Keluar atau tiga kali habis waktu.** Pemain itu dikeluarkan dari match, dan kartunya dikocok kembali ke dek. Match berlanjut selama masih ada minimal dua pemain. Kalau tinggal satu, dialah pemenang match.
- **Room 3–10 kursi** dimulai saat pembuat room menekan Mulai, begitu minimal dua orang masuk. Kursi yang kosong tidak dipakai, kecuali host mengisinya dengan bot (lihat "Bot di room"). Pemain baru hanya bisa masuk di lobi atau setelah match selesai.
- **`PlayerView`** berisi jumlah kartu tiap kursi (`handCounts`), kursi yang sudah keluar (`out`), dan arah giliran (`direction`). `revealed` berisi sisa kartu per kursi, hanya di `roundOver` dan `matchOver`.

## Main tim

Pilihan "Main tim" membagi pemain menjadi dua tim sama besar, untuk 4, 6, 8, atau 10 pemain.

- **Pembagian** otomatis berselang-seling menurut urutan duduk, tanpa menghitung kursi kosong, jadi giliran selalu bergantian antar tim. Di room, pembagian mengikuti pemain yang ada saat Mulai ditekan. Dengan jumlah pemain ganjil atau kurang dari empat, match ditolak `illegal_action`.
- **Ronde dimenangkan tim** begitu satu anggotanya kehabisan kartu.
- **Poin** hanya dihitung dari sisa kartu tim lawan. Semua anggota tim punya skor yang sama di `scores`.
- **Tangkap lupa Siji!** hanya boleh dilakukan tim lawan.
- **Kartu teman setim tetap rahasia.** `PlayerView` hanya menambah `teams`, yaitu tim tiap kursi.
- **Pemain keluar:** timnya main terus dengan anggota yang tersisa. Kalau satu tim habis, tim lain memenangkan match.
- Tukar tangan 7-0 berlaku untuk siapa saja, termasuk teman setim.

## Peringkat

Setelah match selesai, layar Hasil menampilkan juara 1, 2, 3, dan seterusnya. Urutannya (`rankingOf` di engine):

1. Pemenang match selalu juara 1.
2. Skor match yang lebih tinggi. Di match satu ronde semua skor 0, jadi langsung ke langkah berikutnya.
3. Poin sisa kartu di ronde terakhir yang lebih sedikit.
4. Kalau tetap sama, peringkatnya sama, dan peringkat sesudahnya dilewati: 1, 2, 2, 4.

Pemain yang dikeluarkan dari match selalu paling bawah. Main tim tidak memakai peringkat, hanya tim yang menang dan kalah. Di antara ronde, layar Hasil tetap menampilkan skor.

## Jujur atau Berani

Pilihan "Jujur atau Berani" memberi hukuman kepada yang kalah setelah match selesai.

- **Yang kena:** juara terakhir. Kalau seri di posisi terakhir, semuanya kena, masing-masing satu kartu. Saat main tim, seluruh tim yang kalah mendapat satu kartu bersama. Pemain yang sudah dikeluarkan sebelum match selesai tidak dihitung.
- **Caranya:** yang kena memilih jujur atau berani, lalu server mengambil satu kartu acak dari 30 kartu jenis itu. Semua pemain dan penonton membacanya. Kartu boleh diganti sekali, jenisnya tetap.
- **Tidak ada penilaian,** dan "Main lagi" tidak menunggu hukuman selesai. Match baru menghapusnya.
- **State:** `punishments` di `GameState` dan `PlayerView`, berisi kursi yang kena, jenis, nomor kartu, dan apakah sudah diganti. Teks kartunya ada di `strings.ts`, engine hanya tahu nomornya.
- **Pesan:** `punish` (`index`, `kind`) dan `swapCard` (`index`). Server menolak pemain lain dengan `illegal_action`. Di satu HP, siapa pun yang memegang HP bisa memilih.

## Kartu WANI!

Pilihan "Kartu WANI!" menambah empat kartu liar yang menantang pemain berikutnya. Rancangan dan alasannya ada di [`rencana-fitur.md`](rencana-fitur.md), bagian "Siji WANI!".

- **Pilihan:** mati, sekumpul (semua dari 40 tantangan), atau jarak jauh (20 tantangan yang bisa dikerjakan lewat chat). Tidak bisa bersama Main tim. Di satu HP tidak ada jarak jauh.
- **Alurnya:** pelempar memilih warna, semua membaca tantangan, lalu yang ditantang memilih wani atau nyerah. Nyerah ambil 2. Kalau wani, pemain lain selain pelempar menjadi juri. Gagal ambil 4, berhasil membuang satu kartu pilihan ke bawah tumpukan. Sesudahnya giliran pindah.
- **Minimal tiga orang.** Kalau yang main kartu cuma dua, orang ketiga menjadi juri khusus (`judge`): tidak memegang kartu, hanya menilai, dan suaranya langsung memutuskan. Tantangannya dari kumpulan sendiri: 20 tantangan satu lawan satu, 10 di antaranya bisa lewat chat. Ini juga berlaku kalau pemain tinggal dua di tengah match. Tiga kartu terakhir tiap jenis "Jujur atau Berani" butuh rombongan, jadi tidak diundi untuk berdua.
- **Tanpa juri,** kartu WANI! menjadi kartu liar biasa: pelempar memilih warna, lalu giliran pindah tanpa tantangan. Kalau semua juri keluar saat tantangan berjalan, tantangannya batal dan yang ditantang mendapat giliran biasa.
- **Juri khusus di room:** room dua kursi dengan WANI! mendapat kursi ketiga di belakang kursi game (`fitJudgeSeat`), dan match mulai sendiri setelah ketiganya terisi. Kursi itu hilang lagi kalau WANI! dimatikan dan kursinya kosong. Juri melihat meja seperti penonton, bisa chat, dan tidak menjeda match kalau terputus: selama ia pergi, WANI! menjadi kartu liar biasa. Kalau kursi juri kosong di tengah match, orang baru boleh masuk sebagai juri. Room tiga kursi atau lebih butuh tiga pemain, dan semuanya ikut main.
- **Di satu HP,** juri khusus adalah orang di sebelah mereka. HP-nya dioper ke dia saat menilai.
- **Enam orang atau lebih:** 40 tantangan biasa ditambah 20 tantangan rombongan (jarak jauh: 20 ditambah 10).
- **Penilaian:** hasil keluar begitu suara yang tersisa tidak bisa mengubahnya lagi. Seri berarti berhasil. Isi suara tidak dikirim ke siapa pun sebelum diputuskan.
- **Batasnya:** kartu terakhir di tangan tidak bisa dibuang sebagai hadiah, dan WANI! sebagai kartu terakhir langsung memenangkan ronde.

## Siji Ngitung

Game kedua di engine yang sama, dipilih lewat aturan `game`. Aturan lengkap, algoritma, dan alasannya ada di [`rencana-fitur.md`](rencana-fitur.md), bagian "Game baru: Siji Ngitung".

- **Intinya:** kartu tangan dicocokkan dengan kartu terbuka di etalase, satu kartu berangka sama atau dua kartu yang jumlahnya sama. Tidak ada warna aktif, kartu aksi, atau WANI!.
- **State:** `shelf` (kartu etalase dan kartu yang sudah dicocokkan di giliran ini), `owed` (kartu yang masih harus ditaruh), dan `drew` (sudah mengambil). Ketiganya terbuka untuk semua orang. Di Siji biasa isinya kosong.
- **Fase:** `turn`, lalu `place` kalau ada kartu yang harus ditaruh. Tiap langkah mendapat batas waktu giliran sendiri. Kalau waktunya habis, bonus atau kewajiban menaruh hangus dan giliran pindah.
- **Ganti game** hanya di antara match, lewat pesan `rules` dari host.

## Siji Nolak

Game ketiga di engine yang sama. Sudah bisa dimainkan online dan di satu HP dengan meja polos: gambar piring dan teh, bunyi, dan animasinya belum ada. Aturan lengkap dan alasannya ada di [`rencana-fitur.md`](rencana-fitur.md), bagian "Game baru: Siji Nolak".

- **Intinya:** ambil satu dari dua piring beserta tehnya, bayar 1 teh untuk menolak, atau "Siji!" sekali seronde supaya pemain berikutnya wajib mengambil. Yang paling tidak kenyang menang.
- **State terbuka:** `plates`, `taken` (kartu yang diambil), `tea`, `shouted`, dan `forced`. **Rahasia:** `aside`, kartu yang disisihkan. Di game lain semuanya kosong.
- **Aksi:** `take` dan `refuse` (`cardId` kartu di piring), serta `force`. Fasenya hanya `turn`.
- **Satu HP:** tidak ada layar oper HP, karena tidak ada kartu yang dirahasiakan. Tampilannya langsung berganti ke pemain berikutnya, dan semua pemain selalu tampil di urutan yang sama.
- **Meja:** tiap piring menulis akibatnya bagi pemain ("Kenyang +4") di atas tombol "Ambil" dan "Tolak". Tombol "Semua jajanan" membuka kartu semua pemain. Ketukan dalam 0,4 detik setelah meja berubah diabaikan, supaya ketukan ganda tidak menjadi langkah pemain berikutnya.
- **Keyboard:** 1 dan 2 untuk mengambil piring kiri dan kanan, Q dan W untuk menolak, S untuk "Siji!".

## Siji-do

Game papan semacam ludo untuk dua sampai empat orang. Bisa dimainkan online, di satu HP, dan melawan bot. Aturan lengkap dan alasannya ada di [`rencana-fitur.md`](rencana-fitur.md), bagian "Game baru: Siji-do".

- **Intinya:** lempar satu dadu dan majukan satu pion, satu putaran keliling papan, lalu lewat lorong warnanya sendiri ke tengah papan. Semua pion mulai di gerobak dan hanya keluar dengan angka 6. Jalan dengan angka 6, menggusur, dan memulangkan pion masing-masing memberi satu lemparan lagi, tetapi angka 6 ketiga berturut-turut menghanguskan giliran (`third` di event `rolled`). Lemparan yang tidak bisa menjalankan pion langsung mengakhiri giliran (`stuck` di event `rolled`). Berhenti di petak pion lawan menggusurnya ke gerobak, berapa kali pun. Dua pion sewarna di satu petak adalah benteng (`isFort`): lawan boleh lewat dan berhenti di situ, tetapi tidak bisa menggusurnya. Masuk ke tengah papan harus dengan angka yang pas; pion yang angkanya kelebihan tidak bisa jalan. Yang keempat pionnya pulang duluan menang.
- **Ukuran papan:** aturan `board`, di layar bernama "Jarak pulang". Bentuknya selalu silang empat lengan selebar tiga petak: `near` ("Dekat", 9 × 9, 28 petak keliling), `middle` ("Sedang", 11 × 11, 36 petak), dan `far` ("Jauh", 15 × 15, 52 petak, seukuran ludo biasa). Bawaannya `far`.
- **State:** `race`, berisi `arm` (panjang lengan papan), `seats` (urutan jalan, yang juga menentukan sudut tiap pemain), `pawns` (`steps`), `die` (`null` sebelum dilempar), `sixes` (angka 6 berturut-turut di giliran ini), dan `shouts` (sisa "Siji!"). Semuanya terbuka. Di game lain `race` bernilai `null`.
- **Aksi:** `roll`, `makeOne` ("Siji!"), dan `move` (`pawn`). Fasenya hanya `turn`.
- **Langkah yang sah** dihitung `raceMoves(race, seat)`, termasuk pion siapa yang akan tergusur. Engine, bot, dan layar memakai fungsi yang sama.
- **Paling banyak empat pemain** (`seatLimit(rules)`). Room baru dengan lebih dari empat kursi ditolak. Di room yang lebih besar, orang kelima mendapat `room_full` dan menonton, dan host tidak bisa memilih game ini selama pemainnya lebih dari empat.
- **Satu HP:** tidak ada layar oper HP, seperti Siji Nolak.
- **Papan** (`RaceBoard.svelte`): kandang berwarna di tiap sudut, petak start bertanda panah, petak bintang, lorong warna, dan titik kumpul di tengah. Kandang menampilkan empat pion: menunggu, sedang di jalur (lingkaran kosong), atau sudah pulang (centang), dan toa selama "Siji!" masih ada. Benteng di petak biasa digambar sebagai tembok sewarna pemiliknya di depan kaki pion. Letak petak dihitung di `apps/web/src/lib/race.ts`. Pionnya (`Pawn.svelte`) pedagang pasar, dengan penutup kepala berbeda untuk tiap warna.
- **Dadunya adalah tombolnya** (`RollingDie.svelte`): di giliranmu ia berbingkai kuning dan bergoyang. Sekali ketuk ia melompat dan berputar 0,7 detik, lalu berhenti di angkanya. Angka aslinya sudah tampil selagi dadu masih di udara, jadi tidak berganti setelah mendarat. Lemparan pemain lain juga terlihat berputar. Angkanya tetap dari server. Di laptop papan memakai seluruh tinggi layar, dan panelnya di samping.
- **Memilih langkah** (`RacingTable.svelte`): setelah dadunya berhenti, pion yang bisa jalan bergoyang dan bergaris putus-putus di kakinya, lalu diketuk langsung di papan. Petak bisa lebih kecil dari 44 px, jadi ketukan dalam jarak 40 px menuju pion atau petak tujuan terdekat. Kalau tidak ada yang perlu dipilih, pionnya jalan sendiri. Tiap pion adalah tombol yang menyebut akibatnya untuk pembaca layar, misalnya "Gusur Rani!".
- **Pion berjalan petak demi petak** (`apps/web/src/lib/walk.ts`), 170 ms per petak, lalu pion yang tergusur kembali ke kandang. Sesudah itu baru pion berikutnya bisa dipilih. Bot menunggu sampai pionnya sampai, dan layar Hasil menunggu pion terakhir pulang. Dengan `prefers-reduced-motion` pion langsung pindah.
- **Bunyi:** dadu bergemeretak lalu mendarat, tiap petak yang diinjak pion mengetuk, pion yang tergusur berbunyi meluncur turun (dengan getar 30 ms), dan pion yang pulang berbunyi tiga nada naik. Bunyi langkah dimainkan papan mengikuti gerakan pionnya (`cueOf` di `walk.ts`). Denting giliran, nada lemparan tanpa langkah, dan jingle hasil menunggu sampai dadu dan pionnya berhenti.
- **Contoh match di Cara main** (`DemoRace.svelte`, `raceDemo` di `demos.ts`) memakai papan dan dadu asli di ukuran Dekat. Langkah pemainnya dihitung engine, jadi contohnya tidak bisa melanggar aturan.
- **Ketukan ganda aman:** satu giliran hanya satu lemparan dan satu langkah, jadi ketukan kedua tidak menjadi langkah pemain berikutnya.

## Siji Juragan

Game papan jual-beli kota untuk dua sampai empat orang. Bisa dimainkan online, di LAN, di satu HP, dan lawan bot. Aturan lengkap dan alasannya ada di [`rencana-fitur.md`](rencana-fitur.md), bagian "Game baru: Siji Juragan".

- **Intinya:** lempar dua dadu mengelilingi 32 petak, beli kota, bangun bertahap sampai landmark, dan terima sewa. Lewat Mulai berarti gajian, dan Bank memberi pinjaman dan menerima gadai. Tiap pemain mulai dengan dua sertifikat acak. Putarannya tidak dibatasi: yang terakhir belum bangkrut menang.
- **State:** `market`, semuanya terbuka. Di game lain nilainya `null`. Properti disebut dengan nomor: 0 sampai 15 kota urut petak, 16 sampai 19 transportasi, 20 dan 21 layanan umum. Tiap properti punya `owner`, `level`, dan `pawned`. Utang tiap kursi ada di `loans`. Nama, landmark, dan keterangannya milik aplikasi.
- **Fase:** `turn` (lempar), `buy`, `rent`, `debt`, `closing`, dan `offer`. Fase yang tidak ada pilihannya dilewati. Di `offer`, `turn` berpindah ke pemilik properti yang diminta, lalu giliran lanjut ke pemain setelah penawar.
- **Aksi:** `roll`, `buy`, `pass`, `payRent` (`siji`), `build`, `pawn`, dan `redeem` (`property`), `borrow`, `repay`, `offerSwap` (`give`, `take`), `answerSwap` (`accept`), dan `endTurn`. Tidak ada aksi yang berisi jumlah koin.
- **Bank:** `borrow` memberi 10 koin sampai utangnya 20, dan `repay` melunasi semuanya, tetapi tidak di giliran yang sama dengan meminjam. `pawn` memberi setengah nilai properti, dan `redeem` mengembalikannya dengan tambahan 10%. Setiap melewati Mulai, gaji 15 koin cair, lalu cicilan 5 koin dan bunga 10% terpotong. Bank melayani pemain giliran di fase `turn`, `buy`, dan `closing`. Di fase `debt` hanya bisa meminjam dan menggadaikan.
- **Bangkrut:** kalau utangnya tidak tertutup dan Bank tidak bisa memberi lagi, pemain itu keluar dari match (event `bankrupt`, `out`). Kalau yang terutang sewa, semua propertinya pindah ke penagihnya (`to`), lengkap dengan bangunan dan status gadainya. Kalau pajak, kartu, atau uang jaminan, propertinya kosong lagi. Pinjamannya dihapus. Kursinya tetap miliknya, jadi ia bisa menonton dan ikut match berikutnya.
- **Selesai** begitu tinggal satu pemain. `market.fallen` mencatat urutan yang bangkrut (atau keluar, `left`), dan peringkat dibaca dari situ: yang bertahan lebih lama di atas.
- **Match dari versi lama** (jumlah propertinya berbeda, atau belum punya `fallen`, `isOutdated`) tidak dilanjutkan: room kembali ke lobi, dan match satu HP dibuang.
- **Langkah yang sah** dihitung `marketMoves(market, phase, seat)`. Engine menolak apa pun di luar daftar itu. Bot dan layar memakai fungsi yang sama.
- **Uang** hanya berpindah lewat satu fungsi, `pay`, yang selalu mengirim event `paid` berisi asal, tujuan, jumlah, dan alasannya. Catatan yang sama masuk ke `market.ledger`, jadi pemain yang tersambung lagi dan penonton melihat riwayat lengkap ronde itu.
- **Jam** (`restartsClock` di `packages/protocol`, dipakai room dan satu HP): mulai saat giliran mulai, di setiap lemparan, dan saat ada tawaran. Keputusan lain memakai sisa waktu yang ada. Dengan batas 30 detik, satu giliran paling lama 2 menit 20 detik.
- **Menjawab tawaran** selalu dibatasi 20 detik (`offerTime`), juga kalau batas waktu mikir dimatikan.
- **Paling banyak empat pemain,** sama seperti Siji-do. Di satu HP tidak ada layar oper HP.
- **Layar:** `TradingTable.svelte` mengisi tengah `MarketBoard.svelte` dengan dadu dan kabar, dan menaruh tombol keputusannya di bar bawah. Petak yang bisa dipakai (bangun, gadai, tukar) bertanda garis putus-putus. Mengetuk petak mana pun membuka `Certificate.svelte` sebagai popup, lengkap dengan tombolnya kalau ada. Setelah membeli, sertifikatnya terbuka dengan stempel pemiliknya. Tombol Bank membuka `Bank.svelte`.
- **Bangunan** (`Building.svelte`): rumah dan hotel beratap warna pemilik menggantikan gambar kotanya di petak. Landmark yang jadi adalah gambar kotanya sendiri yang ditebalkan, di atas alas berwarna pemilik. Yang digadaikan bergembok.
- **Urutan setelah melempar** diputar `marketStage` (`lib/market-stage.svelte.ts`) dari event: dadu berguling, pion berjalan, kartu gajian dan kartu kejutan terbaca, lalu keputusan, koin, dan kabar muncul. Lamanya dihitung `marketFrames` di `lib/walk.ts`, yang juga dipakai bot dan bunyi untuk menunggu.
- **Gambar petak** ada di `cards/market.ts`: landmark 16 kota, enam properti lain, dan tujuh jenis tempat yang tidak dijual, sebagai SVG.
- **Sertifikat** (`Certificate.svelte`) terbuka dari nama properti di tengah papan: biaya dan sewa tiap tahap, pemilik, nilai, uang gadai atau biaya menebusnya, dan keterangan landmarknya.
- **Kabar terakhir** disusun `newsOf` di `lib/market.ts` dari event, satu kalimat per langkah. **Riwayat uang** (`Ledger.svelte`) dibuka dari menu dan membaca `market.ledger`.
- **Bot** ada di `packages/bot/src/trading.ts`. Ukuran untuk menilai tawaran sama bagi siapa pun.

## Lawan bot

Satu orang melawan bot di semua game: satu sampai sembilan, atau paling banyak tiga di Siji-do dan Siji Juragan, tanpa internet. Rancangannya ada di [`rencana-fitur.md`](rencana-fitur.md), bagian "Lawan bot".

- **Langkah bot** dipilih `chooseMove(view, level, random)` di `packages/bot`. Bot hanya menerima `PlayerView` kursinya, dan langkahnya lewat `apply` seperti langkah pemain.
- **Tingkat:** `easy` (Gampang), `normal` (Biasa), dan `hard` (Jago). Biasa adalah Jago yang di 40% langkahnya bermain seperti Gampang.
- **Mode satu HP yang menjalankannya:** kursi 0 selalu orangnya, dan `local.ts` menjadwalkan langkah bot, "Siji!", serta menangkap. Layar oper HP tidak pernah muncul. Match tersimpan mencatat tingkatnya di `bots`.
- **Aturan yang tidak ditawarkan:** WANI!, versi 18+, "Jujur atau Berani", dan main tim.

### Bot di room

Di room online dan LAN, host bisa mengisi kursi kosong dengan bot, di lobi atau setelah match.

- **Pesannya `bots`** dengan `level`, atau `null` untuk tanpa bot. Server menolaknya dari selain host, di tengah match, atau kalau aturannya butuh orang (`needsPeople`: tim, WANI!, "Jujur atau Berani"). Sebaliknya, aturan itu ditolak selama bot menyala.
- **Orang selalu didahulukan:** yang masuk di antara match mengambil kursi satu bot. Jumlah pemain tidak pernah melebihi `seatLimit(rules)`. Room dua kursi dengan bot dimulai lewat tombol Mulai; kalau temannya masuk lebih dulu, match langsung mulai seperti biasa.
- **Server yang menjalankannya.** `planBot` di `packages/protocol/src/bots.ts` memilih langkah berikutnya dan jedanya, dan dipakai juga oleh mode satu HP. Room menyimpannya di `bots.next` dan memainkannya lewat alarm yang sama dengan batas waktu giliran. Animasi yang harus ditunggu dihitung di `packages/protocol/src/walk.ts`.
- **Kursi bot tidak punya token,** jadi bot tidak pernah menjadi host, tidak pernah dianggap terputus, dan tidak menjeda game. Kalau ada orang yang terputus, bot ikut menunggu. Kalau tidak ada orang yang tersambung, bot berhenti. Kalau orang terakhir keluar dari room, match-nya selesai: room kembali ke lobi tanpa bot, dan kursinya kosong lagi.
- **Nama bot diisi klien** dari `strings.bots.cast` sesuai nomor kursinya. Server hanya mengirim nomor kursi dan tingkatnya di `bots`.

## Versi 18+

Pilihan "Versi 18+" (`adult`) mengganti isi kartu WANI! dan "Jujur atau Berani" dengan teks yang genit dan nakal, lalu memindahkan tampilannya ke pasar malam. Aturan mainnya tidak berubah. Pilihan ini hanya muncul kalau kartu WANI! menyala.

- **Batas isi:** menggoda, tidak vulgar. Tidak ada tantangan membuka baju, menyentuh tubuh, atau minum alkohol, dan tidak ada yang melibatkan orang di luar permainan. Jumlah dan urutannya sama dengan versi biasa, jadi engine tetap hanya tahu nomornya.
- **Konfirmasi umur:** host mengonfirmasi saat menyalakannya. Pemain dan penonton lain mengirim `adult: true` di pesan `join` atau `watch`; tanpa itu server menolak dengan `adult_room`, dan layar Gabung menampilkan tombol "Saya 18+". Pemain yang kembali dengan token tidak ditanya lagi. Di satu HP cukup sekali untuk semua. Umur hanya ditanyakan, tidak bisa dibuktikan.
- **Tetap selama room hidup:** server menolak perubahan aturan yang mengganti `adult`, karena semua orang masuk dengan tahu jenis roomnya.
- **Tema:** kelas `night` di `<html>` mengganti token dinding, taplak, terpal, dan papan judul. Kertas dan tombol tetap.
- **Musik:** selama ronde, lagu meja diganti "Pasar Malam": trombon redam dan bas berjalan di nada minor, dengan jentikan jari. Lagu lobi serta jingle menang dan kalah juga punya versi malam di nada minor. Jingle pembukanya sama.
- **Kartu dan tokoh:** warna kartu lebih gelap, berbingkai neon, dengan batik bermotif hati di kartu liar dan belakang kartu. Tumpeng memakai kacamata hati, onde-onde kacamata hitam, kue lapis berkumis dan berdasi kupu-kupu, wajik berbulu mata lentik dan berlipstik, klepon dan lemper mengedip. Bentuk dan rona dasarnya tetap, supaya kartu dikenali seperti biasa.

## Chat

Hanya di room (online, LAN, Siji Host), tidak di satu HP.

- **Siapa yang menerima:** semua pemain. Selama match dengan tim, dan sampai match berikutnya mulai, pesan hanya dikirim ke tim pengirim. Server tidak pernah mengirimnya ke tim lawan.
- **Penonton** tidak bisa membaca maupun menulis.
- **Riwayat** disimpan bersama room, 200 pesan terakhir, dan hilang saat room tutup. Pemain yang tersambung ulang mendapat semua pesan yang boleh dibacanya.
- **Batas:** 120 karakter per pesan, dan 5 pesan per 10 detik untuk tiap pemain. Selebihnya ditolak `chat_too_fast`.
- Chat tidak mengubah state permainan dan tidak mereset batas waktu giliran.

## State dan alur giliran

Engine adalah satu fungsi: state lama dan aksi masuk, state baru dan daftar kejadian keluar. Tidak ada waktu, jaringan, atau angka acak dari luar di dalamnya.

```mermaid
stateDiagram-v2
  [*] --> lobby
  lobby --> turn: dua masuk
  turn --> drawn: ambil kartu, ternyata cocok
  drawn --> turn: main atau simpan
  turn --> respond: kena +2 atau +4, opsi menyala
  respond --> turn: ambil atau tantang
  respond --> respond: tumpuk
  turn --> roundOver: kartu habis
  roundOver --> turn: ronde baru
  roundOver --> matchOver: target tercapai
```

Koneksi putus memindahkan fase mana pun ke `paused`, lalu kembali ke `pausedFrom`. Setelah 2 menit, atau begitu jatah jedanya habis, lawan boleh mengakhiri match.

Pilihan warna dikirim bersama kartu liar, jadi tidak perlu state terpisah untuk itu.

```ts
type Color = 'koral' | 'kunyit' | 'laut' | 'plum';
type Face =
  | { kind: 'number'; value: number }
  | { kind: 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4' };
type Card = { id: string; color: Color | null; face: Face };
type Seat = 0 | 1;

type Rules = {
  match: 'one' | 'bestOf3' | 'points500';
  stack: boolean;
  challenge: boolean;
  drawUntil: boolean;
  timer: 0 | 20 | 30; // detik, 0 = mati
  duration: 0 | 5 | 10 | 15; // menit, hanya untuk match 'one', 0 = bebas
};

type Phase = 'lobby' | 'turn' | 'drawn' | 'respond' | 'paused' | 'roundOver' | 'matchOver';

type GameState = {
  rev: number;
  rules: Rules;
  phase: Phase;
  pausedFrom: Phase | null; // dilanjutkan setelah jeda
  turn: Seat;               // yang harus memutuskan sekarang
  activeColor: Color;
  hands: [Card[], Card[]];
  drawPile: Card[];
  discard: Card[];
  drawnCardId: string | null;
  pending: {
    kind: 'draw2' | 'wild4';
    total: number;
    canChallenge: boolean;
    bluff: boolean;         // rahasia, tidak masuk PlayerView
  } | null;
  catchable: Seat | null;   // sisa satu kartu, belum menekan tombol
  timeouts: [number, number];
  timeUp: boolean;          // durasi habis, match selesai setelah giliran ini
  scores: [number, number];
  rngState: number[];       // diisi server saat room dibuat
};

type Action =
  | { type: 'play'; cardId: string; color?: Color }
  | { type: 'draw' | 'keep' | 'accept' | 'challenge' }
  | { type: 'call' | 'catch' | 'nextRound' }
  | { type: 'timeout' | 'timeUp' | 'pause' | 'resume' | 'forfeit' }; // hanya dari server

type Result =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; code: 'not_your_turn' | 'illegal_card' | 'illegal_action' | 'stale_rev' };

function apply(state: GameState, seat: Seat, action: Action): Result;
function viewFor(state: GameState, seat: Seat): PlayerView; // tanpa kartu lawan
function spectatorView(state: GameState): SpectatorView; // tanpa kartu siapa pun
```

Penghitung waktu ada di server, bukan di engine. Saat waktu habis, server mengirim aksi `timeout` (batas waktu giliran) atau `timeUp` (durasi permainan), sehingga engine tetap bisa diuji tanpa menunggu.

Penilaian tantangan WANI! selalu dibatasi waktu juri (`juryTime`: 30 detik, **1 menit**, 2 menit, atau 3 menit), juga kalau batas waktu giliran mati. Suara yang masuk dan juri yang keluar tidak mengulang hitungannya. Jeda menyimpan sisa waktunya, tetapi kalau tantangan berakhir selama jeda, giliran berikutnya mendapat waktunya sendiri.

## Protokol pesan

Klien hanya mengirim niat; server memutuskan hasilnya dan mengirim tampilan penuh milik pemain itu. Mengirim tampilan penuh lebih sederhana daripada mengirim selisih, dan sekaligus menyelesaikan kasus sambung ulang.

| Arah | Pesan | Isi | Kapan |
| --- | --- | --- | --- |
| HTTP | `POST /api/rooms` | `rules` | Membuat room; balasannya kode 5 karakter |
| Klien ke server | `join` | `token?`, `name` | Masuk atau sambung ulang |
| Klien ke server | `watch` |  | Menonton tanpa kursi |
| Klien ke server | `play` | `cardId`, `color?`, `rev` | Memainkan kartu, termasuk menumpuk |
| Klien ke server | `draw` | `rev` | Mengambil kartu |
| Klien ke server | `keep` | `rev` | Menyimpan kartu yang baru diambil |
| Klien ke server | `accept` | `rev` | Menerima +2 atau +4 |
| Klien ke server | `challenge` | `rev` | Menantang liar +4 |
| Klien ke server | `call` |  | Menekan “Siji!” |
| Klien ke server | `catch` |  | Menangkap lawan yang lupa |
| Klien ke server | `next` |  | Ronde berikutnya atau main lagi |
| Klien ke server | `leave` |  | Keluar dari room |
| Klien ke server | `close` |  | Host menutup room untuk semua orang; yang lain menerima `error` `room_closed` |
| Klien ke server | `rules` | `rules` | Host mengubah aturan match berikutnya, di lobi atau setelah match |
| Klien ke server | `bots` | `level` atau `null` | Host mengisi kursi kosong dengan bot untuk match berikutnya, atau membatalkannya |
| Klien ke server | `punish` | `index`, `kind` | Yang kalah memilih jujur atau berani, setelah match |
| Klien ke server | `swapCard` | `index` | Mengganti kartu hukuman, sekali |
| Klien ke server | `answerDare` | `brave`, `rev` | Yang kena kartu WANI! memilih wani atau menyerah |
| Klien ke server | `ping` |  | Bertanya apakah koneksinya masih jalan; dibalas `pong`, di Cloudflare tanpa membangunkan room |
| Klien ke server | `vote` | `success`, `challenge` | Juri menilai. Tanpa `rev`, supaya suara juri lain yang datang bersamaan tidak membuatnya tertolak; server mencocokkan nomor tantangannya |
| Klien ke server | `dropCard` | `cardId`, `rev` | Hadiah: membuang satu kartu pilihan |
| Klien ke server | `match` | `targetId`, `cardIds` (1 atau 2), `rev` | Siji Ngitung: mencocokkan kartu tangan dengan satu kartu etalase |
| Klien ke server | `endTurn` | `rev` | Siji Ngitung: menyelesaikan giliran, setelah mencocokkan atau mengambil |
| Klien ke server | `place` | `cardId`, `rev` | Siji Ngitung: menaruh satu kartu di etalase |
| Klien ke server | `take`, `refuse` | `cardId`, `rev` | Siji Nolak: mengambil piring dengan kartu itu, atau menaruh 1 teh di atasnya |
| Klien ke server | `force` | `rev` | "Siji!" di Siji Nolak: pemain berikutnya wajib mengambil |
| Klien ke server | `roll` | `rev` | Siji-do: melempar dadu |
| Klien ke server | `makeOne` | `rev` | "Siji!" di Siji-do: dadunya menjadi 1 |
| Klien ke server | `move` | `pawn`, `rev` | Siji-do: memajukan pion `pawn` (0 sampai 3) sebanyak angka dadu |
| Klien ke server | `buy`, `pass` | `rev` | Siji Juragan: membeli properti, atau melewatkannya. `roll` dan `endTurn` juga dipakai |
| Klien ke server | `payRent` | `siji`, `rev` | Siji Juragan: membayar sewa penuh, atau 1 koin dengan "Siji!" |
| Klien ke server | `build`, `pawn`, `redeem` | `property` (0 sampai 21), `rev` | Siji Juragan: membangun, menggadaikan, atau menebus |
| Klien ke server | `borrow`, `repay` | `rev` | Siji Juragan: meminjam 10 koin dari Bank, atau melunasi semua utang |
| Klien ke server | `offerSwap` | `give`, `take`, `rev` | Siji Juragan: menawarkan properti `give` untuk properti `take` |
| Klien ke server | `answerSwap` | `accept`, `rev` | Siji Juragan: menjawab tawaran |
| Klien ke server | `chat` | `text`, 1–120 karakter | Kirim pesan. Hanya pemain di room |
| Server ke klien | `welcome` | `token`, `seat` | Setelah `join` diterima |
| Server ke klien | `state` | `rev`, `view`, `events[]`, `names`, `bots?`, `away?`, `deadline?`, `matchEnds?`, `spectators?`, `host?` | Setiap perubahan |
| Server ke klien | `spectate` | sama dengan `state`, dengan `view` milik penonton | Setiap perubahan, ke penonton |
| Server ke klien | `error` | `code` | Langkah ditolak, room penuh, atau room tidak ada |
| Server ke klien | `chat` | `messages` | Semua pesan yang boleh dibaca pemain, tepat setelah `join`; sesudah itu hanya pesan baru |

- `rev` adalah nomor versi state. Server menolak langkah dengan `rev` lama, jadi ketukan ganda tidak memainkan dua kartu.
- `events[]` hanya untuk animasi, misalnya “lawan mengambil 2”. Klien yang melewatkannya tetap benar karena `view` lengkap.
- `view` berisi kartu sendiri, jumlah kartu lawan, kartu teratas, warna aktif, dan giliran.

### Penonton

- **Masuk:** tautan room menawarkan "Tonton saja" di bawah tombol masuk. Kalau room penuh, layar itu hanya menawarkan menonton. Penonton tidak perlu nama.
- **Yang dilihat:** `SpectatorView` berisi jumlah kartu tiap pemain, kartu teratas, warna aktif, giliran, dan skor. Tidak ada kartu di tangan siapa pun, kecuali `revealed` (sisa kartu semua pemain) di `roundOver` dan `matchOver`. Ini dites seperti invarian `PlayerView`.
- **Yang bisa dilakukan:** hanya berhenti menonton. Server menolak semua pesan lain dari penonton, termasuk `join`, karena penonton tidak pernah mengambil kursi.
- **Server:** penonton tidak punya kursi dan tidak disimpan di SQLite, hanya koneksinya. Penonton yang terputus tidak menjeda game. Satu room menerima paling banyak 20 penonton; penonton ke-21 mendapat `spectators_full`.
- **Pemain** melihat jumlah penonton di lobi dan menu meja.

## Koneksi putus dan kecurangan

Layar HP yang terkunci akan memutus WebSocket, jadi sambung ulang adalah alur normal, bukan kasus langka.

- **Identitas:** server memberi `token` acak saat pertama masuk, disimpan di `localStorage`. Token yang sama mengembalikan pemain ke kursinya.
- **Koneksi lemah:** klien mengirim `ping` tiap 5 detik dan setelah tiap langkah, dan room membalas `pong`. Jawaban lebih dari 2 detik memunculkan "Koneksimu lemah" di terpal atas. Tanpa kabar 12 detik, klien menganggapnya putus dan menyambung ulang.
- **Jeda:** saat satu pemain putus, giliran dibekukan dan lawan melihat hitung mundur 2 menit. Lewat dari itu, lawan boleh mengakhiri match. Tiap pemain punya jatah jeda 5 menit per match, jadi putus-sambung berulang tidak bisa membekukan match terus. Kalau sisa jatahnya kurang dari 2 menit, hitung mundurnya mulai dari sisa itu.
- **Tahan tidur:** Durable Object bisa dikeluarkan dari memori saat sepi. Simpan state ke SQLite sebelum membalas setiap langkah, dan aktifkan opsi `hibernate`.
- **Bersih-bersih:** room tanpa pemain dihapus setelah 30 menit lewat alarm.
- **Kartu rahasia:** kartu lawan dan isi dek tidak pernah dikirim ke klien, karena apa pun yang terkirim bisa dibaca dari DevTools.
- **Kocokan:** server mengisi `rngState` dari `crypto.getRandomValues`, bukan `Math.random`, dan mencampur acak baru ke dalamnya sebelum memproses tiap pesan dan alarm (`stir` di `room.ts`). Dadu terlihat semua orang dan generatornya bukan kriptografis, jadi angka berikutnya tidak boleh bisa dihitung dari angka sebelumnya. Mode satu HP tidak melakukannya, supaya memuat ulang halaman tidak menjadi cara melempar ulang.
- **Kode room:** 5 karakter dari 31 huruf dan angka yang tidak mirip satu sama lain memberi sekitar 28,6 juta kombinasi. Batasi juga percobaan masuk per IP.

## Layar

Gaya visualnya cerah dan playful: warna solid, bentuk tebal, dan gerak memantul. Semua layar, kartu, dan token ada di folder [`docs/layar`](layar); gambar itu acuan tampilan, dokumen ini acuan perilaku.

| Layar | Isi utama | Keadaan lain yang harus ada |
| --- | --- | --- |
| Beranda | Buat room, isi kode, lawan bot, main di satu HP | Kode salah, room penuh, tanpa internet |
| Cara main | Contoh match yang berputar sendiri seperti video, lalu langkah bergambar sampai aturan rumah | Bisa dibuka dari beranda dan menu meja main tanpa menghentikan match. Di dalam match hanya game yang sedang dimainkan; dari beranda bisa memilih Siji atau Siji Ngitung |
| Buat room | Nama, panjang match, aturan rumah, batas waktu | Pilihan terakhir diingat |
| Lobi | QR, kode, bagikan tautan, dua kursi | Main otomatis saat pemain kedua masuk |
| Meja main | Kartu lawan, dek, buangan, tangan, dua tombol | Giliran lawan, tombol Tangkap, tangan lebih dari 7 |
| Pilih warna | Empat warna, sisa kartu terlihat | Batal sebelum memilih |
| Kena +2 atau +4 | Tantang, tumpuk, atau ambil | Tombol yang tidak berlaku disembunyikan |
| Tantangan WANI! | Bunyi tantangan, lalu pilihan sesuai peran: wani atau nyerah, berhasil atau gagal, kartu hadiah | Menunggu, sudah menilai, penonton, dan hasil di satu HP |
| Teman terputus | Hitung mundur paling lama 2 menit | Berubah jadi “Akhiri match” saat habis |
| Hasil | Pemenang, skor, sisa kartu lawan | Akhir match: “Main lagi” |
| Oper HP | Nama pemain berikutnya, langkah terakhir | Hanya di mode satu perangkat |

- **Kartu yang bisa dimainkan naik sedikit dan bergaris tebal.** Ketukan pertama memilih, ketukan kedua memainkan, supaya tidak salah pencet.
- **Setiap warna punya bentuk sendiri.** Pemain buta warna tetap bisa membedakan kartu.
- **Kartu di tangan bertumpuk sampai 7 kartu; lebih dari itu** bisa digeser ke samping. Lebar yang terlihat tiap kartu minimal 44 px, cukup untuk angka atau simbol di kiri atas.
- **Kartu liar membuka layar pemilih empat warna** dengan sisa kartu tetap terlihat, supaya pemain bisa menimbang pilihannya.
- **Di laptop** susunannya sama, hanya lebih lebar. Panah memilih kartu, Enter memainkan, D mengambil, S untuk “Siji!”.
- **`prefers-reduced-motion`** mengganti animasi kartu terbang dengan pudar singkat.

### Kartu dan tokoh

Tiap warna punya satu tokoh, yaitu bentuk warnanya yang diberi wajah. Kartu digambar sebagai SVG dari satu komponen dengan dua masukan, warna dan isi kartu, tanpa berkas gambar.

| Kartu | Tokoh |
| --- | --- |
| Angka 0 sampai 9 | Satu tokoh, tersenyum |
| Lewati | Tertidur |
| Balik arah | Terbalik |
| +2 | Dua tokoh, kaget |
| Liar | Keempat tokoh, tersenyum |
| Liar +4 | Keempat tokoh, kaget |
| WANI! | Lemper berikat kepala, siap menantang |
| Belakang kartu | Lingkaran hijau, tersenyum |

Koral berbentuk segitiga, Kunyit lingkaran, Laut kotak, dan Plum wajik. Angka atau simbol selalu di kiri atas, supaya tetap terlihat saat kartu bertumpuk.

### Gerak dan suara

| Kejadian | Gerak | Suara dan getar |
| --- | --- | --- |
| Kartu dimainkan | Terbang ke buangan, memantul sekali, 280 ms | Tepuk kartu, getar 10 ms |
| Kartu diambil | Terbang dari dek ke tangan pengambilnya, 220 ms, jeda 80 ms antarkartu; kartu sendiri terbuka di jalan, kartu lawan tetap tertutup | Gesekan |
| Warna aktif berganti | Bidang di belakang buangan membesar dengan warna baru, 320 ms | Nada pendek |
| Kena +2 atau +4 | Layar bergeser sedikit, angka membesar, 400 ms | Nada turun, getar 30 ms |
| “Siji!” | Tombol memantul, nama pemain membesar | Nada naik |
| Tantangan WANI! | Lemper melompat saat menantang, bergoyang selama dinilai, lalu melonjak kalau berhasil atau terkulai kalau gagal | Tabuhan gendang, getar 60 ms untuk yang ditantang; nada naik kalau berhasil, nada turun kalau gagal |
| Mencocokkan (Siji Ngitung) | Kartu tangan terbang ke atas kartu etalase, 280 ms | Tepuk kartu dan dua ketukan biji sempoa, getar 10 ms; dua nada naik kalau sewarna |
| Kena ambil 1 karena dua kartu sewarna | Layar bergeser sedikit, kartunya terbang dari dek, 220 ms | Nada turun, getar 30 ms |
| Etalase berganti | Kartu yang sudah dicocokkan memudar di tempatnya, 280 ms; kartu taruhan terbang dari tangan dan kartu baru dari dek | Tepuk kartu dan gesekan |
| Dadu dan pion (Siji Juragan) | Dua dadu berguling 700 ms, pion melompat petak demi petak 280 ms (keliling penuh paling lama 3,4 detik), kartu kejutan tampil 2,2 detik, kartu gajian 1,2 detik | Dadu, langkah, tiga nada naik untuk kejutan, pintu besi dan getar 30 ms kalau masuk penjara |
| Koin berpindah (Siji Juragan) | Jumlahnya muncul di dekat avatar, 1,8 detik | Denting naik untuk koin masuk, turun untuk koin keluar, mesin kasir saat membeli, tiga ketukan palu saat membangun |
| Menang | Keempat tokoh melompat dari tepi layar, 1,2 detik | Melodi singkat |
| Pesan chat datang | Tombol chat bergoyang, lalu balon keluar dari ekornya, 340 ms; di panel tiap pesan muncul dari sisi pengirimnya, dan pesan emoji saja tampil besar dan menari | |
| Match selesai | Nota tercetak dari atas, 700 ms, lalu dicap | Stempel |
| Sisa waktu 5 detik | Lingkaran waktu berdetak tiap detik | |
| Layar dibuka | Papan judul berayun lalu diam; spanduk berayun pelan; jajanan di etalase bergoyang | |

Total animasi satu langkah tidak lebih dari 600 ms, kecuali saat mengambil banyak kartu. Suara menyala secara bawaan dan bisa dimatikan dari menu.

## Urutan pengerjaan

Mulai dari engine, karena bug aturan jauh lebih murah dicari sebelum ada jaringan.

1. **Engine dan semua aturan rumah.** Selesai saat semua skenario di bawah lulus, dan 10.000 game acak dengan kombinasi opsi acak berakhir tanpa macet dengan jumlah kartu selalu 108.
2. **Satu perangkat.** Selesai saat ketiga panjang match bisa dimainkan sampai habis di HP, termasuk layar oper HP.
3. **Room online.** Selesai saat dua browser Playwright menamatkan match, termasuk satu kali putus dan sambung ulang.
4. **Rasa main.** Halaman cara main, gerak, suara, getar, dan keyboard. Selesai saat orang yang belum pernah melihatnya bisa main hanya dengan membaca halaman itu.
5. **Siap publik.** Pesan error, batas percobaan per IP, dan domain. Selesai saat bisa dibuka orang lain lewat alamat publik.
6. **LAN offline.** Selesai saat dua HP bisa main lewat laptop dengan internet dimatikan.

### Skenario uji wajib

| Keadaan | Aksi | Hasil |
| --- | --- | --- |
| Buangan Laut 7 | Mainkan Koral 7 | Diterima, warna aktif Koral |
| Buangan Laut 7 | Mainkan Koral 3 | Ditolak `illegal_card` |
| Dua pemain | Mainkan Balik arah | Pemain yang sama jalan lagi |
| Tumpuk mati | Mainkan +2 | Lawan langsung ambil 2, pemain jalan lagi |
| Tumpuk menyala | +2, dibalas +2, lalu diterima | Pemain pertama ambil 4 dan dilewati |
| Tumpuk menyala | +2 dibalas +4 | Ditolak `illegal_card` |
| Tantang mati, masih punya warna aktif | Mainkan +4 | Ditolak `illegal_card` |
| Tantang menyala, +4 curang | Tantang | Pemain +4 ambil 4, penantang jalan |
| Tantang menyala, +4 jujur | Tantang | Penantang ambil 6 dan dilewati |
| Ambil sampai dapat, tanpa kartu cocok | Ambil | Dapat 1 kartu. Kalau belum cocok, tetap gilirannya di fase `turn` dan harus ambil lagi; kalau cocok, masuk fase `drawn` |
| Ambil sampai dapat, dek dan buangan habis | Ambil | Giliran lewat |
| Sisa satu, tombol belum ditekan | Lawan menangkap setelah 1 detik | Ambil 2 |
| Sisa satu, tombol belum ditekan | Lawan memainkan kartu dulu | Tidak bisa ditangkap lagi |
| Langkah dikirim dua kali | `rev` sama | Yang kedua ditolak `stale_rev` |
| Pemain putus saat fase `respond` | Sambung ulang | Kembali ke `respond`, sisa waktu tetap |
| Tampilan pemain mana pun | Baca `view` | Tidak ada kartu lawan, isi dek, atau `bluff` |

## Keputusan dan cakupan

**Sudah diputuskan:** nama Siji, rilis publik dan berdiri sendiri, +4 tidak boleh ditumpuk di atas +2, gaya cerah dan playful, kartu bergaya karakter (tokoh berwajah), empat aturan rumah di rilis pertama, dan panjang match dipilih saat membuat room.

**Yang harus dicek sebelum rilis publik**

- [ ] Ketersediaan nama Siji di pangkalan data merek DJKI, toko aplikasi, dan domain
- [x] Tidak ada nama, logo, atau gambar kartu UNO di game maupun materi promosinya, karena UNO adalah merek Mattel. Kode, teks UI, metadata, ikon, dan gambar pratinjau sudah diperiksa; materi promosi yang dibuat nanti perlu dicek lagi.

**Tidak masuk rilis pertama:** akun, papan peringkat, lawan komputer, penonton, dan lebih dari dua pemain. Aturan lanjutan, tiga sampai sepuluh pemain, penonton, main tim, chat, dan lawan bot sudah dikerjakan sesudahnya (tahap 7 sampai 15 di `tugas.md`, sebagian rencananya di [`rencana-fitur.md`](rencana-fitur.md)). Karena tidak ada akun, data yang disimpan hanya nama panggilan, chat, dan state room, dan semuanya ikut terhapus bersama room.

## Sumber

- [Harga dan batas Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing), Cloudflare
- [Panduan Local Network Access](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access), Chrome
- [Rencana rilis pembatasan WebSocket ke jaringan lokal](https://groups.google.com/a/chromium.org/g/Blink-dev/c/O6GMKt44Ups), blink-dev
- [PartyServer dan PartySocket](https://github.com/cloudflare/partykit), GitHub
- [Lembar aturan UNO](https://service.mattel.com/instruction_sheets/53641.pdf), Mattel
