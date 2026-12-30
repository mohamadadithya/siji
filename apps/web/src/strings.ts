import type { Color, Rules } from '@siji/engine';
import type { ErrorCode } from '@siji/protocol';

// Every piece of UI text lives in this file. The UI language is Indonesian.
export const strings = {
  title: 'Siji',
  tagline: 'Kartu cepat untuk dua sampai sepuluh orang. Buang semua kartumu lebih dulu.',
  // "Adit", "Adit dan Rani", "Adit, Rani, dan Budi"
  joinNames: (names: string[]) =>
    names.length < 3
      ? names.join(' dan ')
      : `${names.slice(0, -1).join(', ')}, dan ${names.at(-1)}`,
  playOnOneDevice: 'Main di satu HP',
  back: 'Kembali',

  // The link preview: its title and description, and the text on its image (public/og.png).
  share: {
    title: 'Ayo main Siji!',
    description:
      'Kartu cepat untuk 2 sampai 10 orang. Buat room, bagikan kodenya, lalu main dari HP masing-masing. Gratis, tanpa pasang aplikasi.',
    headline: 'Ayo main kartu bareng!',
    points: ['2 sampai 10 orang', 'Langsung di browser', 'Tanpa pasang aplikasi'],
    action: 'Main sekarang',
  },

  // Before the home screen, once per tab; the tap plays the Siji jingle.
  splash: {
    start: 'Ketuk untuk mulai',
  },

  home: {
    createRoom: 'Buat room',
    roomCode: 'Kode room',
    join: 'Gabung',
    invalidCode: 'Kode room terdiri dari 5 huruf dan angka.',
    howToPlay: 'Cara main',
    download: 'Siji Host',
    music: 'Musik',
    musicWaiting: 'Musik, ketuk untuk menyalakan suara',
    credit: 'Dibuat oleh Mohamad Adithya',
  },

  howToPlay: {
    title: 'Cara main',
    intro: 'Tujuannya satu: habiskan kartumu sebelum lawan. Tiap pemain mulai dengan 7 kartu.',
    match: {
      title: '1. Cocokkan kartunya',
      // Shown with the two conditions in bold.
      text: [
        'Mainkan kartu yang ',
        'warnanya sama',
        ' atau ',
        'angka atau simbolnya sama',
        ' dengan kartu di meja.',
      ],
      onTable: 'Kartu di meja:',
      examples: {
        color: 'Warna sama',
        number: 'Angka sama',
        wild: 'Liar selalu bisa',
        none: 'Tidak cocok',
      },
      allowed: 'Boleh',
      notAllowed: 'Tidak boleh',
    },
    draw: {
      title: '2. Tidak punya yang cocok?',
      text: 'Ambil satu kartu dari dek. Kalau kartu itu cocok, boleh langsung dimainkan. Kalau tidak, giliranmu selesai.',
    },
    actions: {
      title: '3. Kenali kartu aksi',
      skip: { name: 'Lewati', note: 'Lawan kehilangan giliran. Kamu jalan lagi.' },
      reverse: { name: 'Balik arah', note: 'Kalau berdua, sama seperti Lewati.' },
      draw2: { name: 'Tambah dua', note: 'Lawan ambil 2 kartu. Kamu jalan lagi.' },
      wild: { name: 'Liar', note: 'Bisa kapan saja. Kamu memilih warna berikutnya.' },
      wild4: {
        name: 'Liar +4',
        note: 'Pilih warna, lawan ambil 4, kamu jalan lagi. Hanya boleh kalau kamu tidak punya warna yang sedang aktif.',
      },
    },
    call: {
      title: '4. Teriak Siji!',
      text: 'Begitu kartumu tinggal satu, tekan tombol ini:',
      // Shown with the button name in bold.
      caught: ['Lupa? Lawan bisa menekan ', 'Tangkap!', ' dan kamu harus ambil 2 kartu.'],
    },
    finish: {
      title: '5. Habiskan kartumu',
      text: 'Yang kartunya habis lebih dulu memenangkan ronde.',
    },
    houseRules: {
      title: '6. Aturan rumah',
      text: 'Tambahan yang bisa dinyalakan saat membuat room. Lewati saja kalau baru pertama main.',
      stack: 'Balas +2 dengan +2, atau +4 dengan +4. Yang tidak bisa membalas mengambil semuanya.',
      challenge:
        'Curiga lawan menggertak? Kalau benar, dia yang ambil 4. Kalau salah, kamu ambil 6.',
      drawUntil: 'Tak ada yang cocok? Ambil kartu satu per satu sampai ada yang cocok.',
      punishment:
        'Setelah match, juara terakhir memilih jujur atau berani, lalu mendapat kartu yang dibaca semua pemain. Kartunya boleh diganti sekali. Saat main tim, seluruh tim yang kalah mengerjakan satu kartu bersama.',
      teams:
        'Dua tim, duduk berselang-seling. Satu anggota kartunya habis, seluruh timnya menang. Yang dihitung hanya sisa kartu tim lawan, dan teman setim tidak bisa menangkap.',
      wild4OnDraw2: 'Dengan Tumpuk +2 dan +4: +2 boleh dibalas dengan +4.',
      sevenZero:
        'Main 7: tukar tangan dengan pemain pilihanmu. Main 0: semua tangan bergeser searah giliran.',
      timer: '20 atau 30 detik untuk setiap keputusan.',
    },
    tryLocal: 'Coba di satu HP',
  },

  colors: { koral: 'Koral', kunyit: 'Kunyit', laut: 'Laut', plum: 'Plum' } satisfies Record<
    Color,
    string
  >,
  cards: {
    back: 'Kartu tertutup',
    wild: 'Liar',
    faces: { skip: 'Lewati', reverse: 'Balik arah', draw2: '+2', wild: 'Liar', wild4: 'Liar +4' },
  },

  setup: {
    title: 'Main di satu HP',
    names: 'Nama pemain',
    player: (number: number) => `Pemain ${number}`,
    matchLength: 'Panjang match',
    pointsTarget: 'Target poin',
    houseRules: 'Aturan rumah',
    advanced: 'Aturan lanjutan',
    handSize: 'Kartu awal',
    callPenalty: 'Hukuman lupa Siji',
    cards: (count: number) => `${count} kartu`,
    turnTimer: 'Batas waktu giliran',
    start: 'Mulai main',
    addPlayer: 'Tambah pemain',
    removePlayer: (number: number) => `Hapus pemain ${number}`,
  },
  createRoom: {
    title: 'Buat room',
    names: 'Namamu',
    seats: 'Jumlah pemain',
    people: (count: number) => `${count} orang`,
    start: 'Buat dan undang teman',
    offline: 'Tidak ada internet. Periksa koneksimu, lalu coba lagi.',
    failed: 'Room belum bisa dibuat. Coba lagi sebentar lagi.',
  },
  joinRoom: {
    title: (code: string) => `Gabung room ${code}`,
    name: 'Namamu',
    start: 'Masuk room',
    watch: 'Tonton saja',
    watchNote: 'Lihat jalannya permainan tanpa ikut main.',
  },

  // Someone watching an online room without a seat.
  watch: {
    label: 'Kamu menonton',
    leave: 'Berhenti menonton',
    waiting: 'Menunggu pemain memulai',
    paused: (names: string) => `Menunggu ${names} tersambung lagi`,
    turnOf: (name: string) => `Giliran ${name}`,
    roundWinner: (name: string) => `${name} menang ronde ini!`,
    matchWinner: (name: string) => `${name} menang!`,
    scores: 'Skor',
    // Shown to players in the lobby and menu.
    count: (count: number) => `${count} penonton`,
  },
  lobby: {
    title: 'Ajak temanmu',
    close: 'Tutup room',
    qr: (code: string) => `Kode QR untuk room ${code}`,
    scanHint: 'Scan dengan kamera, atau ketik kode ini di beranda.',
    share: 'Bagikan tautan',
    copied: 'Tautan disalin',
    shareTitle: 'Main Siji bareng',
    shareText: (code: string) => `Ayo main Siji! Kode room: ${code}`,
    ready: 'Siap',
    emptySeat: 'Kursi kosong',
    waiting: 'Menunggu teman',
    rulesLabel: 'Aturan room ini:',
    editRules: 'Ubah aturan',
    autoStart: 'Mulai otomatis begitu temanmu masuk',
    start: 'Mulai main',
    needTwo: 'Mulai begitu ada minimal dua pemain',
    waitForHost: (name: string) => `Menunggu ${name} memulai`,
  },
  // The host changes the rules of the next match, from the lobby or the results.
  rulesEditor: {
    title: 'Ubah aturan',
    note: 'Berlaku mulai match berikutnya. Semua pemain di room melihat perubahannya.',
    save: 'Simpan aturan',
  },
  rulesSummary: {
    match: { one: 'satu ronde', bestOf3: 'menang 2 dari 3' },
    points: (target: number) => `sampai ${target} poin`,
    handSize: (count: number) => `mulai dengan ${count} kartu`,
    stack: 'tumpuk +2 dan +4',
    wild4OnDraw2: '+4 boleh di atas +2',
    challenge: 'tantang liar +4',
    drawUntil: 'ambil sampai dapat',
    teams: 'main tim',
    punishment: 'hukuman Jujur atau Berani',
    callPenalty: (count: number) => `lupa Siji ambil ${count}`,
    sevenZero: 'tukar tangan 7-0',
    timer: (seconds: number) => (seconds ? `giliran ${seconds} detik` : 'tanpa batas waktu'),
  },
  disconnected: {
    title: (name: string) => `${name} terputus`,
    body: 'Permainan dijeda dan kartumu aman. Biasanya layar HP-nya hanya terkunci.',
    waitNote: 'Setelah waktu habis, kamu boleh mengakhiri match sebagai pemenang.',
    endNote: 'Waktunya habis. Kamu boleh mengakhiri match sebagai pemenang.',
    countdown: (minutes: number, seconds: number) =>
      `${minutes}:${String(seconds).padStart(2, '0')}`,
    resendLink: 'Kirim ulang tautan room',
    endMatch: 'Akhiri match',
    // Three or more players: the others may go on without whoever is away.
    waitNoteGoOn: 'Setelah waktu habis, kalian boleh lanjut tanpa dia.',
    endNoteGoOn: 'Waktunya habis. Kalian boleh lanjut tanpa dia.',
    goOn: 'Lanjut tanpa dia',
    leave: 'Keluar dari room',
  },
  offline: {
    title: 'Koneksi terputus',
    body: 'Menyambung ulang… Kartumu aman di server.',
  },
  matchLengths: {
    one: 'Satu\nronde',
    bestOf3: 'Menang 2\ndari 3',
    points: 'Sampai\ntarget poin',
  } satisfies Record<Rules['match'], string>,
  houseRules: {
    stack: { name: 'Tumpuk +2 dan +4', note: 'Balas dengan kartu yang sama' },
    challenge: { name: 'Tantang liar +4', note: 'Boleh menggertak, boleh ditantang' },
    drawUntil: { name: 'Ambil sampai dapat', note: 'Ambil satu per satu sampai ada yang cocok' },
    punishment: { name: 'Jujur atau Berani', note: 'Juara terakhir kena hukuman setelah match' },
    teams: { name: 'Main tim', note: 'Dua tim, untuk 4, 6, 8, atau 10 pemain' },
    wild4OnDraw2: { name: '+4 di atas +2', note: 'Nyalakan Tumpuk +2 dan +4 dulu' },
    sevenZero: { name: 'Tukar tangan 7-0', note: 'Main 7 atau 0, tangan berpindah' },
  },
  // Two teams, named by letter.
  teams: {
    name: (team: number) => `Tim ${team === 0 ? 'A' : 'B'}`,
    with: (names: string) => `Kamu setim dengan ${names}`,
    mate: 'setim',
    needEven: 'Main tim butuh 4, 6, 8, atau 10 pemain',
    youWon: 'Timmu\nmenang!',
  },
  turnTimers: { 0: 'Mati', 20: '20 detik', 30: '30 detik' } satisfies Record<
    Rules['timer'],
    string
  >,

  table: {
    cardCount: (count: number) => `${count} kartu`,
    out: 'Keluar',
    // Read out for the row of other players, in turn order.
    players: (direction: string) => `Pemain lain, ${direction}`,
    directions: { 1: 'giliran ke kanan', [-1]: 'giliran ke kiri' } as const,
    openMenu: 'Buka menu',
    drawFromDeck: 'Ambil kartu dari dek',
    deckLeft: (count: number) => `Dek, sisa ${count}`,
    topCard: (label: string) => `Kartu teratas: ${label}`,
    yourTurn: 'Giliranmu!',
    turnOf: (name: string) => `Giliran ${name}`,
    waitFor: (name: string) => `Tunggu ${name} selesai`,
    matchNumber: (color: string, number: number) => `Cocokkan warna ${color} atau angka ${number}`,
    matchSymbol: (color: string, symbol: string) => `Cocokkan warna ${color} atau simbol ${symbol}`,
    matchColor: (color: string) => `Cocokkan warna ${color}`,
    playOrKeep: 'Mainkan kartu itu atau simpan',
    mustDraw: 'Tak ada yang cocok, ambil di sini',
    // Stamped on the table when an action card lands.
    stamps: {
      skip: 'Lewati!',
      reverse: 'Balik!',
      draw2: '+2!',
      wild: 'Ganti warna!',
      wild4: '+4!',
    },
    yourHand: 'Kartumu',
    draw: 'Ambil kartu',
    keep: 'Simpan kartu',
    call: 'Siji!',
    catch: (name: string) => `Tangkap ${name}!`,
    timeLeft: (seconds: number) => `Sisa waktu ${seconds} detik`,
    keyboardHint: 'Panah untuk memilih, Enter untuk memainkan',
  },

  // Online rooms only.
  chat: {
    title: 'Chat',
    open: 'Buka chat',
    openNew: (count: number) => `Buka chat, ${count} pesan baru`,
    close: 'Tutup chat',
    everyone: 'Dibaca semua pemain di room',
    teamOnly: 'Hanya dibaca timmu, bukan tim lawan',
    team: 'Tim',
    messages: 'Pesan',
    empty: 'Belum ada pesan. Sapa duluan!',
    input: 'Tulis pesan',
    send: 'Kirim',
    quickLabel: 'Pesan cepat',
    quick: [
      '👍',
      '😂',
      '😭',
      '🔥',
      '🙏',
      'Ayo, giliranmu!',
      'Cepat dong!',
      'Mantap!',
      'Aduh, kena!',
      'Ampun!',
      'Seru nih!',
    ],
  },

  // Short lines that pop up on the table for events the cards alone do not show.
  notices: {
    drew: (name: string, count: number) => `${name} mengambil ${count} kartu`,
    kept: (name: string) => `${name} menyimpan kartunya`,
    called: (name: string) => `${name} teriak Siji!`,
    caught: (name: string, count: number) => `${name} tertangkap! Ambil ${count} kartu`,
    caughtYou: (count: number) => `Kamu tertangkap! Ambil ${count} kartu`,
    swapped: 'Tangan kalian bertukar!',
    swappedBetween: (first: string, second: string) => `${first} dan ${second} bertukar tangan`,
    passedAlong: 'Semua tangan bergeser!',
    removed: (name: string) => `${name} keluar dari match`,
    bluff: 'Ketahuan menggertak!',
    noBluff: 'Bukan gertakan!',
    reshuffled: 'Tumpukan dikocok jadi dek baru',
  },

  menu: {
    title: 'Menu',
    resume: 'Lanjut main',
    howToPlay: 'Cara main',
    sound: 'Suara dan getar',
    music: 'Musik',
    leave: 'Keluar dari match',
  },

  // A 7 with the 7-0 rule and three or more players: who to swap hands with.
  swapPicker: {
    title: 'Tukar tangan dengan siapa?',
    note: 'Kamu mendapat kartu mereka, mereka mendapat kartumu.',
    player: (name: string, count: number) => `${name}, ${count} kartu`,
    cancel: 'Batal',
  },

  colorPicker: {
    title: 'Pilih warna',
    opponentFollows: (name: string) => `${name} harus mengikuti pilihanmu`,
    yourCards: 'Sisa kartumu',
    cancel: 'Batal, pilih kartu lain',
  },

  penalty: {
    title: (total: number) => `Kena +${total}!`,
    bluffQuestion: (name: string, color: string) =>
      `${name} memilih warna ${color}. Dia jujur atau menggertak?`,
    pickedColor: (name: string, color: string) => `${name} memilih warna ${color}.`,
    gaveDraw: (name: string, total: number) => `${name} memberimu +${total}.`,
    challenge: 'Tantang',
    challengeNote: (name: string, total: number) =>
      `Benar: ${name} ambil ${total}. Salah: kamu ambil ${total + 2}.`,
    stack: (label: string) => `Tumpuk ${label}`,
    stackNote: (name: string, total: number) => `${name} harus membalas atau ambil ${total}.`,
    accept: (total: number) => `Ambil ${total} kartu`,
    acceptNote: 'Giliranmu dilewati.',
    timeLeft: (seconds: number, total: number) =>
      `Sisa ${seconds} detik, lalu otomatis ambil ${total}`,
  },

  passDevice: {
    turnOf: (name: string) => `Giliran ${name}`,
    handOver: 'Serahkan HP dulu. Kartu baru terbuka setelah tombol ditekan.',
    lastMove: (name: string, card: string) => `${name} baru saja memainkan ${card}`,
    reveal: 'Buka kartuku',
  },

  results: {
    youWon: 'Kamu\nmenang!',
    winner: (name: string) => `${name}\nmenang!`,
    roundOver: (round: number) => `Ronde ${round} selesai`,
    matchOver: 'Match selesai',
    roundPoints: (points: number) => `+${points} ronde ini`,
    target: (points: number) => `target ${points}`,
    roundsWon: 'ronde dimenangkan',
    cardsOf: (name: string) => `Sisa kartu ${name}`,
    yourCards: 'Sisa kartumu',
    cardValue: (label: string, points: number) => `${label} ${points}`,
    noCards: 'Kartunya habis.',
    nextRound: 'Ronde berikutnya',
    playAgain: 'Main lagi',
    nextRules: 'Aturan match berikutnya:',
    quit: 'Selesai main',
  },

  // The final places once a match is over.
  ranking: {
    title: 'Peringkat',
    place: (place: number) => `Juara ${place}`,
    yours: (place: number) => `Match selesai, kamu juara ${place}`,
    score: (score: number) => `skor ${score}`,
    tied: (score: number, points: number) => `skor ${score}, sisa ${points}`,
    left: (points: number) => `sisa ${points} poin`,
    finished: 'kartu habis',
  },

  // The punishment after a match. The engine picks a card by its number in these lists, so both
  // hold exactly `punishmentCards` cards. Everything here is meant for all ages: nothing
  // dangerous, nothing costly, and nobody outside the game gets bothered.
  punishment: {
    title: 'Jujur atau Berani',
    for: (names: string) => `Hukuman untuk ${names}`,
    waiting: (names: string) => `Menunggu ${names} memilih jujur atau berani`,
    kinds: { honest: 'Jujur', brave: 'Berani' },
    swap: 'Ganti kartu (sekali saja)',
    cards: {
      honest: [
        'Apa kebiasaan anehmu yang belum pernah kamu ceritakan ke kami?',
        'Siapa di permainan ini yang paling susah kamu kalahkan?',
        'Apa alasan paling konyol yang pernah kamu pakai untuk datang terlambat?',
        'Lagu apa yang diam-diam sering kamu putar, tapi malu mengakuinya?',
        'Kapan terakhir kali kamu menangis, dan karena apa?',
        'Apa makanan yang kamu pura-pura suka supaya tidak menyinggung yang memasak?',
        'Apa hal paling memalukan yang pernah terjadi padamu di sekolah?',
        'Pernahkah kamu curang waktu main kartu? Ceritakan.',
        'Apa barang paling tidak berguna yang pernah kamu beli?',
        'Kalau bisa bertukar hidup sehari dengan pemain lain di sini, kamu pilih siapa?',
        'Apa ketakutanmu yang paling tidak masuk akal?',
        'Berapa lama paling lama kamu pernah tidak mandi?',
        'Apa pesan salah kirim paling memalukan yang pernah kamu kirim?',
        'Apa bakat terpendammu yang belum pernah kami lihat?',
        'Apa kebohongan kecil yang paling sering kamu ucapkan?',
        'Siapa artis atau tokoh kartun pertama yang kamu taksir?',
        'Apa hal kecil yang paling gampang membuatmu kesal?',
        'Apa nama panggilan masa kecilmu, dan dari mana asalnya?',
        'Kapan terakhir kali kamu ketiduran di tempat yang salah?',
        'Apa film yang membuatmu menangis atau ketakutan?',
        'Kebiasaan siapa di sini yang diam-diam kamu tiru?',
        'Apa hadiah yang pernah kamu terima, tapi tidak kamu suka?',
        'Apa keputusan yang paling ingin kamu ulang?',
        'Hal apa yang baru kamu bisa lakukan setelah besar, padahal orang lain sudah bisa sejak kecil?',
        'Berapa jam kamu menatap layar HP kemarin? Cek, lalu sebutkan.',
        'Apa mimpi paling aneh yang masih kamu ingat?',
        'Apa pujian yang paling membuatmu senang sampai sekarang?',
        'Kalau punya sepuluh juta hari ini, apa yang pertama kamu beli?',
        'Apa yang kamu lakukan kalau sedang sendirian di rumah?',
        'Hal baik apa tentang pemain di sebelahmu yang belum pernah kamu katakan?',
      ],
      brave: [
        'Nyanyikan reff lagu anak-anak dengan gaya penyanyi rock.',
        'Tirukan suara tiga hewan pilihan pemain lain.',
        'Bicara dengan logat penyiar radio selama dua menit.',
        'Berjoget 20 detik tanpa musik.',
        'Tirukan salah satu pemain sampai yang lain bisa menebak siapa.',
        'Baca pesan terakhir yang kamu kirim dengan gaya pembaca berita.',
        'Buat pantun tentang pemenang match ini sekarang juga.',
        'Tahan ekspresi datar selama 30 detik sementara yang lain melucu.',
        'Ceritakan harimu seperti komentator sepak bola.',
        'Sebutkan sepuluh nama buah dalam 15 detik.',
        'Berdiri satu kaki sampai pemain lain selesai menghitung sampai 30.',
        'Panggil semua pemain dengan sebutan "Yang Mulia" sampai match berikutnya selesai.',
        'Ucapkan "kuku kaki kakakku kaku" lima kali dengan cepat.',
        'Jual benda terdekatmu ke pemain lain seperti penjual di pasar.',
        'Gambar wajah pemenang dalam 20 detik, lalu tunjukkan.',
        'Tertawa seperti penjahat di film selama 10 detik.',
        'Berjalan seperti robot mengelilingi tempatmu duduk.',
        'Beri tiga pujian tulus untuk pemain yang tepat di atas peringkatmu.',
        'Bicara sambil berbisik sampai ronde pertama match berikutnya selesai.',
        'Perankan adegan sinetron paling dramatis, sendirian.',
        'Buat jingle iklan untuk makanan terakhir yang kamu makan.',
        'Tirukan tiga emoji dengan wajahmu, yang lain menebak.',
        'Ucapkan nama semua pemain dari belakang ke depan.',
        'Pakai benda terdekat sebagai topi sampai match berikutnya mulai.',
        'Jelaskan aturan Siji dalam 20 detik tanpa menyebut kata "kartu".',
        'Bicara tanpa huruf "a" selama satu menit.',
        'Bergaya seperti model majalah dengan tiga pose berbeda.',
        'Ceritakan lelucon. Kalau tidak ada yang tertawa, ceritakan satu lagi.',
        'Lakukan sepuluh lompat bintang sambil menghitung keras-keras.',
        'Nyanyikan nama setiap pemain dengan nada lagu "Selamat Ulang Tahun".',
      ],
    },
  },

  // Printed in the terminal by the offline LAN server (`pnpm lan`).
  lan: {
    running: 'Siji LAN menyala.',
    open: 'Buka alamat ini di laptop dan semua HP, di Wi-Fi atau hotspot yang sama:',
    scan: 'Atau scan dengan kamera HP:',
    noNetwork:
      'Laptop belum tersambung ke Wi-Fi atau hotspot. Sambungkan dulu, lalu jalankan lagi. Untuk sementara:',
    noBuild: 'Hasil build web tidak ditemukan. Jalankan dengan pnpm lan dari akar proyek.',
    stop: 'Tekan Ctrl+C untuk berhenti.',
  },

  // The download page of the Siji Host app (/unduh).
  download: {
    title: 'Siji Host',
    intro:
      'Main tanpa internet. Satu HP Android menjalankan Siji dan menyalakan hotspot, HP lain cukup membuka browser. Cuma HP host yang perlu memasang aplikasi ini, iPhone juga bisa ikut main.',
    button: 'Unduh APK',
    size: 'Android 8 ke atas · sekitar 2,5 MB',
    install: {
      title: 'Cara memasang',
      steps: [
        'Tekan Unduh APK di HP Android, lalu buka file siji-host.apk dari notifikasi unduhan.',
        'Kalau HP menolak karena aplikasi dari sumber tidak dikenal, buka Setelan dari pesan itu dan izinkan browser memasang aplikasi.',
        'Kembali, lalu tekan Pasang. Kalau Play Protect bertanya, pilih tetap pasang.',
      ],
    },
    use: {
      title: 'Cara main',
      steps: [
        'Buka Siji Host. Kalau HP belum tersambung ke Wi-Fi, tekan Nyalakan hotspot.',
        'Teman scan QR Wi-Fi, lalu QR alamat Siji, dan isi nama.',
        'Tekan Main di browser, lalu buat room seperti biasa. Biarkan Siji Host tetap menyala selama main.',
      ],
    },
    update: 'Versi baru dipasang di atas yang lama, tanpa menghapus aplikasinya dulu.',
  },

  // The Siji Host app's own screen (/host), shown in the app while it runs the server.
  host: {
    title: 'Siji Host',
    running: 'Server menyala',
    address: 'Alamat Siji di Wi-Fi ini',
    scanHint: 'HP lain cukup scan QR ini, atau ketik alamatnya di browser.',
    copy: 'Salin alamat',
    copied: 'Alamat disalin',
    sameWifi: 'Semua HP harus tersambung ke Wi-Fi yang sama.',
    noNetwork:
      'HP ini belum tersambung ke Wi-Fi. Sambungkan dulu, atau jadikan HP ini hotspot untuk teman-teman, tanpa memakai kuota.',
    startHotspot: 'Nyalakan hotspot',
    stopHotspot: 'Pakai Wi-Fi yang sudah ada',
    wifiStep: 'Sambung ke Wi-Fi ini',
    wifiQr: (name: string) => `QR Wi-Fi ${name}`,
    wifiName: 'Nama Wi-Fi',
    wifiPassword: 'Sandi',
    wifiHint: 'Scan dengan kamera, atau pilih nama ini di pengaturan Wi-Fi dan ketik sandinya.',
    noInternet: 'Kalau HP bilang Wi-Fi ini tanpa internet, tetap sambungkan.',
    openStep: 'Buka Siji',
    scanAfterWifi: 'Scan QR ini setelah tersambung ke Wi-Fi di atas.',
    open: 'Main di browser',
    youToo: 'Kamu juga main dari browser, sama seperti teman-temanmu.',
    stop: 'Matikan server',
    qr: (address: string) => `QR alamat ${address}`,
    rooms: 'Room aktif',
    noRooms: 'Belum ada room. Room dan pemainnya muncul di sini begitu dibuat.',
    room: (code: string) => `Room ${code}`,
    status: {
      waiting: 'Menunggu pemain',
      playing: 'Sedang main',
      paused: 'Dijeda',
      over: 'Selesai',
    },
    seats: (taken: number, seats: number, spectators: number) =>
      [`${taken} dari ${seats} kursi`, spectators > 0 && `${spectators} penonton`]
        .filter(Boolean)
        .join(' · '),
    away: 'terputus',
    watch: 'Tonton',
    watchRoom: (code: string) => `Tonton room ${code}`,
    update: (version: string) => `Siji Host ${version} sudah ada`,
    updateHint:
      'Unduh lewat internet, lalu pasang di atas versi ini. Room yang sedang jalan ikut tertutup.',
    updateButton: 'Perbarui',
    version: (version: string) => `Versi ${version}`,
  },

  // Android resources of the Siji Host app, written to strings.xml by apps/android/build.sh.
  android: {
    appName: 'Siji Host',
    failed:
      'Server tidak bisa dinyalakan. Tutup aplikasi lain yang memakai port 3000, lalu buka lagi.',
    notificationChannel: 'Server Siji',
    notificationText: 'Server menyala. Ketuk untuk melihat alamatnya.',
    hotspotFailed:
      'Hotspot tidak bisa dinyalakan. Matikan hotspot biasa dan nyalakan lokasi, lalu coba lagi. Atau pakai Wi-Fi yang sudah ada.',
    hotspotPermission: 'Siji Host butuh izin perangkat sekitar untuk menyalakan hotspot.',
    updateDownloading: 'Mengunduh pembaruan Siji Host',
    updateFailed: 'Pembaruan gagal diunduh. Cek internet, lalu coba lagi.',
  },

  errors: {
    not_your_turn: 'Belum giliranmu.',
    illegal_card: 'Kartu itu tidak bisa dimainkan sekarang.',
    illegal_action: 'Belum bisa melakukan itu sekarang.',
    stale_rev: 'Langkahmu sudah tercatat.',
    bad_message: 'Pesan tidak dikenali server.',
    room_full: 'Room itu sudah penuh.',
    room_not_found:
      'Room tidak ditemukan atau sudah ditutup. Room tutup sendiri setelah 30 menit kosong, atau saat servernya mati. Cek lagi kodenya, atau buat room baru.',
    rate_limited: 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.',
    spectators_full: 'Penonton room itu sudah penuh.',
    chat_too_fast: 'Pelan-pelan. Tunggu sebentar, lalu kirim lagi.',
  } satisfies Record<ErrorCode, string>,
} as const;
