# Keputusan

Detail yang tidak dijawab dokumen desain, dipilih yang paling sederhana.

## Tahap 0

- **TypeScript 6.0, bukan 7.** typescript-eslint baru mendukung TypeScript di bawah 6.1.
- **Vitest 4, bukan 5.** `@cloudflare/vitest-pool-workers` untuk menguji Durable Object baru mendukung Vitest 4.
- **typescript-eslint dikunci di 8.77.** Versi yang lebih baru dirilis kurang dari sehari dan ditahan aturan `minimumReleaseAge` pnpm. Naikkan setelah lolos.
- **Paket tanpa langkah build.** `@siji/engine` dan `@siji/protocol` mengekspor `src/index.ts` langsung; Vite dan Wrangler yang membundelnya.
- **Lint dan format:** ESLint dan Prettier, karena dukungan Svelte-nya paling lengkap.
- **Kemurnian engine dijaga ESLint.** Di `packages/engine/src`, selain file tes, impor paket luar, `Date`, `Math.random`, timer, `fetch`, `crypto`, dan `performance` ditolak.
- **Tipe Worker dari `wrangler types`**, bukan `@cloudflare/workers-types`, sesuai anjuran Wrangler. Hasilnya `apps/room/worker-configuration.d.ts` disimpan di repo.

## Tahap 1: engine

Disetujui pemilik proyek:

- **Fase `drawn`:** hanya kartu yang baru diambil yang boleh dimainkan.
- **"Siji!" yang sudah diteriakkan:** disimpan di field `called`. Tanda itu hilang kalau kartunya kembali lebih dari satu.
- **Ronde baru dan "Main lagi":** cukup satu pemain yang mengirim `nextRound`. "Main lagi" mereset skor, dan yang kalah jalan dulu.
- **Keluar:** tiga kali habis waktu, atau `forfeit` setelah jeda 2 menit, langsung mengakhiri seluruh match dan lawan menang. Pemenang disimpan di field baru `winner`.
- **"Ambil sampai dapat" satu per satu (dijawab 30 Desember 2026):** setiap ketukan mengambil satu kartu, dan setiap kartu memulai lagi batas waktu giliran, karena batas waktu dihitung per keputusan. Tombol Ambil berubah menjadi Simpan begitu kartu yang cocok datang, jadi Simpan mengabaikan ketukan selama 0,5 detik pertama supaya ketukan cepat tidak menyimpan kartu itu.
- **Waktu habis saat "Ambil sampai dapat" menyala:** pemain ambil 1 lagi, lalu giliran lewat, juga di tengah pengambilan.
- **Tumpuk menyala:** yang kena +2 atau +4 selalu masuk fase `respond`, walau tidak punya kartu untuk menumpuk.
- **Kartu pembuka yang bukan angka:** dikembalikan ke dek, lalu dek dikocok ulang.
- **Sisa kartu lawan:** `PlayerView.revealed` hanya terisi di fase `roundOver` dan `matchOver`, untuk layar Hasil. Di fase lain isinya `null`.

Dipilih sendiri:

- **Field tambahan di `GameState`:** selain `called` dan `winner`, ada `round` untuk teks "Ronde 2 selesai".
- **`rev` ikut di aksi** `play`, `draw`, `keep`, `accept`, dan `challenge`, jadi engine yang menolak dengan `stale_rev`. `call` dan `catch` tidak memakai `rev`, sama seperti di protokol.
- **Lobby:** `createGame` menghasilkan fase `lobby` dengan dek utuh. Server mengirim `nextRound` saat pemain kedua masuk, dan pemain pertama dipilih acak.
- **Acak:** sfc32 dengan `rngState` berisi empat angka uint32. Lima belas keluaran pertama dibuang, karena seed kecil menghasilkan angka awal yang mirip.
- **ID kartu tetap**, misalnya `laut-7-a`, `koral-draw2-b`, `wild-c`, dan `wild4-d`. Kartu teratas dek ada di akhir `drawPile`.
- **+4 untuk menumpuk** tetap tunduk pada syarat liar +4. Kalau opsi Tantang mati dan pemain masih punya warna aktif, ia tidak bisa menumpuk +4.
- **Kesempatan menangkap** tertutup oleh langkah apa pun dari siapa pun, termasuk langkah kedua pemain yang sama setelah Lewati.
- **"Siji!" hanya boleh ditekan saat kartu tinggal satu (diubah 30 Desember 2026),** termasuk saat giliran lawan. Kalau kartu lebih dari satu, tombolnya mati, dan engine menerima langkah itu tanpa mengubah state. Sebelumnya boleh sejak kartu sisa dua.
- **Hitungan waktu habis** direset setiap ronde baru, dan oleh langkah apa pun dari pemain itu sendiri.
- **Jeda** tidak berlaku di fase `lobby` dan `matchOver`. Untuk `forfeit`, `seat` adalah kursi yang keluar.
- **Aksi khusus server** (`timeout`, `pause`, `resume`, `forfeit`, dan `nextRound` di lobby) tidak dicek asalnya oleh engine. Server harus menyaring aksi itu dari pesan klien.
- **Jeda 1 detik sebelum boleh menangkap** dijaga server. Engine menerima `catch` kapan saja selama `catchable` terisi.
- **Kejadian (`events`) hanya berisi info publik**, karena dikirim ke kedua pemain. Kartu yang diambil hanya dikirim sebagai jumlah.
- **Kasus tepi yang tidak mungkin terjadi.** Dokumen desain menyebut "kartu terakhir +4 terbukti curang, ronde berlanjut". Curang berarti masih memegang warna aktif, padahal tangannya sudah kosong. Jadi +4 terakhir selalu jujur, dan tesnya memeriksa hal itu.
- **ESLint `no-floating-promises` dinyalakan.** `fc.assert` di fast-check 5 mengembalikan Promise. Tanpa `await`, properti yang gagal hanya tercatat sebagai unhandled error, dan tesnya tetap dianggap lulus.

## Bahasa kode

- **Semua kode berbahasa Inggris** atas permintaan pemilik proyek, supaya bisa dirawat siapa saja. Ini mencakup identifier, nama file dan komponen, komentar, nama tes, pesan error, dan nama variabel CSS. Teks UI dan dokumen tetap berbahasa Indonesia.
- **Yang tidak diterjemahkan:** nama warna kartu (`koral`, `kunyit`, `laut`, `plum`), ID kartu, dan "Siji!".
- **File serah terima ikut diterjemahkan.** `referensi/kartu.ts` menjadi `apps/web/src/cards/cards.ts`, dan `token.css` menjadi `tokens.css`. Geometri kartu tidak diubah. Ternary bertingkat diganti fungsi kecil, dan label kartu sekarang diambil dari `strings.ts`. Folder `referensi/` dibiarkan apa adanya sebagai arsip.

## Tahap 2: satu perangkat

- **Tanda kartu tertutup dikirim server.** Saat HP harus dioper, pesan `state` membawa `covered: true`, lalu klien mengirim `reveal` setelah "Buka kartuku" ditekan. UI tidak perlu tahu sedang di mode apa. Di mode online, `covered` tidak pernah dikirim.
- **Nama pemain** ikut di pesan `state` (`names`), karena `PlayerView` dari engine tidak menyimpannya.
- **Di mode satu HP, ronde pertama langsung terbuka** untuk pemain yang jalan duluan, tanpa layar oper. Layar oper baru muncul saat giliran berpindah orang. Layar hasil ditampilkan dari sisi pemenang.
- **Di mode satu HP, layar oper menunggu 3 detik kalau kartu pemain tinggal satu,** supaya dia sempat menekan "Siji!". Begitu ditekan, layar oper muncul seperti biasa. Kalau 3 detik itu lewat, pemain berikutnya boleh langsung menangkap.
- **Waktu giliran** dijaga adapter lokal, yang berperan sebagai server. Waktu berjalan per keputusan, dan baru mulai setelah kartu dibuka. "Siji!" dan "Tangkap" tidak mereset waktu.
- **Beranda untuk sementara hanya punya "Main di satu HP".** "Buat room", kolom kode, dan "Cara main" ditambahkan di tahap 3 dan 4, supaya tidak ada tombol yang tidak berfungsi.
- **Menu meja main** baru berisi "Lanjut main" dan "Keluar dari match". Cara main dan suara masuk di tahap 4.
- **Layar oper hanya menyebut kartu terakhir yang dimainkan lawan.** Ringkasan kejadian lain, seperti hasil tantangan atau tangkapan, masuk di tahap 4 bersama gerak dan suara.
- **Tombol "Tangkap" menggantikan "Siji!"** selama lawan bisa ditangkap.
- **Kena +2 atau +4:** ada satu tombol "Tumpuk" untuk tiap kartu yang berbeda. Kartu +2 dibedakan warnanya, karena warnanya menjadi warna aktif.
- **Huruf** dari paket `@fontsource/baloo-2` dan `@fontsource/figtree`, subset latin saja. Vite membundelnya ke build, jadi tidak ada permintaan ke Google Fonts.
- **Tokoh di layar pilih warna dan hasil** diambil dari gambar kartu angka, tanpa latar dan angkanya, jadi tidak digambar ulang. Tokoh hiasan di layar hasil memakai warna muda tokoh kartu, bukan warna penuh seperti di gambar desain.
- **`playableCardIds(view)`** dari engine dipakai UI untuk menandai kartu yang bisa dimainkan, supaya aturan tidak disalin ke UI.
- **Playwright dipasang di tahap ini, bukan tahap 3,** supaya syarat "ketiga panjang match bisa dimainkan sampai habis di 390 × 844" diuji otomatis.

## Kontras warna (WCAG 2.2 AA)

- **Semua teks lulus 4,5:1.** Pasangan terlemah adalah putih di Laut (4,85:1).
- **Token baru `--ink-muted` (#6B6178)** untuk placeholder, batas kolom input, dan sakelar yang mati. Rasionya 5,8:1 di putih dan 4,6:1 di warna meja. Batas input ditambahkan karena kolom putih di atas warna meja hanya 1,26:1.
- **Indikator fokus:** garis tinta 3 px di atas cincin putih 2 px. Tinta saja hanya 1,73:1 di latar Plum.
- **Token `--koral-pale`** menggantikan warna kotak skor yang sebelumnya ditulis langsung di komponen.
- **Kartu terpilih** sekarang bergaris tinta. Kartu yang bisa dimainkan tetap bergaris putih seperti desain (1,26:1 di warna meja). Tanda utamanya adalah posisi kartu yang lebih tinggi 28 px, bukan warna.
- **Tombol berlabel teks** (putih di warna meja, opsi di lembar kena +4) tidak diberi batas. Menurut WCAG 1.4.11, teksnya sudah cukup untuk mengenali tombol, dan teks itu lulus 4,5:1.

## Tahap 3: room online

- **Logika room dipisah dari PartyServer.** `apps/room/src/room.ts` berisi aturan room tanpa I/O: kursi, token, jeda, waktu giliran, dan hapus room. `apps/room/src/index.ts` adalah satu-satunya file yang memakai PartyServer, dan hanya menyimpan, menyetel alarm, dan mengirim pesan.
- **Tes room jalan di workerd** lewat `@cloudflare/vitest-plugin`, termasuk tes WebSocket ke Durable Object sungguhan: buat room, dua pemain masuk, satu putus lalu sambung ulang, room penuh, dan kode yang tidak ada.
- **State disimpan sebagai satu baris JSON** di tabel SQLite `room`, ditulis lewat `ctx.storage.sql.exec` sebelum balasan apa pun dikirim. Alarm disetel ke yang paling dekat antara batas waktu giliran dan jadwal hapus room.
- **Pesan baru `end`.** Setelah jeda 2 menit habis, pemain yang masih tersambung mengirim `end`, lalu server menjalankan `forfeit` untuk lawan yang putus. Protokol di desain teknis belum punya pesan untuk "Akhiri match".
- **`leave` di tengah match berarti menyerah**, dan lawan menang. Di lobi, `leave` mengosongkan kursi.
- **Kode room 5 karakter** dari 31 huruf dan angka, dipilih dengan rejection sampling supaya tiap karakter sama peluangnya. Hanya kode yang formatnya benar yang diteruskan ke Durable Object, jadi alamat acak tidak membuat object baru.
- **Tautan room berbentuk `/?room=KODE`.** Kode tetap di alamat selama di dalam room, jadi memuat ulang halaman langsung kembali ke kursi yang sama dengan token dari `localStorage`.
- **Gabung lewat kode atau tautan selalu menanyakan nama dulu** di layar "Gabung room", kecuali sudah punya token untuk room itu. Desain belum punya layar ini. Kode salah atau room penuh baru ketahuan setelah nama diisi, lalu pemain dikembalikan ke beranda dengan pesannya.
- **"Tanpa internet" punya dua bentuk.** Saat membuat room, pesan muncul di layar Buat room. Saat koneksi putus di dalam room, layar "Koneksi terputus" tampil sampai PartySocket berhasil menyambung ulang. Event `offline` dari browser langsung memicu sambung ulang, karena socket bisa terlihat terbuka lama setelah jaringan mati.
- **Langkah yang dibuat saat offline dibuang, bukan diantrekan,** karena state mungkin sudah berubah sementara itu.
- **Layar "Teman terputus" memakai kolom `deadline`** untuk akhir jeda, jadi pesan `state` tidak perlu kolom baru.
- **Tokoh di layar Teman terputus memakai ekspresi senang**, bukan tidur dan kaget seperti di gambar desain, karena komponen tokoh hanya mengambil gambar dari kartu angka.
- **Batas percobaan masuk per IP** dikerjakan di tahap 5, sesuai urutan pengerjaan.
- **QR dibuat dengan `qrcode-generator`**, satu path SVG tanpa canvas. Tombol bagikan memakai menu bagikan HP kalau ada, kalau tidak menyalin tautan.
- **Di pengembangan, Vite meneruskan `/api` dan `/parties` ke room di port 8787**, jadi klien selalu memakai alamat yang sama dengan halamannya. Cara menyajikan web dan room di produksi diputuskan di tahap 5.
- **Tes e2e menyajikan web dari hasil build** lewat `vite preview`. Vite 8 menolak dua proses dev untuk proyek yang sama, dan cara ini sekaligus menguji build produksi.

## Tahap 4: rasa main

- **Cara main dibuka sebagai layar, bukan jendela di atas meja.** Dari menu meja, layar ini menutupi meja sementara match tetap berjalan di belakang, termasuk batas waktu giliran. Tombol "Coba di satu HP" dan "Buat room" hanya tampil kalau dibuka dari beranda.
- **Gerak, suara, dan getar dipicu dari kejadian di pesan `state`.** `lib/cues.ts` mengubah kejadian menjadi petunjuk (main, ambil, ganti warna, kena, Siji, menang), dan bagian ini punya tes. Suara +2/+4 dan getar 30 ms hanya untuk pemain yang terkena.
- **Suara dibuat dengan Web Audio**, tanpa file audio. Suara dan getar dinyalakan atau dimatikan bersama lewat satu sakelar "Suara dan getar" di menu meja, dan pilihannya disimpan di `localStorage`.
- **Kartu lawan masuk dari atas**, karena kartunya tidak punya posisi asal di layar. Kartu sendiri terbang dari tangan ke tumpukan buang.
- **Dengan `prefers-reduced-motion`, kartu yang biasanya terbang hanya memudar 120 ms**, dan animasi CSS lain dipendekkan oleh aturan global. Getar dan suara tetap mengikuti sakelar.
- **Durasi gerak ada di `lib/motion.ts`**, satu sumber untuk transisi Svelte dan animasi CSS (lewat custom property). Token durasi di `tokens.css` dihapus supaya tidak ada dua sumber.
- **Tampilan laptop mulai di lebar 900 px dan tinggi 600 px.** Layar lain tetap selebar HP di tengah, karena desain laptop hanya ada untuk meja main.
- **Pintasan keyboard:** panah kiri dan kanan memilih di antara kartu yang bisa dimainkan, Enter memainkan, D mengambil atau menyimpan kartu, S menekan Siji! atau Tangkap!. Pintasan berlaku juga di HP dengan keyboard, tetapi labelnya hanya tampil di tampilan laptop.
- **"Sisa 18 detik" di gambar laptop** tetap ditampilkan sebagai lingkaran waktu, seperti di HP, supaya satu sumber angka waktu.
- **Tes e2e memakai dua worker dan layar skala 1,** supaya laptop dengan RAM 8 GB tetap bisa dipakai. Skala 2 hanya dipakai saat `SCREENSHOT_DIR` diisi. Semua tes mengimpor `test` dari `apps/web/e2e/test.ts`, yang menutup jendela tambahan setelah tiap tes. Tanpa itu 22 halaman tetap hidup dan satu worker memakai 2,9 GB, sekarang 1,2 GB.
- **Tes e2e berjalan dengan `reducedMotion: 'reduce'`** dan batas waktu 8 menit per tes. Dengan gerak penuh, tiap ketukan menunggu kartu berhenti bergerak, dan match 500 poin melewati batas lama 5 menit. Cara ini sekaligus menguji jalur gerak yang dikurangi.

## Polish tampilan sebelum rilis

- **Transisi layar dipilih dari pasangan layar asal dan tujuan.** Maju ke layar yang lebih dalam (Beranda, lalu Buat room, Cara main, atau match) mendorong layar baru dari kanan, dan layar lama bergeser sedikit ke kiri sambil meredup. Kembali bergerak ke arah sebaliknya. Oper HP memutar seluruh layar seperti kartu yang ditelungkupkan. Pilih warna dan Kena +2/+4 naik dari bawah seperti lembar, dan meja di belakangnya mengecil serta meredup. Perpindahan lain (lobi, hasil, teman terputus) memakai layar baru yang naik sambil layar lama memudar. Semua di bawah 600 ms. Kalau gerak dikurangi, semuanya menjadi pudar singkat.
- **Layar lama dan baru bertumpuk selama transisi** di satu sel grid (`.stage` dan `.layer`). Layar yang keluar dibuat `inert`, jadi ketukan selama transisi tidak terkirim. Setiap layar punya latar sendiri supaya layar yang menutupi benar-benar menutupi.
- **Mode satu HP menahan layar 700 ms sebelum menutup kartu.** Setelah langkah yang menyerahkan giliran, transport lokal mengirim dulu view pemain yang baru bergerak, supaya kartunya terlihat mendarat. Setelah itu baru view pemain berikutnya dikirim dalam keadaan tertutup. Selama jeda itu semua langkah ditolak, dan kartu pemain berikutnya tidak pernah tampil sebelum tombol "Buka kartuku".
- **Tumpukan kartu di meja.** Tumpukan buang menyimpan empat kartu terakhir di klien. Tiap kartu miring dengan sudut dan geser yang dihitung dari id kartu, jadi posisinya tetap saat tertutup kartu berikutnya. Dek menampilkan sampai tiga tepi kartu di bawahnya sesuai sisa kartu, dan bergoyang saat dikocok ulang. Kartu lawan dipegang berkipas.
- **Notifikasi singkat untuk kejadian yang tidak terlihat dari kartu:** lawan mengambil atau menyimpan kartu, lawan teriak Siji!, tertangkap, hasil tantangan, dan dek dikocok ulang. Notifikasi muncul 1,8 detik di atas meja. Kalau ada beberapa kejadian sekaligus, yang paling penting yang tampil. Aturannya ada di `lib/notices.ts` dan punya tes.
- **Gerak lain:** kartu dibagikan satu per satu saat meja dibuka di awal ronde. Kartu di tangan merapat saat ada yang keluar (`animate:flip`). Judul giliran dan pesan error muncul dengan pantulan. Lingkaran waktu berkurang mulus. Tombol mengecil sedikit saat ditekan. Menu muncul membesar di atas latar yang memudar. Di layar hasil, skor naik bertahap dan kartu yang tersisa muncul satu per satu.
- **Meja diberi papan kayu panjang** di belakang dek dan tumpukan buang: dua bilah dengan sambungan di tengah, serat tipis, dan tepi lebih gelap, digambar dengan gradien CSS tanpa gambar. Di HP papan selebar layar, di laptop bersudut bulat dengan bingkai. Token baru `--wood`, `--wood-grain`, dan `--wood-edge`. Tinta di atas kayu dan indikator fokus di atas kayu ikut diperiksa di `contrast.test.ts`. Kartu lawan berada di atas tepi papan, seperti dipegang.
- **Semua layar mengikuti lebar layar.** Warna latar tiap layar memenuhi seluruh jendela lewat `border-image` yang melebar ke luar kolom, jadi tata letak HP tidak berubah. Mulai lebar 900 px, layar setinggi isinya saja dan diletakkan di tengah jendela, sehingga tombol tidak lagi terdorong ke tepi bawah. Meja main tetap setinggi jendela. Beranda dan Cara main memakai dua kolom selebar sampai 1040 px. Lobi memakai dua kolom: undangan di kiri, kursi dan aturan di kanan. Pilih warna menampilkan keempat warna dalam satu baris. Layar lain tetap satu kolom 480 px. Di atas 600 px, kartu hiasan beranda tampil utuh.
- **Layar yang keluar disembunyikan dari pembaca layar** (`aria-hidden`), dan `inert` dipasang Svelte. Kalau sebuah layar kembali sebelum transisi keluarnya selesai, `aria-hidden` dilepas lagi saat layar itu masuk.
- **Warna latar penuh hanya di atas 480 px.** Di HP layar sudah selebar jendela, jadi warna latar tidak perlu dilebarkan. Mulai 481 px, layar lama dan baru saling memudar saat bergeser, karena kolom 480 px tidak menutupi layar di belakangnya.
- **Transisi kembali tidak melompat.** Tiap layer menempel di atas sel grid dan memusatkan layarnya sendiri, jadi layar yang kembali tidak berpindah saat layar lain dilepas. Layar yang keluar digeser sejauh posisi scroll terakhir, sehingga tetap di tempatnya selama transisi.
- **Jarak di layar lebar.** Blok terakhir tiap layar (tombol utama) diberi jarak 24 px, bukan didorong ke tepi bawah. Cara main memakai dua kolom yang tingginya seimbang: bagian 1 dan 3 masing-masing di samping dua bagian yang lebih pendek. Lembar Kena +2/+4 melayang di tengah. Lobi menaruh kursi, aturan, dan catatan di tengah kolom kanan, sejajar dengan undangan.

## Meja main yang lebih hidup

- **Meja ikut warna aktif.** Latar meja memakai warna pucat dari warna aktif (putih dicampur 35% warna kartu: `--table-koral`, `--table-kunyit`, `--table-laut`, `--table-plum`) dan memudar ke warna berikutnya dalam 600 ms. `--screen-bg` didaftarkan lewat `@property` supaya bisa ditransisikan. Teks tinta di atas keempat warna itu diuji di `contrast.test.ts`.
- **Karakter kartu berkedip.** `cards.ts` hanya menandai mata yang terbuka (`eye`); bentuk kartu tidak berubah. `Card` membuat mata itu berkedip kalau diberi `blink` (jeda awal dalam detik). Kartu di tangan, kartu lawan, dek, dan kartu teratas berkedip dengan jeda berbeda.
- **Kartu bergerak sesuai giliran.** Di giliranmu, kartu yang bisa dimainkan naik turun pelan. Di giliran lawan, kartu lawan bergoyang seperti sedang dipilih.
- **Cap aksi.** Lewati, Balik arah, +2, Liar, dan +4 memunculkan cap besar di tengah meja selama 1 detik, dengan bayangan warna aktif. Animasi masuknya 240 ms.
- **Balon Siji!** Teriakan Siji! muncul sebagai balon kata di sisi pemanggil: tepat di bawah avatar untuk pemain lain, kanan bawah di atas kartumu untuk kamu.
- **Kartu terakhir.** Saat salah satu pemain tinggal satu kartu, papan berdenyut seperti detak jantung. Nama lawan diberi latar koral, atau kartumu yang terakhir bercahaya.
- **Tepi tangan memudar.** Kalau kartu di tangan terlalu banyak sehingga harus digeser, sisi yang masih menyimpan kartu memudar.
- **Mode kurangi gerakan.** Animasi berulang berhenti setelah satu putaran pendek (`animation-iteration-count: 1`), jadi tidak ada yang berkedip atau bergoyang terus.
- **Notifikasi singkat hilang bersama pembaruan berikutnya.** Pemberitahuan, cap, dan balon berbagi satu pola: tampil sebentar, lalu hilang setelah waktunya habis atau saat state berikutnya datang.
- **Balon petunjuk ke dek.** Kalau di giliranmu tidak ada kartu yang cocok, balon "Tak ada yang cocok, ambil di sini" menunjuk ke dek sambil bergoyang pelan. Di HP balon ada di atas dek, dan pemberitahuan yang muncul bersamaan pindah ke bawah kanan. Di laptop balon ada di kiri dek dan menunjuk ke kanan.

## Alamat per halaman

- **Tiap halaman punya alamat sendiri, tanpa server render.** `/` Beranda, `/cara-main`, `/satu-hp`, `/buat-room`, dan `/room/KODE` untuk gabung atau main online. Daftar alamat ada di satu file, `apps/web/src/lib/routes.ts`. Tautan undangan dan QR memakai `/room/KODE`, menggantikan `/?room=KODE`.
- **Tombol kembali mengikuti riwayat browser.** Kalau halaman sebelumnya dibuka dari aplikasi ini, tombol kembali di halaman sama dengan back browser. Kalau halaman dibuka langsung dari tautan, tombol kembali menuju Beranda. Alamat yang tidak dikenal diarahkan ke Beranda.
- **Match tidak bisa ditinggalkan dengan back.** Match online memakai `/room/KODE`, match satu HP memakai `/satu-hp/main`. Saat match dimulai, satu entri riwayat ditambahkan, dan back browser selama match mengembalikan pemain ke match. Keluar hanya lewat menu, supaya tidak ada match yang hilang karena salah tekan.
- **Reload tetap di match.** Di `/room/KODE`, reload menyambung lagi ke kursi yang sama. Match satu HP disimpan ke `localStorage` (`siji:local-match`) setiap ada perubahan: state engine dan kursi yang kartunya sedang terbuka. Reload di `/satu-hp/main` melanjutkan match itu, termasuk layar oper HP kalau kartu sedang tertutup. Batas waktu giliran ikut disimpan sebagai tenggat, jadi setelah reload hitung mundur melanjutkan sisa waktunya. Simpanan dihapus saat keluar dari match. Kalau simpanan tidak ada atau rusak, alamat itu menuju layar pengaturan.
- **Host produksi harus mengembalikan `index.html` untuk semua alamat itu.** Untuk Cloudflare, pakai `not_found_handling: "single-page-application"`. Dev server dan `vite preview` sudah melakukannya.

## Siap publik

- **Batas percobaan masuk per alamat IP lewat Rate Limiting binding Cloudflare.** Membuka room (setiap WebSocket yang tersambung, termasuk sambung ulang) dibatasi 30 kali per menit per alamat, dan membuat room 10 kali per menit. Dengan 28,6 juta kode, 30 tebakan per menit tidak cukup untuk menemukan room orang lain. Sambung ulang biasa jauh di bawah batas itu. Kunci yang dipakai adalah header `CF-Connecting-IP`, yang diisi Cloudflare dan tidak bisa dipalsukan klien. Batas binding ini dihitung per lokasi Cloudflare dan boleh sedikit longgar, dan itu cukup untuk tujuan ini.
- **Masuk room diperiksa di room, bukan di Worker.** Dengan begitu klien mendapat pesan `rate_limited` dan layar menjelaskan alasannya: "Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi." Klien berhenti menyambung ulang tapi tetap menyimpan token, jadi pemain masih bisa kembali ke kursinya. Membuat room yang terlalu sering mendapat HTTP 429 dan pesan yang sama di layar Buat room.
- **Judul, deskripsi, ikon, dan pratinjau tautan dari sumber yang sudah ada.** Judul dan deskripsi diambil dari `strings.ts`. Ikon tab adalah kartu koral 1, digambar dari `cardArt` saat build (`favicon.svg`). Ikon layar utama (`apple-touch-icon.png`, 180 px) dan gambar pratinjau (`og.png`, 1200 × 630) dibuat dari aplikasi yang berjalan dengan `SITE_URL=<alamat publik> pnpm --filter @siji/web site-images`. Gambar pratinjau berisi ajakan main: logo Siji, "Ayo main kartu bareng!", tiga keunggulan, tombol "Main sekarang", alamat situs, dan kipas empat kartu, semuanya dari `strings.share`, `cardSvg`, dan token warna. Judul dan deskripsi pratinjau tautan (`og:title`, `og:description`, dan versi `twitter:`) juga dari `strings.share`, sementara `<title>` tetap "Siji". Jalankan ulang kalau teks atau kartunya berubah. Pratinjau tautan butuh alamat gambar yang lengkap, jadi build untuk situs publik diberi `SITE_URL`.
- **Satu Worker untuk seluruh situs.** Worker `siji` (`apps/room/wrangler.jsonc`) menyajikan hasil build web dari `apps/web/dist` sebagai static assets, dengan `not_found_handling: "single-page-application"`. Hanya `/api/*` dan `/parties/*` yang dijalankan oleh kode Worker. Web dan room berada di satu origin seperti saat dev, jadi tidak perlu CORS atau alamat server terpisah, dan cukup satu deploy dan satu domain. `pnpm build` membangun web lebih dulu, lalu room. `pnpm release` melakukan hal yang sama lalu menjalankan `wrangler deploy`.

## Aturan lanjutan

- **Rules punya nilai bawaan di engine (`defaultRules`).** Nilainya sama dengan aturan rilis pertama. Tes, layar Buat room, dan ringkasan aturan memakai satu sumber ini.
- **"Sampai 500 poin" menjadi "Sampai target poin" dengan `pointsTarget`.** Kalau dibuat sebagai tiga panjang match terpisah, baris pilihan panjang match terlalu penuh. Target poin muncul hanya saat panjang match itu dipilih.
- **+4 di atas +2 hanya berlaku kalau Tumpuk menyala.** Di layar Buat room, tombolnya mati selama Tumpuk mati, dan aturan dikirim sebagai mati. Engine juga mengabaikannya tanpa Tumpuk, jadi tidak perlu ditolak server.
- **Tukar tangan 7-0 dengan dua pemain.** Main 7 maupun 0 menukar kedua tangan. Tanda "Siji!" ikut pindah bersama tangannya. Pertukaran tidak bisa ditangkap, karena pemain yang menerima tangan berisi satu kartu tidak lupa apa pun. Kalau 7 atau 0 adalah kartu terakhir, ronde langsung selesai tanpa pertukaran. Pemilihan lawan untuk kartu 7 baru dibutuhkan di tahap 3–4 pemain. Meja menampilkan "Tangan kalian bertukar!".
- **Ringkasan aturan di Lobi hanya menyebut pilihan yang tidak bawaan,** supaya tetap pendek.
- **Pilihan yang disimpan di perangkat diperiksa utuh dengan skema protokol.** Bidang yang belum ada di simpanan lama diisi nilai bawaan. Match satu HP yang disimpan dengan aturan lama tidak dilanjutkan, dan alamatnya menuju layar pengaturan. Belum ada room di server yang berjalan, jadi state SQLite tidak perlu dimigrasikan.

## Tiga sampai empat pemain

- **Meja memakai baris pemain di atas papan, bukan lawan di tiga sisi.** Dengan dua pemain, meja tetap seperti sebelumnya: nama lawan dan kipas kartunya. Dengan tiga atau empat pemain, pemain lain tampil berjajar mengikuti urutan duduk setelahmu. Tiap pemain punya lingkaran inisial berwarna kursi, nama, dan jumlah kartu. Panah di antara mereka menunjukkan arah giliran dan berbalik saat arah berbalik. Pemain yang sedang giliran diberi bingkai, yang tinggal satu kartu diberi latar koral, dan yang dikeluarkan ditandai "Keluar". Tata letak ini cukup untuk HP dan laptop tanpa gambar layar baru.
- **Warna kursi tetap di semua layar:** kursi 1 laut, kursi 2 koral, kursi 3 kunyit, kursi 4 plum. Semua pasangan warna teks sudah ada di tes kontras.
- **Kartu 7 dengan tiga pemain atau lebih membuka layar "Tukar tangan dengan siapa?"** berisi pemain yang masih main dan jumlah kartunya. Dengan dua pemain yang masih main, tukarnya otomatis. Kartu 0 tidak perlu memilih. Meja menyebut "Rani dan Budi bertukar tangan" atau "Semua tangan bergeser!".
- **Pemain yang keluar dari room membebaskan kursinya.** Namanya hilang dari meja dan hasil. Pemain yang dikeluarkan karena tiga kali habis waktu tetap terlihat dengan tanda "Keluar" sampai match selesai.
- **Jeda dengan 3–4 pemain:** layar jeda menyebut semua pemain yang terputus. Kalau setelah mereka dikeluarkan masih ada minimal dua pemain, tombol setelah waktu habis menjadi "Lanjut tanpa dia", bukan "Akhiri match". Server mengirim daftar kursi yang terputus (`away`) di setiap pesan state.
- **Pembuat room adalah pemain di kursi terkecil yang terisi.** Hanya dia yang melihat tombol Mulai. Pemain lain melihat "Menunggu Adit memulai". Room dua kursi tetap mulai sendiri.
- **Satu HP untuk 2–4 orang:** layar pengaturan mulai dengan dua kolom nama, dan "Tambah pemain" menambah kolom sampai empat. Kolom ketiga dan keempat bisa dihapus.
- **Hukuman +2 dan +4 menyebut pemain yang memberinya, dan pemilih warna menyebut pemain berikutnya.** Bunyi "kena" hanya untuk pemain yang harus merespons atau yang memang mengambil kartu.

## Sampai sepuluh pemain

- **Kursi maksimal 10 (30 Desember 2026),** untuk room online, LAN, Siji Host, dan satu HP. Aturannya sama dengan 3–4 pemain. Dek tetap satu, 108 kartu: dengan 10 pemain dan 7 kartu awal masih tersisa 38 kartu, tetapi dengan 10 kartu awal hanya 8. Kalau dek habis, buangan dikocok ulang, dan kalau keduanya habis, pemain mengambil sebanyak yang ada, seperti biasa.
- **Di HP, lima pemain atau lebih memakai baris pemain yang ringkas:** inisial kecil, jumlah kartu di dalam gambar kartu kecil, dan nama di bawahnya. Lebih dari empat lawan dibagi dua baris, dan panah di awal baris kedua menandai lanjutannya. Dengan 9 atau 10 pemain, satu baris berisi lima lawan dan kartu kecilnya sedikit menutupi inisial. Di laptop semuanya tetap satu baris. Tidak ada gambar layar baru.
- **Warna kursi 5 sampai 10:** hijau punggung kartu, merah muda, hijau limau, cokelat, biru muda, dan abu-abu. Pasangan warnanya ada di tes kontras.
- **Layar "Tukar tangan dengan siapa?" memakai dua kolom** kalau ada lima lawan atau lebih, supaya muat tanpa digulir.

## Main tim

- **Aturannya dijawab pemilik proyek (30 Desember 2026):** dua tim sama besar, dibagi otomatis berselang-seling, menang begitu satu anggota habis kartunya, poin hanya dari sisa kartu tim lawan, dan kartu teman tetap rahasia.
- **Teman setim tidak bisa menangkap temannya yang lupa Siji!,** karena itu hanya merugikan timnya sendiri. Tombol Tangkap tidak muncul untuknya, dan server menolaknya.
- **Saklar "Main tim" mati kalau jumlah pemainnya tidak cocok,** seperti "+4 di atas +2". Di lobi, tombol Mulai menunggu sampai pemain yang masuk berjumlah 4, 6, 8, atau 10. Kalau ada yang keluar setelah match, "Main lagi" juga menunggu, atau host mematikan Main tim di Ubah aturan.
- **Nama tim: Tim A dan Tim B.** Di meja, nama teman setim ditulis putih di atas kotak gelap, dan awal ronde menampilkan "Kamu setim dengan …". Di satu HP, layar oper HP menyebutnya juga. Layar hasil menampilkan skor per tim dan sisa kartu tim yang kalah saja.

## Peringkat

- **Dijawab pemilik proyek (30 Desember 2026):** juara 2 dan seterusnya dihitung dari poin, bukan dengan melanjutkan permainan. Match lebih dari satu ronde memakai skor match dulu, lalu sisa kartu ronde terakhir. Seri berbagi peringkat, dan main tim cukup menang dan kalah.
- **Peringkat dihitung dari skor dan sisa kartu, bukan dari aturan yang aktif,** karena host bisa mengubah aturan sebelum match berikutnya selagi layar hasil masih tampil.
- **Pemain yang bukan pemenang membaca peringkatnya di bawah judul,** misalnya "Match selesai, kamu juara 3". Kalau skor dua pemain sama, sisa poinnya ikut ditampilkan. Pemain yang meninggalkan room setelah match tidak lagi tampil, tetapi peringkat yang lain tidak bergeser. Penonton melihat daftar yang sama.

## Jujur atau Berani

- **Dijawab pemilik proyek (30 Desember 2026):** hukuman di akhir match untuk juara terakhir, pemain memilih jujur atau berani lalu mendapat kartu acak yang terlihat semua orang, boleh ganti sekali, tanpa penilaian. Namanya "Jujur atau Berani".
- **Nama di kode:** `punishment`, dengan jenis `honest` dan `brave`, sesuai batas merek di `rencana-fitur.md`.
- **60 kartu ditulis sendiri untuk semua umur:** tidak berbahaya, tidak mengeluarkan uang, dan tidak mengganggu orang di luar permainan. Isinya perlu ditinjau pemilik proyek sebelum dirilis.
- **Dua orang yang kena tidak pernah mendapat kartu yang sama** di satu match.

## Kartu jajanan pasar dan batik

- **Dipilih pemilik proyek (31 Desember 2026)** dari tiga contoh: karakter jajanan pasar di atas motif batik. Gambar ini menggantikan kartu dari `referensi/` dan gambar layar di `docs/layar/`.
- **Tiap warna tetap memakai bentuk lamanya,** jadi warna juga bisa dibedakan dari bentuk: koral tumpeng (segitiga), kunyit onde-onde (lingkaran), laut kue lapis bunga telang (kotak), plum wajik (belah ketupat). Punggung kartu bergambar klepon.
- **Tiap warna punya motif sendiri:** koral parang, kunyit kawung, laut mega mendung, plum truntum. Kartu liar memakai truntum, punggung kartu kawung. Motifnya memudar di sekitar angka supaya angka tetap mudah dibaca. Warna dasar kartu dan warna teks tidak berubah, jadi tes kontras tetap berlaku.
- **Motif digambar sebagai satu ubin SVG di latar CSS,** bukan sebagai elemen di setiap kartu, supaya browser cukup menggambarnya sekali walau ada puluhan kartu di layar.

## Tutup room

- **Tombol "Tutup room" hanya untuk host (31 Desember 2026),** di samping "Ubah aturan": di lobi dan di layar hasil setelah match selesai. Ada konfirmasi karena tidak bisa dibatalkan. Room langsung dihapus dari server, lalu semua pemain dan penonton kembali ke Beranda dengan penjelasan. Pemain lain tetap memakai tombol keluar, yang hanya mengeluarkan dirinya sendiri.

## Gaya UI warung tenda

- **Dipilih pemilik proyek (31 Desember 2026)** dari enam contoh. Semua layar memakai dinding papan, atap terpal merah putih, dan tombol seperti papan nama berpaku. Beranda punya spanduk lukis dan etalase jajanan, meja memakai taplak kotak-kotak, dek di atas tampah, dan buangan di piring enamel. Layar hasil berupa nota yang disobek dengan stempel juara. Gambar di `docs/layar/` tidak berlaku lagi untuk gaya, hanya untuk susunan.
- **Warna aktif tetap terlihat di dua tempat:** warna dinding meja dan bagian dalam piring.
- **Atap terpal ada di satu komponen di atas semua layar** (`Awning.svelte`), dan tiap layar menyisakan ruang setinggi `--awning`. Tingginya 40 px, mengecil jadi 24 px (sampai 700 px) dan 12 px (sampai 640 px) di HP pendek supaya meja tetap muat.
- **Tombol utama berwarna kunyit dengan teks gelap,** bukan gelap dengan teks putih. Warna baru ada di `tokens.css` dan di tes kontras.
- **Tautan berupa label kertas krem bertepi gelap,** bukan teks bergaris bawah, dan warna dindingnya terang. Di percobaan pertama, teks gelap di atas dinding hijau sedang lulus angka kontras tetapi terasa kurang terbaca (masukan pemilik proyek).
- **Semua teks UI ditulis ulang dengan nada santai (31 Desember 2026):** "kamu", "nggak", "bikin", "yuk". Aturan main dan langkah pemasangan tetap lengkap, hanya nadanya yang berubah. Teks baru mengikuti nada ini.
- **Tidak ada komponen datar.** Pilihan seperti papan harga: timbul, lalu tertekan, kuning, dan bercentang saat dipilih. Sakelar digeser onde-onde yang tidur (mati) menjadi klepon yang bangun (nyala). Kolom isian cekung, panel aturan berupa papan menu berbingkai kayu, dan judul halaman berupa papan nama. Tepi, bayangan bawah, dan cekungannya memakai token `--edge`, `--lift`, dan `--sunk`.
- **Balon chat menunjuk ke pengirimnya.** Di panel, ekor balon mengarah ke inisial pengirim, dan pesanmu sendiri di kanan berwarna kunyit. Di layar lain, balon pesan baru menunjuk ke tombol chat. Pesan yang isinya hanya emoji tampil besar tanpa balon (`lib/emoji.ts`). Semua gerak baru mengikuti `prefers-reduced-motion`.
- **Teks di dalam tombol selalu satu baris.** Teksnya dibuat pendek, dan e2e memeriksanya di semua layar main dengan lebar 360 px. Tombol tangkap hanya bertuliskan "Tangkap!"; nama pemainnya dibacakan pembaca layar.
- **Semua tombol bertulisan punya ikon** dari satu komponen, `Icon.svelte`: garis tebal bulat di petak 24 px, sama dengan ikon menu dan musik. Ikonnya hiasan, jadi nama tombol bagi pembaca layar tetap teksnya.
- **Judul lobi menjadi "Pesan tempat".** Ajakannya pindah ke keterangan di bawah kode room.
- **Dua bunyi baru:** denting sendok di gelas saat giliran datang, dan stempel saat match selesai. Di satu HP dentingnya tidak berbunyi, karena layar oper HP sudah memberi tahu.

## Chat

- **Dijawab pemilik proyek (30 Desember 2026):** ketik bebas dan pesan cepat, penonton tidak boleh ikut, ada chat tim yang tidak pernah sampai ke tim lawan, dan riwayat disimpan selama room hidup.
- **Saat main tim tidak ada pilihan tujuan pesan.** Semua pesan hanya ke tim sendiri, juga di layar hasil. Di lobi sebelum match pertama, tim belum terbentuk, jadi pesan dibaca semua pemain.
- **Penerima dicatat dengan token pemain, bukan nomor kursi,** supaya pemain baru yang menempati kursi bekas tidak bisa membaca pesan tim sebelumnya.
- **Riwayat dibatasi 200 pesan terakhir,** karena seluruh room ditulis ulang ke SQLite di setiap perubahan.
- **Tombol chat ada di lobi, meja, jeda, dan hasil,** di sebelah menu. Di meja dengan dua baris pemain, tombolnya di bawah menu. Pesan baru muncul sebagai balon satu baris selama 4 detik, dan jumlah yang belum dibaca tampil di tombol. Panel chat tetap terbuka saat layar berganti, dan dibuka dari atas supaya tidak tertutup keyboard HP.
- **Pesan cepat dikirim sebagai teks biasa** dari daftar di `strings.ts`.

## Suara "Siji!"

- **Tombol Siji! memutar teriakan "Siji!" yang direkam, bukan suara bawaan browser.** Suara bawaan browser (`speechSynthesis`) sudah dicoba, tapi terdengar datar, berbeda di tiap HP, dan tanpa suara bahasa Indonesia membaca "Siji" ala Inggris. Klipnya dibuat dengan AI (Magnific, model ElevenLabs v3, suara Indonesia "Rizky Pratama", diarahkan sebagai teriakan), lalu dipotong, dipadatkan, dan dikeraskan dengan ffmpeg. Hasilnya `apps/web/src/assets/siji.mp3`, sekitar 0,8 detik dan 7 KB.
- **Klip diputar langsung dari klik atau tombol S,** karena HP hanya mau memulai suara sebagai jawaban atas sentuhan. Klip dimuat di awal supaya sentuhan pertama tidak terlambat, dan ikut mati bersama pengaturan "Suara dan getar".
- **Pemain yang menekan Siji! tidak lagi mendengar nada "Siji",** supaya tidak bertumpuk dengan suaranya sendiri. Pemain lain tetap mendengar nadanya.- **Jingle menang dan kalah dibuat dengan `apps/web/scripts/music.mjs`,** sama seperti musik latar (lihat bagian Musik latar). Sebelumnya keduanya klip buatan Magnific. Diputar saat ronde atau match selesai: pemenang mendengar jingle menang, pemain lain jingle kalah. Keduanya datang bersama pembaruan state, bukan sentuhan, jadi diputar lewat konteks Web Audio yang sama dengan bunyi lain, dan didekode saat bunyi pertama dimainkan.

## Penonton

- **Penonton punya layar sendiri, "Kamu menonton", bukan meja pemain tanpa tangan.** Meja pemain dibangun di sekitar kursi pemain itu (kipas lawan, tombol, giliranmu), jadi lebih sederhana membuat layar baru. Isinya: daftar pemain dengan jumlah kartu (dan skor kalau panjang match bukan satu ronde), papan kayu dengan dek dan kartu teratas, status giliran atau jeda, lalu pemenang dan sisa kartu semua pemain saat ronde selesai. Satu-satunya tombol adalah berhenti menonton. Layar ini juga dipakai di lobi.
- **Penonton tidak perlu nama.** Mereka tidak tampil di mana pun selain sebagai jumlah.
- **Reload tetap menonton.** Perangkat yang menonton menyimpan tanda `siji:watch:KODE` di `localStorage`. Tanda dihapus saat berhenti menonton atau saat room menolak.
- **Penonton tidak mendengar bunyi game dan tidak melihat pemberitahuan singkat.** Bunyi dan pemberitahuan ditulis dari sudut pandang satu kursi.
- **Room penuh membuka layar Gabung dengan pesan "Room itu sudah penuh." dan tombol "Tonton saja",** bukan kembali ke Beranda.

## LAN offline

- **Server LAN meniru Worker, jadi web app tidak diubah.** `apps/lan` adalah server Node.js (`ws`) yang menyajikan hasil build web dan melayani `POST /api/rooms` serta WebSocket `/parties/room/KODE`, seperti Worker. Transport online di browser (PartySocket) langsung bekerja dengan alamat laptop.
- **Aturan room dipakai bersama.** Server LAN memakai fungsi murni dari `apps/room/src/room.ts` (diekspor sebagai `@siji/room/rules`), termasuk pembuat kode room. Yang berbeda hanya tempat penyimpanan: state ada di memori, dan alarm Durable Object diganti `setTimeout` untuk batas waktu giliran dan pembersihan room kosong. Mematikan server berarti semua room hilang.
- **Tanpa batas percobaan masuk.** Di jaringan lokal tidak ada orang asing yang menebak kode, jadi batas per alamat IP tidak dipasang.
- **Laptop yang membuka `localhost` dialihkan ke alamat IP-nya,** supaya tautan undangan dan QR di lobi bisa dibuka HP.
- **Alamat dan QR dicetak di terminal.** Teksnya ada di `strings.ts` (`strings.lan`), dan QR digambar dengan setengah blok memakai `qrcode-generator` yang sudah dipakai web. Kalau laptop belum tersambung ke jaringan, terminal memberi tahu dan menampilkan alamat `localhost`.
- **Tombol "Bagikan tautan" di halaman `http://` tidak melakukan apa-apa** karena browser tidak menyediakan menu bagikan maupun papan klip. Kode dan QR tetap terlihat di lobi.
- **`pnpm lan` dijalankan dengan `tsx`,** karena paket engine dan protokol diekspor sebagai TypeScript tanpa langkah build.


## Musik latar

- **Musik berupa file yang dirender sendiri dari kode.** `apps/web/scripts/music.mjs` menyintesis marimba, lonceng FM, ukulele (Karplus-Strong), electric piano, bas, drum, dan reverb tanpa dependensi, lalu ffmpeg menyimpannya ke `apps/web/src/assets/music/`. Untuk mengubah lagu, ubah skripnya lalu jalankan `pnpm --filter @siji/web music`. Hasilnya selalu sama karena acaknya memakai benih tetap.
- **Semua lagu dibuka dengan motif lima nada G C E D C ("Si-ji, Si-ji!").** Lagu menu: "Pasar Ceria", 120 bpm, 32 detik. Lagu game: "Santai Sore", 92 bpm swing, 42 detik. Ditambah jingle splash, menang, dan kalah.
- **Lagu yang diputar berulang ada dalam Ogg Opus dan MP3.** Opus bisa diulang tanpa jeda. MP3 punya jeda kecil di awal dan akhir file dari encoder, jadi hanya dipakai di browser yang tidak bisa memutar Opus. Jingle cukup MP3. Opus 64 kbps: lagu menu 345 KB, lagu game 496 KB. Lagu baru diunduh saat pertama dibutuhkan.
- **Lagu yang diputar:** lagu menu di splash (setelah jingle), Beranda, layar pengaturan, Cara main, dan lobi. Lagu game di meja, oper HP, pemilih, jeda, menonton, dan Cara main yang dibuka dari menu meja. Layar hasil tanpa musik latar. Penonton mengikuti fase room yang sama.
- **Lagu berganti dengan memudar 0,3 detik keluar dan 0,5 detik masuk,** dan selalu mulai dari awal.
- **Saat halaman tersembunyi, musik dijeda dan lanjut dari posisi yang sama** saat halaman terlihat lagi.
- **Volume musik 0,2** dari file yang dinormalkan, di bawah bunyi efek.
- **Saklar Musik di Beranda berupa tombol ikon not balok di pojok kanan atas,** dicoret saat mati. Di menu meja, saklar "Musik" ada di bawah "Suara dan getar". Keduanya memakai `siji:music` di `localStorage`, terpisah dari `siji:sound`. Jingle splash ikut saklar Musik. Jingle menang dan kalah ikut saklar Suara.
- **Splash memakai kartu koral 1, sama dengan ikon situs, dan judul Siji.** Tombolnya langsung mendapat fokus, jadi Enter juga bisa. Setelah diketuk, tombol meredup sampai jingle selesai (sekitar 3,3 detik), lalu Beranda muncul. Kalau musik mati, Beranda langsung muncul. Splash hanya muncul sekali per browser: tanda `siji:splash` di `localStorage` mencegahnya muncul lagi, sampai data situs dihapus. Musik menu tetap mulai di ketukan pertama di mana pun.
- **Splash beranimasi mengikuti jingle.** Saat muncul: kartu koral jatuh dan memantul, kartu laut dan plum mengipas di belakangnya, huruf "Siji" muncul satu per satu, lalu tombol naik dan berdenyut pelan. Sinar matahari berputar pelan di belakang logo, dan kartu koral melayang naik turun. Saat diketuk: tiap huruf melompat bersama empat nada motif (170 ms per nada), lalu pada akor besar (730 ms) kartu koral berputar, konfeti tersebar, kipas melebar, dan sinar membesar. Dengan `prefers-reduced-motion`, semua langsung tampil di posisi akhirnya.

## Beranda yang hidup

- **Beranda dibuat lebih hidup tanpa mengubah susunan atau teksnya.** Saat muncul: tiga kartu dibagikan satu per satu dan memantul, huruf "Siji" muncul bergantian, lalu tagline, tombol, dan saklar musik naik. Setelah itu: kartu melayang naik turun dengan irama berbeda, judul bergelombang kecil setiap 6 detik, kilau menyapu tombol "Buat room" setiap 5 detik, dan bentuk-bentuk kecil (lingkaran, kotak, segitiga) berwarna koral, laut, plum, dan putih naik pelan di latar. Sinar matahari seperti di splash berputar pelan di belakang kartu, di bawah teks, dan melebar melewati kolom di layar lebar.
- **Kartu dekorasi melompat dan berputar saat disentuh.** Ini hanya hiasan: kartunya tetap tersembunyi dari pembaca layar dan bukan aksi, jadi tidak perlu keyboard.
- **Dengan `prefers-reduced-motion`, semua langsung tampil di posisi akhirnya** dan tidak ada gerakan berulang.
- **Beranda menyebut pembuatnya: "Dibuat oleh Mohamad Adithya",** sebagai footer kecil di tengah dasar halaman, terpisah dari tombol. Di layar lebar, footer melintang di bawah kedua kolom. Warnanya tinta biasa, karena `--ink-muted` di atas kunyit tidak lulus kontras 4,5:1. Teksnya berupa teks biasa tanpa tautan.

## Inti room untuk LAN dan Android

- **Inti room ada di `apps/lan/src/host.ts`, tanpa `ws`, `http`, timer, jam, atau `crypto`.** Masukannya: `create`, `open`, `receive`, `close`, dan `alarm`, masing-masing membawa `now`. Keluarannya daftar perintah `send`, `close`, dan `alarm` (waktu alarm baru, atau `null` untuk membatalkan). `server.ts` hanya menjalankan perintah itu.
- **Sambungan dikenali dengan nomor dari adapter,** dan inti mencatat room tiap sambungan, jadi `receive` dan `close` cukup membawa nomornya.
- **Nilai acak diberikan adapter di setiap peristiwa:** kode room dan seed saat `create`, serta token baru di setiap `receive`. Token itu hanya dipakai kalau pesannya mendudukkan pemain baru. Kode room yang bentrok ditolak, jadi adapter mengulang dengan kode lain lewat `has`. Inti tidak memakai PRNG sendiri, karena token dari PRNG biasa bisa ditebak dari kode room yang terlihat.
- **`join` di `room.ts` menerima token dari luar sebagai argumen opsional.** Worker tetap memakai bawaannya dari `crypto`.
- **Bundel untuk sandbox dibuat esbuild dari `apps/lan/src/sandbox.ts`** menjadi satu skrip IIFE (sekitar 24 KB, 8 KB gzip). Skrip itu memasang `sijiHost.dispatch(peristiwa)`, yang menerima objek peristiwa dan mengembalikan hasilnya sebagai teks JSON. JSON adalah ekspresi JavaScript yang sah, jadi aplikasi cukup menjalankan `sijiHost.dispatch(<json>)`.
- **Tes bundel memakai konteks `node:vm` kosong,** yang seperti sandbox tidak punya `crypto`, timer, atau API Node. `Date.now` dan `Math.random` dibuat melempar error, jadi bundel terbukti hanya memakai nilai dari peristiwa. Tes membuat bundel di memori, jadi tidak bergantung pada file `dist` yang mungkin sudah lama.

## Siji Host (aplikasi Android)

- **Aplikasi dibangun tanpa Gradle,** lewat `apps/android/build.sh` yang langsung memanggil `aapt2`, `javac`, R8, `zipalign`, dan `apksigner`. Satu-satunya pustaka adalah NanoHTTPD 2.3.1, yang diunduh dari Maven Central dan dicek SHA-256. `pnpm android` menandatangani APK dengan kunci debug Android untuk pengembangan. `pnpm android:release` memakai kunci rilis (RSA 4096, berlaku 10.000 hari) di `~/.android/siji-release.jks`. Sandinya acak dan disimpan di Keychain macOS dengan nama layanan `siji-release`, tidak pernah ada di repo atau di argumen perintah. Kunci dan sandinya harus dicadangkan di luar laptop, karena pembaruan yang ditandatangani kunci lain tidak bisa dipasang di atas aplikasi lama. Versi APK (`versionCode`, `versionName`) ditulis di `apps/android/build.sh` dan dinaikkan untuk setiap APK yang dibagikan. APK debug dan APK rilis tidak bisa saling menimpa di satu HP, jadi HP uji harus menghapus versi lainnya dulu.
- **Rilis Siji Host lewat GitHub Actions, dipicu tag.** Push tag `v<versionName>` menjalankan `.github/workflows/release-android.yml`: workflow menolak tag yang tidak sama dengan `versionName` di `apps/android/build.sh`, membangun APK rilis, lalu membuat GitHub Release berisi `siji-host-<versi>.apk` dengan catatan rilis otomatis. Kunci rilis dan sandinya disimpan sebagai secret repo (`SIJI_KEYSTORE_BASE64`, `SIJI_KEY_PASS`). File kunci hanya ada di folder sementara runner selama build. `build.sh` mengambil sandi dari `SIJI_KEY_PASS` kalau ada, kalau tidak dari Keychain macOS. Situs web tidak ikut dirilis di sini, tetap lewat `pnpm release`.
- **Aplikasi hanya mengirim byte acak dari `SecureRandom`:** 64 byte saat membuat room, 16 byte di setiap pesan. Kode room, seed, dan token dibentuk di bundel (`sandbox.ts`), jadi formatnya tetap satu sumber di TypeScript.
- **Layar aplikasi adalah halaman `/host` dari web app,** dibuka di `WebView` aplikasi. `main.ts` memasang `Host.svelte`, bukan App, untuk alamat itu. Tombolnya membuka alamat yang ditangkap aplikasi: alamat game dibuka di browser, `siji-host:copy` menyalin alamat lewat clipboard Android (halaman `http://` tidak punya clipboard), dan `siji-host:stop` mematikan server lalu menutup aplikasi. Warna tema aplikasi (kunyit) dibuat dari `tokens.css` saat build, supaya aplikasi tidak pernah berkedip putih. Server langsung dinyalakan saat aplikasi dibuka. Kalau gagal, aplikasi menampilkan pesan lalu menutup.
- **Room bertahan saat renderer WebView mati.** MIUI membunuh renderer `WebView` saat Siji Host digeser dari daftar Terbaru (`SwipeUpClean`), walau aplikasinya punya foreground service. `RENDERER_PRIORITY_IMPORTANT` tidak mencegahnya. Jadi kedua `WebView` menangani `onRenderProcessGone`, supaya Android tidak ikut mematikan aplikasi, lalu server mulai ulang dengan engine baru. Supaya room tidak hilang, inti room mengirim perintah `save` berisi state room setiap kali room berubah, sebelum pesan apa pun dikirim (`null` saat room ditutup). Aplikasi menyimpannya di memori proses aplikasi, lalu mengirim `restore` ke engine baru. Pemain tersambung lagi ke kursinya lewat token di browser. Server LAN Node mengabaikan `save`. Mematikan server tetap menghapus semua room. Layar aplikasi dibuat ulang kalau masih terbuka.
- **Port tetap 3000.** Kalau terpakai, aplikasi menampilkan pesan gagal dan menutup.
- **Tombol kembali di meja membuka Menu, dan menutupnya lagi.** Ini berlaku di semua browser. Di match online, Menu tidak menghentikan batas waktu giliran.
- **Tombol "Bagikan tautan" dan "Kirim ulang tautan" disembunyikan kalau browser tidak punya share maupun clipboard,** yaitu di halaman `http://` mode LAN dan Siji Host.
- **Hotspot lokal dinyalakan dari layar Siji Host, bukan otomatis.** Kalau HP host belum tersambung ke Wi-Fi, kartu alamat punya tombol "Nyalakan hotspot" (`siji-host:hotspot`). Selama HP host tersambung ke Wi-Fi, tombol itu disembunyikan. Aplikasi membaca alamat Wi-Fi dari `ConnectivityManager`, bukan dari daftar antarmuka, supaya alamat data seluler (sering `10.x`) tidak terpakai. Halaman dibuka ulang begitu Wi-Fi tersambung atau terputus. Aplikasi meminta izin perangkat sekitar (Android 13 ke atas) atau lokasi (Android 8–12) saat tombol itu ditekan, bukan saat dibuka, jadi yang sudah satu Wi-Fi tidak ditanya izin. Selama hotspot menyala, layar menampilkan dua langkah bernomor: QR Wi-Fi beserta nama dan sandi yang ditulis besar, lalu QR alamat Siji. Tombol "Pakai Wi-Fi yang sudah ada" (`siji-host:wifi`) mematikan hotspot.
- **Aplikasi memberi tahu halaman lewat alamatnya:** saat hotspot menyala, `/host` dibuka ulang di alamat hotspot dengan `?wifi=<nama>&password=<sandi>&security=<WPA|SAE>`, dan halaman menyusun teks QR Wi-Fi (`wifiQrText`). Alamat hotspot adalah alamat IPv4 privat yang baru muncul setelah hotspot menyala, karena nama antarmukanya berbeda di tiap merek. Hotspot ikut mati bersama server.

## Perbaikan dari uji Siji Host

- **Pesan room yang tidak ditemukan menjelaskan sebabnya:** room tidak ada atau sudah ditutup, karena kosong 30 menit atau servernya mati.
- **Karakter di kanan layar Hasil diposisikan dari tepi kanan,** jadi di layar yang lebih lebar dari 390 px tidak menimpa judul.
- **Halaman tidak pernah putih saat dibuka:** `index.html` memberi latar kunyit sebelum stylesheet tiba, dan `global.css` mempertahankannya sampai app terpasang.
- **Setelah room dibuat, layar Buat room tetap tampil sampai server menjawab,** dengan tombol dalam keadaan sibuk. Setelah itu cukup satu geseran ke Ajak teman, tanpa layar kosong di tengah. Layar isi nama juga begitu.
- **Layar main selalu setinggi HP, tanpa scroll untuk mencapai tombol.** Meja, Kena +2/+4, pemilih warna, pilih tukar kartu, oper HP, dan Lawan terputus tingginya tepat `100dvh`. Tiap layar punya satu bagian gambar (papan meja, kartu besar, karakter) yang mengecil mengikuti sisa tinggi lewat `fitHeight` (`apps/web/src/lib/fit.ts`), sampai batas minimumnya. Di HP lebih pendek dari 640 px, kartu di tangan ikut mengecil sampai lebar 60 px di 540 px, dengan tumpukan yang dihitung ulang supaya tiap kartu tetap terlihat 44 px. Tombol selalu berukuran penuh. Di pemilih warna, karakter mengecil bersama tombol warnanya, sementara label dan jarak tepinya tetap, dan di layar pendek jaraknya dirapatkan serta pratinjau "Sisa kartumu" diperkecil. Kalau HP lebih pendek dari 540 px, layar memanjang dan bisa di-scroll, daripada isinya mepet atau terpotong. Begitu juga Kena +2/+4 dengan lebih dari tiga pilihan (beberapa kartu bisa ditumpuk) di HP terpendek. Layar Hasil, lobi, dan menonton tetap halaman biasa yang boleh di-scroll. Tes e2e memeriksa tinggi 540, 600, dan 700 px: halaman tidak bisa di-scroll, tidak ada tombol yang terpotong, dan tidak ada isi yang keluar dari tombolnya.
- **Kontrol yang berubah keadaan sekarang beranimasi:** tombol geser (kenop meluncur dengan sedikit pantulan), tombol pilihan (warna memudar dan menyusut sedikit saat ditekan), aturan lanjutan (membuka perlahan di browser yang mendukung `::details-content`), garis coret di ikon musik Beranda, dan kursi lobi yang baru terisi (muncul membesar). Semuanya ikut `prefers-reduced-motion`.
- **Kartu bisa ditarik ke meja,** selain diketuk dua kali. Kartu yang bisa dimainkan mengikuti jari begitu digeser lebih dari 10 px ke atas, dan tumpukan buang sedikit membesar saat kartu sudah di atas meja. Kalau dilepas di atas meja (24 px di atas baris tangan), kartu langsung dimainkan; kartu Liar membuka pemilih warna seperti biasa. Kalau dilepas lebih rendah, kartu meluncur kembali ke tangan. Geseran ke samping tetap menggulir tangan. Ketukan dan keyboard tidak berubah.
- **Semua area yang bisa digulir memakai satu komponen, `ScrollFade`,** yang memudarkan sisi yang masih menyembunyikan isi, mendatar atau tegak. Dipakai di tangan pemain, sisa kartu di layar Hasil, kartu di pemilih warna, dan menu meja (yang bisa melebihi tinggi layar saat HP dimiringkan). Halaman yang lebih panjang dari layar tetap digulir oleh browser seperti biasa.
- **Layar Siji Host menampilkan room aktif:** kode tiap room, keadaannya (menunggu pemain, sedang main, dijeda, selesai), kursi yang terisi, nama pemain beserta siapa yang terputus, dan jumlah penonton. Halaman meminta daftar ke `GET /api/host/rooms` tiap 2 detik. Server hanya menjawab permintaan dari HP itu sendiri, karena kode room cukup untuk ikut masuk. Room yang sudah berjalan punya tombol Tonton, yang membuka `/room/<kode>/tonton` di browser sebagai penonton. Pemain yang punya kursi di room itu tetap masuk ke kursinya.
- **Halaman unduh Siji Host di `/unduh`,** dibuka dari tautan "Siji Host" di Beranda. Isinya tombol Unduh APK, syarat (Android 8 ke atas, sekitar 5 MB), cara memasang dari sumber tidak dikenal, dan cara main. APK diambil dari GitHub Release terbaru di `releases/latest/download/siji-host.apk`, jadi repo dibuat public (dijawab 30 Desember 2026). Workflow rilis melampirkan APK dua kali: `siji-host-<versi>.apk` dan nama tetap `siji-host.apk` untuk tautan itu. Di mode LAN dan Siji Host, tautan unduh butuh internet.
- **Siji Host memperbarui dirinya sendiri.** Setiap kali dibuka, aplikasi bertanya sekali ke GitHub API (`releases/latest`) dan membandingkan `tag_name` dengan `versionName` yang terpasang, angka demi angka. Kalau ada versi lebih baru, `/host` dibuka ulang dengan `?update=<versi>` dan menampilkan kartu "Siji Host <versi> sudah ada" dengan tombol Perbarui (`siji-host:update`). Aplikasi mengunduh `siji-host.apk` lewat `DownloadManager` ke folder file aplikasi (tanpa izin penyimpanan), lalu membuka penginstal Android. Android meminta izin pasang dari Siji Host sekali (`REQUEST_INSTALL_PACKAGES`). Tanpa internet, misalnya di hotspot lokal, pemeriksaan gagal diam-diam dan tidak ada yang ditawarkan. Memasang pembaruan menutup room yang sedang jalan, dan layar menyebutnya. Versi 1.0 belum punya updater, jadi 1.1 dipasang manual sekali. Versi yang terpasang dikirim lewat `?version=<versi>` dan ditulis kecil di bawah tombol Matikan server.
- **Lisensi pindah dari MIT ke AGPL-3.0 (30 Desember 2026).** Siapa pun yang membagikan versi ubahan, atau menjalankannya sebagai situs atau server untuk orang lain, wajib membuka kodenya dengan lisensi yang sama. Salinan yang diambil saat repo masih MIT tetap MIT. Nama "Siji" dan logonya tidak ikut dilisensikan, jadi versi ubahan harus memakai nama lain. Lisensi pihak ketiga (NanoHTTPD BSD-3-Clause, font OFL, paket npm MIT dan ISC) dicatat di `THIRD_PARTY_NOTICES.md`, dan `LICENSE` serta file itu ikut masuk ke `assets/` APK Siji Host.
- **Situs publik di `https://siji.click` (1 Januari 2027),** di-deploy dengan `SITE_URL=https://siji.click pnpm release`. Domain terdaftar di Hostinger, DNS di Cloudflare, dan dipasang sebagai Custom Domain di `apps/room/wrangler.jsonc`. Alamat ini juga homepage repo GitHub dan tautan "Play now" di README. Alamat pertama, `https://siji.mohamadadithya.workers.dev` (30 Desember 2026), tetap hidup tanpa pengalihan, karena nama pemain, match tersimpan, dan token room ada di `localStorage` alamat itu.
- **Host bisa mengubah aturan di lobi dan setelah match (dijawab 30 Desember 2026).** Host adalah pemain pertama yang duduk, sama dengan yang menekan Mulai main. Kalau dia keluar dari lobi, pemain berikutnya yang menjadi host. Yang bisa diubah: panjang match, target poin, aturan rumah, aturan lanjutan, dan batas waktu. Jumlah kursi tetap. Host menekan "Ubah aturan" di lobi, atau di layar Hasil setelah match selesai, lalu menyimpan di layar Ubah aturan, yang memakai kontrol yang sama dengan Buat room (`RulesForm.svelte`). Klien mengirim `rules`, server memeriksa host, lalu engine menerapkan `setRules` hanya di fase `lobby` dan `matchOver`, dengan peristiwa `rulesChanged`. Semua pemain melihat ringkasan aturan baru di lobi, atau "Aturan match berikutnya" di layar Hasil. Server mengirim `host` di setiap `state`, jadi klien tidak menebak siapa host. Mode satu HP tidak ikut, karena aturannya dipilih tepat sebelum main dan tidak punya host. Di room dua kursi, lobi hanya sebentar karena match mulai sendiri, jadi aturan biasanya diubah setelah match.
- **Tombol musik di Beranda tampil "mute" selama browser belum mengizinkan suara,** seperti video yang diputar tanpa suara di media sosial. Browser memblokir suara setelah setiap muat ulang sampai ada ketukan atau tombol keyboard. Selama itu, ikon musik dicoret dan berdenyut pelan (diam kalau `prefers-reduced-motion`), dan labelnya "Musik, ketuk untuk menyalakan suara". Ketukan pertama di mana saja menyalakan musik. Kalau ketukan itu tepat di tombol musik, musik tidak ikut dimatikan. Kalau browser sudah mengizinkan suara sejak dimuat (situs yang sering dibuka atau aplikasi yang dipasang), `AudioContext` langsung berstatus `running` dan musik mulai tanpa menunggu. Pilihan musik mati tetap diingat seperti sebelumnya.
- **Setiap kartu yang diambil terbang dari dek ke pengambilnya (P9, 31 Desember 2026).** Berlaku untuk ambil biasa, +2, +4, dan hukuman lupa Siji. Kartu sendiri terbuka di jalan dan mendarat di tempatnya di tangan. Kartu lawan tetap tertutup: dengan satu lawan mendarat di kipas kartunya, dengan lebih banyak lawan mendarat di inisialnya. Tempatnya menunggu kosong sampai kartunya tiba, tetapi kartu itu sudah bisa ditekan. Setelah layar Kena +2/+4, kartu baru terbang begitu meja selesai terbuka (320 ms). Kalau +2 atau +4 langsung membuat lawan mengambil, kartu yang dimainkan mendarat dulu (280 ms). Kartu terbang digambar di lapisan sendiri di atas meja (`DrawnCards.svelte`), karena area tangan memotong apa pun yang keluar darinya. Dengan `prefers-reduced-motion`, tidak ada kartu terbang; kartu baru hanya memudar singkat. Layar penonton belum ikut.
- **Mode satu HP menahan layar 120 ms lebih lama untuk tiap kartu setelah yang pertama,** di atas 700 ms yang biasa, supaya semua kartu +2 dan +4 sempat mendarat sebelum layar oper muncul.
- **Tangan bergulir sendiri ke kartu yang bisa dimainkan (P10, 31 Desember 2026).** Ini hanya terjadi kalau tidak satu pun kartu yang bisa dimainkan terlihat utuh. Tujuannya kartu terdekat, digeser secukupnya sampai lepas dari sisi yang memudar, selama 220 ms. Kalau meja baru terbuka, tangan langsung tampil di posisi itu. Kalau salah satunya sudah terlihat, tangan diam, supaya kartu tidak bergerak di bawah jari. Tangan hanya bergulir saat daftar kartu yang bisa dimainkan berubah, jadi geseran pemain sendiri tidak ditarik balik. Kartu yang baru diambil dan bisa dimainkan mendarat di posisi setelah tangan bergulir. Kartu yang dipilih dengan panah keyboard juga digulir sampai lepas dari sisi yang memudar. Dengan `prefers-reduced-motion`, tangan langsung pindah tanpa meluncur.
- **Durasi permainan hanya untuk match satu ronde (P8, 31 Desember 2026).** "Menang 2x" dan "Target poin" sudah punya cara selesai sendiri. Bawaannya bebas. Poin kartu yang baru (+2 40, liar 50, liar +4 60) dipakai di semua mode, supaya pemain cukup hafal satu daftar, jadi match target poin sedikit lebih cepat selesai. Poin terkecil yang menang, karena searah dengan tujuan game: menghabiskan kartu.
- **Jam match tampil di tepi meja,** dan berubah kuning di 30 detik terakhir. Setelah habis, tulisannya "Waktu habis!" sampai match selesai. Layar Hasil menampilkan sisa kartu semua pemain, termasuk pemenang, karena itulah yang menentukan hasilnya.
- **Match satu HP yang tersimpan sebelum aturan durasi ada tidak bisa dilanjutkan,** seperti setiap kali aturan bertambah. Room online yang sedang berjalan tetap lanjut, tanpa durasi.
- **"Lanjut tanpa dia" langsung melanjutkan match.** Sebelumnya, di room tiga pemain atau lebih, match tetap terjeda sampai ada yang tersambung atau terputus lagi.
- **Notifikasi Siji Host punya tombol "Matikan server" (P11, 31 Desember 2026),** dengan teks yang sama seperti tombol di layarnya, dan sama-sama tanpa konfirmasi. Kalau layar Siji Host sedang terbuka di belakang notifikasi, layarnya ikut tertutup. Kalau layarnya ada di latar belakang, membukanya lagi menyalakan server lagi, seperti membuka aplikasi dari awal. Room yang sedang berjalan ikut hilang saat server dimatikan.
- **Ikon Siji Host adalah tumpeng di warung bertenda (P12, 31 Desember 2026),** supaya beda dari ikon web yang berupa kartu. Bentuknya ikon adaptif, jadi tiap HP memotongnya sesuai bentuknya sendiri, dan ada versi satu warna untuk ikon bertema di Android 13 ke atas. Tumpengnya dibuat dari `snacks.ts` saat build (`apps/android/resources.ts`), dan warnanya dari `tokens.css`. Versi satu warna digambar terpisah karena harus lebih sederhana.

## Siji Numpuk

- **Game menara balok dibatalkan (31 Desember 2026),** karena kurang seru kalau bukan benda fisik. Kodenya dikeluarkan sebelum pernah dirilis dan tersimpan di commit `deb6d38`.

## Siji WANI!

Dijawab pemilik proyek, 31 Desember 2026. Rancangan lengkapnya di `rencana-fitur.md`.

- **Tantangannya aksi nyata, dinilai pemain lain** dengan suara terbanyak. Tantangan yang dinilai game ditolak karena kurang lucu.
- **Dipicu 4 kartu liar WANI! baru di dek,** yang menantang pemain berikutnya.
- **Menyerah ambil 2, gagal ambil 4, berhasil membuang 1 kartu pilihan,** supaya ada alasan untuk nekat maupun menyerah.
- **Minimal tiga orang, dan kalau yang main cuma dua, orang ketiga jadi juri khusus (3 Januari 2027).** Diminta pemilik proyek. Sebelumnya berdua juga bisa dan penantangnya yang menilai. Tanpa juri, kartu WANI! menjadi kartu liar biasa. Kumpulan 20 tantangan satu lawan satu tetap dipakai untuk dua pemain.
- **Tantangan yang kehilangan juri dibatalkan,** dan yang ditantang mendapat giliran biasa. Dengan begitu aturannya sama dengan kartu WANI! tanpa juri, dan tidak ada hadiah gratis.
- **Juri yang terputus saat menilai tidak membatalkan tantangan.** Waktu juri tetap berjalan, dan kalau habis, tantangannya dianggap berhasil seperti biasa.
- **Tantangan rombongan ditambahkan ke undian biasa,** bukan menggantikannya, karena makin banyak pemain makin sering kartu WANI! keluar. Batasnya enam pemain yang masih main.
- **Ada pilihan jarak jauh,** yang hanya mengundi tantangan kata-kata untuk dikerjakan lewat chat. Suara dan video di dalam Siji ditolak: pekerjaannya besar, dan browser tidak memberi akses mikrofon dan kamera di alamat `http://` milik LAN dan Siji Host.
- **Juri yang keluar bisa langsung memutuskan hasil,** karena jumlah juri dihitung ulang. Saat match dijeda, penghitungannya menunggu sampai match lanjut.
- **Di satu HP, satu jawaban berlaku untuk semua juri.** Semua orang duduk bersama, jadi mereka sepakat dulu lalu menekan sekali.
- **Tokoh kartu WANI! adalah lemper berikat kepala,** sejalan dengan jajanan pasar di kartu lain.
- **Satu layar untuk seluruh tantangan** (`Dare.svelte`), dengan isi sesuai peran. Menu, chat, tombol "Siji!", dan "Tangkap!" tetap ada di sana, karena tantangan bisa berlangsung lama.
- **Di satu HP, kartu hadiah tertutup sampai pemiliknya menekan "Lihat kartuku",** karena HP baru saja dilihat semua juri. Kalau gagal, hasilnya tampil 2,5 detik tanpa kartu, lalu HP dioper.
- **Tombol suara mengabaikan ketukan setengah detik pertama,** karena letaknya menggantikan tombol "Wani!".
- **Waktu juri bisa dipilih: 30 detik, 1 menit (bawaan), 2 menit, atau 3 menit.** Pilihannya muncul kalau kartu WANI! menyala. Tidak ada pilihan tanpa batas, supaya juri yang diam tidak menahan match.
- **Pilihan 18+ hanya ada kalau kartu WANI! menyala (31 Desember 2026),** dan letaknya tepat di bawah pilihan WANI!. Kalau WANI! dimatikan, 18+ ikut mati dan umur ditanya lagi saat dinyalakan ulang. Room 18+ yang sudah dibuat tetap 18+ walau host mematikan WANI! di antara match, karena jenis room tidak boleh berubah.
- **Pilihan 18+ tidak diingat** setelah halaman dimuat ulang, supaya orang berikutnya yang memakai HP itu ditanya lagi.
- **Tulisan di dinding memakai `--on-wall`,** dan benda berwarna terang di atasnya menyebut warna tintanya sendiri, supaya terbaca di siang maupun malam.
- **Gambar kartu malam memakai tubuh tokoh yang sama** ditambah aksesori di `snacks.ts`, bukan tokoh baru. Ikon situs dan aplikasi tetap versi siang.

## Siji Ngitung

Rancangan dan keputusan pemilik proyek ada di `rencana-fitur.md`, bagian "Game baru: Siji Ngitung".

- **Satu engine untuk dua game,** dipilih lewat aturan `game`. Aksi milik game lain ditolak dengan `illegal_action`, dan kartu WANI! selalu mati di Siji Ngitung.
- **Sesudah mengambil, semua kartu di tangan boleh dicocokkan,** bukan hanya kartu yang baru diambil.
- **Dek selalu disusun baru saat match dimulai,** karena host bisa berganti game di antara match.
- **Match satu HP yang tersimpan sebelum aturan `game` ada tidak bisa dilanjutkan,** seperti setiap kali aturan bertambah. Room online yang sedang berjalan tetap lanjut sebagai Siji.
- **Gambar kartu dipilih pemilik proyek (31 Desember 2026)** dari tiga contoh Loro dan tiga contoh Bebas. Loro bergambar dua cenil belang yang berdua memakai keempat warna. Bebas bergambar tokoh warnanya bersama sempoa sepuluh biji, dengan tulisan "1-10". Bentuk tokohnya tetap, supaya warnanya bisa dikenali dari bentuk. Di malam hari kedua cenil saling menggoda.
- **Meja Siji Ngitung punya layar sendiri** (`CountingTable.svelte`). Kepala meja, taplak, kabar singkat, status, tangan, dan tombolnya komponen yang sama dengan meja Siji. Tampilan meja Siji tidak berubah.
- **Urutannya kartu tangan dulu, lalu kartu etalase.** Ketukan kedua pada kartu yang sama membatalkan pilihan, karena satu kartu bisa cocok dengan beberapa kartu etalase. Saat menaruh, ketukan kedua langsung menaruhnya, seperti memainkan kartu di Siji.
- **Etalase menghitung ukurannya dari ruang yang ada,** paling banyak tiga kartu sebaris. Di HP yang sangat pendek empat sampai enam kartu berjajar satu baris supaya area sentuhnya tetap 44 px.
- **Kartu lawan tidak dikipas di meja ini,** juga saat berdua. Tempatnya dipakai etalase, dan jumlah kartunya tetap tertulis.
- **Kartu belum bisa diseret di Siji Ngitung,** karena satu kecocokan bisa memakai dua kartu.
- **Tombol "Selesai" mengabaikan ketukan selama setengah detik pertama,** supaya ketukan ganda di "Ambil kartu" tidak mengakhiri giliran.
- **Untuk dua pemain, target poin Siji Ngitung hanya 200.** Rata-rata satu ronde hanya bernilai 17 poin.
- **Bunyi mencocokkan adalah tepuk kartu dan dua ketukan biji sempoa,** dibuat dengan Web Audio seperti bunyi lain. Getar 30 ms dan nada turun hanya untuk pemain yang kena ambil 1.
- **Kartu yang diambil terbang dari dek di kedua meja lewat kode yang sama** (`lib/flights.svelte.ts`).
- **Letak kartu yang meninggalkan etalase dicatat sendiri** di `Shelf.svelte`, karena Svelte mengukurnya setelah kartu baru masuk sehingga kartunya meloncat.
- **Cara main dibuka dengan contoh match yang bergerak, bukan file video.** Kartunya memakai komponen yang sama dengan meja, jadi tetap tajam, ikut berubah kalau gambar kartu berubah, dan jalan tanpa internet. Adegannya ada di `apps/web/src/lib/demos.ts`, satu kalimat per adegan di `strings.ts`. Contoh diputar sekali, bisa dijeda, dimundurkan, dan diulang. Dengan `prefers-reduced-motion` contoh tidak berputar sendiri.
- **Cara main punya dua isi, bukan satu halaman panjang.** Di dalam match hanya tampil isi game yang sedang dimainkan.
- **Tiap game punya logo sendiri (31 Desember 2026),** digambar di `apps/web/src/cards/logos.ts` di atas piring enamel yang sama. Siji memakai dua kartu dan tumpeng seperti ikon aplikasi, Siji Ngitung memakai sempoa berwajah dan tanda tambah. Logonya tampil di pilihan game saat membuat match dan di Cara main. Ikon aplikasi dan situs tetap satu.
- **Cara main dibaca berurutan di semua ukuran layar.** Di layar lebar bagian 1 dan 2 di kolom kiri, 3 dan 4 di kolom kanan, lalu 5 dan 6 selebar halaman. Di HP tiap aturan rumah terlipat dan dibuka dengan ketukan, karena semuanya sekaligus terlalu panjang. Di layar lebar semuanya langsung terbuka dalam tiga kolom yang sama panjang, dan teksnya boleh berlanjut ke kolom berikutnya supaya tidak ada ruang kosong.

## Siji Nolak

Rancangan dan keputusan pemilik proyek ada di `rencana-fitur.md`, bagian "Game baru: Siji Nolak".

- **Kartu yang diambil disimpan di `taken`, bukan `hands`,** karena terbuka untuk semua. `hands` selalu kosong di game ini, jadi aturan kerahasiaannya tidak punya pengecualian baru.
- **Kartu yang disisihkan ada di `aside`,** tidak pernah dikirim ke siapa pun, juga setelah ronde selesai.
- **Kartu pemain yang keluar ikut disisihkan,** tidak kembali ke dek, supaya panjang ronde tidak berubah.
- **Kalau waktu match habis, yang paling tidak kenyang menang** begitu giliran itu selesai. Pilihannya belum ditampilkan di layar.
- **Nilai kemenangan ronde adalah jumlah selisih kenyang pemenang dengan tiap lawan.** Hanya dipakai di layar Hasil, karena target poin tidak ditawarkan di game ini.
- **Aturan yang ditawarkan hanya panjang match (satu ronde atau menang 2x), batas waktu mikir, dan "Jujur atau Berani".** Aturan lain tidak berlaku di game ini atau belum dirancang untuknya, seperti main tim.
- **Akibat tiap piring dihitungkan di layar.** Kartu urut sewarna mudah salah hitung, dan simulasi menunjukkan pemula sering kalah karena itu.

## Lawan bot

Rancangan dan keputusan pemilik proyek ada di `rencana-fitur.md`, bagian "Lawan bot".

- **Tingkat bot tertulis di menu meja dan di Hasil,** tidak di meja langsung, karena kepala meja di layar 360 px sudah penuh.
- **Bot yang lupa "Siji!" memberi waktu 3 detik** sebelum bot berikutnya bergerak, supaya pemain sempat menekan "Tangkap!".
- **Bot Jago menantang +4 di 30% kesempatan.** Ia tidak tahu apakah lawannya bohong, dan kalau tidak pernah menantang, pemain bisa selalu bohong.
- **Bobot Jago di Siji Nolak dicari lewat duel antar-bot,** satu set untuk berdua dan satu untuk bertiga ke atas.
- **Empat pilihan di bawah Beranda dijadikan satu baris** dengan huruf 14 px, supaya "Lawan bot" muat tanpa baris baru.

## Siji-do

Rancangan dan keputusan pemilik proyek ada di `rencana-fitur.md`, bagian "Game baru: Siji-do".

- **Benteng hanya kebal, tidak menghalangi jalan.** Lawan boleh melewatinya dan berhenti di petaknya. Benteng yang menutup jalan akan menambah giliran yang tidak bisa jalan.
- **Benteng tidak melindungi pion pemain lain di petak yang sama,** dan berakhir begitu pionnya tinggal satu.
- **Tembok benteng tidak digambar di petak aman,** karena di sana semua pion sudah aman.
- **"Siji!" tidak bisa dipakai pada dadu yang sudah 1,** supaya tidak terbuang. Tidak bisa juga kalau angka 1 membuat pemain itu tidak punya langkah.
- **Satu langkah memberi paling banyak satu lemparan tambahan,** walau angkanya 6 sekaligus menggusur. Angka 6 yang diubah "Siji!" menjadi 1 tidak memberi lemparan tambahan, kecuali langkahnya menggusur atau memulangkan pion.
- **Angka 6 ketiga berturut-turut hangus, langkah dari dua angka 6 sebelumnya tetap berlaku.** Hitungannya kembali ke nol setelah angka lain atau saat giliran pindah.
- **Pemain yang keluar membawa pergi pionnya,** tetapi petak startnya tetap aman.
- **Kalau durasi match habis,** yang pion pulangnya terbanyak menang begitu giliran itu selesai, lalu yang sisa langkahnya paling sedikit. Pilihannya belum ditampilkan di layar.
- **Nilai kemenangan ronde adalah jumlah sisa langkah semua lawan.** Hanya untuk layar Hasil, karena target poin tidak ditawarkan.
- **Ukuran papan dinamai "Jarak pulang": Dekat, Sedang, Jauh.** Senada dengan tema pulang ke lapak. Bawaannya Jauh, karena pemilik proyek ingin papan seukuran ludo biasa.
- **Tiga ukuran memakai satu rumus** dengan panjang lengan 3, 4, atau 6 petak. Panjang 5 tidak dipakai karena hasilnya terlalu dekat dengan Jauh.
- **Petak start dan petak bintang aman di keempat lengan,** juga di lengan tanpa pemain, supaya papannya terbaca sama berapa pun pemainnya.
- **Angka batas waktu mikir di tema malam** dulu berwarna terang di atas lingkaran putih, di semua game. Sekarang gelap.
- **Jujur atau Berani ditawarkan,** seperti di Siji Nolak. Target poin, durasi, main tim, WANI!, dan 18+ tidak.
- **Pionnya pedagang pasar yang berdiri,** sewarna pemainnya: blangkon (biru), caping (koral), topi koki (kuning), dan sanggul berbunga (plum). Penutup kepalanya berbeda, jadi pemain tidak hanya dibedakan lewat warna. Di gerobak mereka tidur, dan kaget kalau akan tergusur. Tokoh jajanan dari kartu sempat dicoba, tetapi di petak kecil mukanya tidak terbaca.
- **Pion diketuk langsung di papan, tanpa tombol terpisah,** seperti ludo pada umumnya. Pemilik proyek meminta tombol "Gusur", "Pulang", dan sejenisnya dihapus. Nomor pion hanya tampil di laptop, untuk tombol 1 sampai 4.
- **Pion jalan sendiri kalau pilihannya cuma satu,** setelah jeda 0,7 detik. Ini tidak terjadi selama "Siji!" masih bisa dipakai.
- **Beberapa pion di satu petak digambar berdampingan dan mengecil,** supaya masing-masing bisa diketuk dan berjalan sendiri.
- **Bot Jago** memberi nilai tiap langkah dengan bobot hasil simulasi, yang disetel waktu dadunya masih dua. Peluang digusur dihitung per pion lawan seolah masing-masing punya lemparan sendiri; cukup teliti untuk membandingkan langkah.
- **Logonya dadu bermata satu dan pedagang bercaping.** Mata satu berarti "siji", dan pedagangnya sama dengan pion di papan.
- **Di lorong pulang, angka yang lebih kecil tetap menjalankan pion.** Yang harus pas hanya langkah masuk ke tengah, seperti ludo biasa.
- **Kalau dadu di match tersimpan tidak bisa menjalankan pion mana pun,** waktu habis meneruskan giliran. Ini hanya terjadi pada match yang dimulai sebelum aturan pas berlaku.
- **Getar saat ada yang tergusur dirasakan semua pemain,** bukan hanya korbannya, karena di satu HP tidak bisa dibedakan.
- **Contoh match melompat tiga kali ke bagian berikutnya,** supaya gusur, "Siji!", dan pulang terlihat tanpa menonton satu putaran penuh. Contohnya sendiri tidak berbunyi.

## Celah curang di semua game

Ditutup 1 Januari 2027, sebelum Siji Juragan dikerjakan.

- **Jatah jeda 5 menit per orang per match,** di atas batas 2 menit per jeda. Yang berkurang hanya jatah pemain yang sedang ditunggu. Waktu setelah hitung mundur habis tidak dihitung, karena saat itu pemain lain sudah boleh lanjut dan memilih menunggu.
- **Jatah yang habis tidak langsung mengeluarkan pemain.** Pemain lain yang memutuskan lewat tombol yang sama seperti sebelumnya.
- **Acak baru dicampur, bukan mengganti,** jadi generatornya tidak pernah lebih lemah daripada sebelumnya.
- **Keluar saat match dijeda tidak lagi menghapus hitung mundurnya.** Dulu, kalau satu pemain terputus lalu pemain lain keluar, sisanya tidak pernah bisa lanjut tanpa yang terputus.

## Siji Juragan

Rancangan dan keputusan pemilik proyek ada di `rencana-fitur.md`, bagian "Game baru: Siji Juragan". Yang di bawah ini hal kecil yang tidak disebut di sana.

- **Keluar dari Penjara dengan membayar memakai lemparan yang gagal itu.** Di giliran kedua yang gagal, pemain membayar 4 koin lalu langsung jalan sebanyak dadunya, seperti di simulasi.
- **Uang gadai dibulatkan ke bawah.** Bunga, tambahan tebusan, dan biaya bangunan dibulatkan ke atas.
- **Pemain yang tertahan tetap mendapat penutup giliran,** jadi masih bisa membangun atau menawar.
- **Kalau pemilik properti keluar sebelum sewanya dibayar, sewa itu batal.** Yang belum memilih boleh membeli propertinya. Pinjaman dan gadai yang sudah telanjur diambil tetap berlaku.
- **Yang keluar sebelum memilih "Siji!" membayar sewa penuh.**
- **Kalau penawar atau yang ditawari keluar, giliran itu selesai.** Tawarannya tetap terhitung.
- **Waktu habis saat ditawari** tidak menambah hitungan lalai.
- **Riwayat uang disimpan di state,** bukan dikumpulkan klien dari event. Dengan begitu catatannya tetap lengkap setelah putus-sambung, dan semua orang melihat catatan server yang sama. Ukurannya ikut di setiap pesan `state`, sekitar 5 sampai 6 KB di akhir match berempat.
- **Batas 20 detik untuk menjawab tawaran berlaku juga tanpa batas waktu mikir,** seperti juri WANI!, supaya tawaran tidak bisa menahan match.
- **Pemain lain yang keluar tidak memulai ulang jam** pemain yang sedang jalan.
- **Kalau pemain giliran keluar saat match dijeda, pemain berikutnya mendapat waktu penuh.** Dulu ia hanya mendapat sisa waktu pemain yang keluar. Ini berlaku di semua game.
- **Bot yang mau bertukar hanya menawar di setengah gilirannya,** supaya tawaran yang terus ditolak tidak menghalanginya membangun.
- **Bot Jago boleh menghabiskan cadangannya untuk properti kedua dan seterusnya di satu warna.** Cadangan 6 koin dan "Siji!" mulai sewa 6 dibandingkan dengan nilai lain di simulasi, dan hasilnya termasuk yang terbaik.
- **Kekuatan bot Jago melawan Gampang:** 1,33 kali jatah adil berdua, 1,59 bertiga, 1,86 berempat. Berdua, dadu paling menentukan, jadi batas di tes khusus untuk itu 1,2, bukan 1,3.
- **Ketukan dalam 0,4 detik setelah keadaan berubah diabaikan,** karena tombol keputusan berikutnya sering muncul di tempat yang sama.
- **Di kepala meja, kekayaan ditulis "total".** Ikon toa berarti "Siji!" pemain itu belum terpakai.
- **Pemilik properti ditandai huruf depan, warna, dan bentuk tanda,** karena dua nama bisa berhuruf depan sama.
- **Di satu HP kabar selalu menyebut nama,** bukan "Kamu", karena "kamu" berganti tiap giliran.
- **Di HP petak hanya menampilkan gambar, pemilik, dan tingkatnya.** Harga atau sewanya terbaca setelah petak diketuk. Di laptop nama dan angkanya selalu tampil.
- **Properti yang punya pemilik memakai terpal** berwarna pemiliknya, selain tanda huruf depan. Landmark yang sudah jadi berdiri 3D di atas alas berwarna pemiliknya; gambarnya dibuat dari gambar kota yang sama, jadi tidak ada 16 gambar baru.
- **Di laptop, harga petak kosong ada di pita di atas namanya,** sama seperti sewa di petak yang sudah dibeli. Tadinya label harga di pojok bawah menutupi sebagian gambarnya.
- **Di HP, huruf pemilik ada di terpalnya,** seperti di laptop. Tadinya huruf itu menutupi pojok gambar dan bangunan. Gambarnya jadi sekitar sepertiga lebih kecil di layar 360 px, tetapi tidak tertutup huruf lagi.
- **Riwayat uang tetap dikirim utuh di tiap langkah.** Di simulasi bot, satu match berempat biasanya 2 MB per pemain (95% di bawah 4,5 MB) tanpa kompresi, jadi belum perlu dibuat rumit.
- **Warna wilayah berbeda dari warna pemain:** merah muda, hijau muda, biru muda, dan cokelat, dari warna avatar kursi keenam dan seterusnya yang tidak terpakai di Siji Juragan. Tadinya keduanya memakai empat warna kartu, jadi rumah merah di petak merah kurang terlihat.
- **Gambar properti berlatar bulat putih,** supaya terbaca di keempat warna petak.
- **Rumah dan hotel digambar utuh di petaknya,** beratap warna pemilik, dan menggantikan gambar kotanya. Gambarnya berkesan 3D: dilihat dari sudut atas, dengan sisi terang dan sisi gelap. Di HP huruf pemiliknya mengecil dan pindah ke sudut supaya tidak menutupinya.
- **Tidak ada yang menutupi nama petak di laptop,** atas permintaan pemilik proyek. Huruf pemilik dan sewa pindah ke terpal di atas nama, dan gambar atau bangunan hanya memakai ruang di bawahnya. Tes E2E memeriksanya di tiga ukuran layar.
- **Jumlah koin di kepala meja baru berubah setelah pion sampai,** supaya hasil lemparan tidak bocor duluan.
- **Di mode satu HP semua orang mendengar bunyi yang sama,** dan bunyi sewa mengikuti pemain yang sedang tampil.
- **Kota, KRL, pembangkit listrik, pelabuhan, dan perusahaan air menggantikan lapak jajanan** atas permintaan pemilik proyek. 
- **Petak lainnya mengikuti papan jual-beli tanah pada umumnya,** atas permintaan pemilik proyek: Mulai di kanan bawah, lalu searah jarum jam Penjara, Parkir gratis, dan Masuk penjara di tiap sudut. Ada dua pajak (Pajak penghasilan dan PBB) dan dua macam kartu (Kejutan dan Kas warga). Kehujanan, Ngopi dulu, dan Badai dihapus. Gambar, nama, dan teks kartunya tetap buatan sendiri.
- **Tombol keputusan ada di bar bawah, bukan di tengah papan,** atas keluhan pemilik proyek. Paling banyak tiga tombol bersebelahan ditambah tombol Bank yang kecil, di jangkauan jempol. Barisnya tetap ada walau kosong, supaya papan tidak bergeser. Di laptop barisnya ada di panel kanan.
- **Tengah papan hanya berisi dadu dan satu kabar terakhir.** Tadinya tiga kabar di giliran lawan, tetapi pemilik proyek merasa itu seperti riwayat langkah. Keterangan petak dan sertifikat tampil sebagai popup. Popup itu terbuka sendiri saat ada properti yang harus diputuskan, lengkap dengan tombolnya. Kalau ditutup, tombol yang sama ada di bar bawah.
- **Dadu di tengah papan punya tempat dan ukuran tetap** (`MarketCenter.svelte`, 44 px), atas keluhan pemilik proyek. Dadu ada di tengah papan, dan teksnya mengisi ruang di bawahnya. Kartu kejutan, kartu gajian, dan rincian tukar guling menggantikannya sebentar. Di layar 320 × 568 kabar yang paling panjang harus digulir.
- **Petunjuk "Ketuk kota bertanda buat dibangun" dihapus,** karena sudah ada tombol Bangun.
- **Dadu di tengah papan tidak lagi berupa tombol.** Melemparnya lewat tombol "Lempar dadu" atau tombol D.
- **Pajaknya dihitung dari kekayaan,** bukan jumlah tetap. Yang unggul membayar lebih banyak, jadi yang tertinggal masih bisa mengejar.
- **Parkir gratis mengembalikan "Siji!",** dan tidak membagikan uang pajak, karena hadiah uang sebesar itu membuat match ditentukan keberuntungan.
- **Makin tinggi tahapnya, makin mahal biayanya** (setengah, satu, lalu satu setengah harga tanah), supaya hotel dan landmark tidak semurah rumah. Sewanya ikut naik, 2, 4, lalu 7 kali, jadi tiap rupiah menghasilkan tambahan sewa yang sama.
- **Tahap pertama boleh dibangun di giliran yang sama dengan pembelian tanahnya.** Batasnya tetap satu tahap per giliran.
- **Di hitungan total sewa dan di penilaian bot, layanan umum memakai angka dadu 7,** rata-rata dua dadu.
- **Layanan umum tidak memakai nama perusahaan sungguhan.**
- **Pulau Komodo, Borobudur, dan Bunaken ada di dekat kotanya, bukan di dalamnya.** Yang dipilih landmark yang paling dikenal.
- **Uang ditampilkan dalam rupiah, 1 satuan di engine = Rp100 juta,** atas permintaan pemilik proyek, yang ingin harganya realistis. Tanah berharga Rp600 juta sampai Rp2,4 miliar, dan rumah Rp300 juta sampai Rp1,2 miliar. "Siji!" berarti membayar Rp100 juta. Di meja ditulis "jt" dan "M" supaya muat di HP. Engine dan protokol tetap memakai bilangan bulat kecil.
- **Harga KRL, Pelabuhan, dan layanan umum disebut harga sebagian sahamnya** di sertifikat, karena harga utuhnya jauh di atas itu.
- **Gajinya 15 koin dan cicilannya 5,** supaya gaji selalu cukup untuk cicilan dan bunga, dan gajian tidak pernah berubah menjadi utang baru.
- **Pinjaman tidak bisa dilunasi di giliran yang sama,** supaya pinjam lalu lunasi tidak bisa diulang tanpa akhir dalam satu giliran.
- **Melunasi selalu sekaligus.** Mencicil sudah berjalan sendiri setiap gajian.
- **Bangkrut menghapus pinjaman,** dan penagih sewanya tidak ikut menanggungnya. Yang digadaikan tetap tergadai, jadi penagih harus menebusnya dulu.
- **Aturan jumlah putaran dihapus.** Skema aturan mengabaikan isian yang tidak dikenal, supaya match dan pilihan yang tersimpan dari versi lama tetap bisa dibuka di semua game.
- **Batas durasi tidak berlaku di Siji Juragan,** karena hanya kebangkrutan yang mengakhirinya.
- **Yang bangkrut tetap memegang kursinya,** supaya bisa menonton dan ikut match berikutnya. Di layar Hasil tertulis "Bangkrut", bukan nomor putarannya, supaya namanya tidak terpotong di HP.
- **Membangun punya tombol sendiri** (`BuildPicker.svelte`) berisi semua kota yang bisa dibangun, karena petunjuk "Ketuk kota bertanda" mudah terlewat. Mengetuk petaknya tetap bisa.
- **Pemain tanpa nama ditandai nomornya** (1, 2, 3), bukan "P" semua.
- **Judul dan petunjuk di bar bawah selalu satu baris.** Judul yang panjang mengecil, dan perubahan uang menggantikan sisa tawaran untuk sesaat, supaya papan tidak bergeser.
- **Yang uangnya kurang wajib memakai Bank dulu** sebelum dinyatakan bangkrut, supaya sewa tidak bisa dihindari.
- **Properti yang digadaikan tetap dihitung untuk warnanya.** Yang hilang hanya sewanya sendiri.
- **Menjual properti ke bank dihapus.** Gadai menggantikannya dengan uang yang sama, dan propertinya masih bisa kembali.
- **Tahap keduanya tetap hotel, bukan apartemen,** supaya rumah, hotel, dan landmark mudah dibedakan di petak yang kecil.
- **Sertifikat bisa dilihat kapan saja,** juga di luar giliran. Yang hanya bisa di giliran sendiri adalah pinjam, gadai, dan tebus.
- **Match Siji Juragan yang tersimpan dari papan 28 petak tidak dilanjutkan,** karena nomor petak dan propertinya sudah berarti lain.
- **Pion Siji Juragan melangkah 280 ms per petak,** lebih pelan dari 170 ms di Siji-do, karena pemilik proyek merasa jalannya terlalu cepat. Semua lemparan dadu (paling jauh 12 petak) memakai kecepatan ini. Kartu yang mengirim pion lebih jauh tetap selesai dalam 3,4 detik.

## Bot di room online

- **Satu pilihan untuk semua kursi kosong,** dengan satu tingkat. Jumlah bot diatur lewat jumlah kursi room, jadi tidak perlu pengaturan per kursi.
- **Bot tidak menggantikan pemain yang keluar di tengah match,** dan orang tidak bisa mengambil alih bot di tengah match. Keduanya baru berlaku di match berikutnya.
- **Aturan yang butuh orang tidak dimatikan diam-diam.** Tombol botnya yang tidak bisa dinyalakan, dengan alasannya, supaya host sendiri yang memilih.
- **Bot memakai `Math.random` di server,** bukan `rngState`, supaya pilihannya tidak menggeser kocokan dan dadu. Engine tetap murni.
- **Match yang tinggal berisi bot tidak diteruskan untuk penonton.** Room kembali ke lobi, supaya penonton tidak melihat meja yang diam dan temannya bisa masuk lagi dengan kode yang sama.
- **Di tes browser, tiap sambungan memakai alamat sendiri** (`preview.proxy` di `vite.config.ts`), supaya batas 30 kali masuk room per menit tidak menggagalkan tes. Batasnya sendiri tetap dites di `server.test.ts`, dan di situs publik alamatnya diisi Cloudflare.

## Koneksi lemah

Diminta pemilik proyek, 3 Januari 2027, setelah permainannya membeku di Wi-Fi yang lemah.

- **Klien bertanya ke room tiap 5 detik dan setelah tiap langkah** (`transport/heartbeat.ts`). Socket di jaringan lemah bisa tetap tampak terbuka padahal tidak ada yang lewat, jadi hanya lamanya jawaban yang menunjukkannya.
- **Jawaban lebih dari 2 detik** memunculkan "Koneksimu lemah" di terpal paling atas, yang tidak menutupi apa pun. Tulisannya hilang begitu ada jawaban cepat.
- **Tidak ada kabar 12 detik** dianggap putus: layar "koneksinya putus" muncul dan klien menyambung ulang sendiri.
- **Sambungan baru dianggap pulih setelah room menjawab,** bukan saat socketnya terbuka. Kalau tidak, papan muncul lagi tetapi tetap tidak bisa dimainkan.
- **Batas menyambung naik dari 4 menjadi 10 detik,** karena di jaringan lemah 4 detik sering tidak cukup dan klien mengulang terus.
- **Di Cloudflare, jawabannya otomatis** (`setWebSocketAutoResponse`), jadi room yang tidur tidak dibangunkan.
