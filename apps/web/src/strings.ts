import type { Color, Rules } from '@siji/engine';
import type { ErrorCode } from '@siji/protocol';

// Every piece of UI text lives in this file. The UI language is Indonesian.
export const strings = {
  title: 'Siji',
  tagline: 'Main kartu rame-rame, 2 sampai 10 orang. Siapa cepat habis, dia menang!',
  // "Adit", "Adit dan Rani", "Adit, Rani, dan Budi"
  joinNames: (names: string[]) =>
    names.length < 3
      ? names.join(' dan ')
      : `${names.slice(0, -1).join(', ')}, dan ${names.at(-1)}`,
  playOnOneDevice: 'Main 1 HP',
  back: 'Kembali',

  // The link preview: its title and description, and the text on its image (public/og.png).
  share: {
    title: 'Yuk, main Siji!',
    description:
      'Kumpulin teman, bikin room, bagi kodenya, langsung main dari HP masing-masing. 2 sampai 10 orang, gratis, nggak perlu pasang aplikasi!',
    headline: 'Yuk, main kartu bareng!',
    points: ['2 sampai 10 orang', 'Langsung di browser', 'Nggak perlu pasang aplikasi'],
    action: 'Gas, main!',
  },

  // Before the home screen, once per tab; the tap plays the Siji jingle.
  splash: {
    start: 'Ketuk, yuk main!',
  },

  home: {
    createRoom: 'Bikin room',
    roomCode: 'Kode room',
    join: 'Gabung',
    invalidCode: 'Hmm, kode room itu 5 huruf dan angka. Coba cek lagi, ya.',
    howToPlay: 'Cara main',
    download: 'Siji Host',
    music: 'Musik',
    musicWaiting: 'Musik, ketuk biar bunyi',
    credit: 'Dibuat dengan senang hati oleh Mohamad Adithya',
  },

  howToPlay: {
    title: 'Cara main',
    intro: 'Gampang kok! Habiskan kartumu duluan sebelum yang lain. Semua mulai dengan 7 kartu.',
    match: {
      title: '1. Cari yang cocok',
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
        wild: 'Liar bebas main',
        none: 'Nggak cocok',
      },
      allowed: 'Boleh',
      notAllowed: 'Nggak boleh',
    },
    draw: {
      title: '2. Nggak ada yang cocok?',
      text: 'Santai, ambil satu kartu dari dek. Kalau cocok, langsung mainkan. Kalau nggak, giliranmu lewat dulu.',
    },
    actions: {
      title: '3. Kenalan sama kartu jahil',
      skip: { name: 'Lewati', note: 'Lawan duduk manis dulu. Kamu jalan lagi.' },
      reverse: {
        name: 'Balik arah',
        note: 'Giliran putar balik. Kalau cuma berdua, sama kayak Lewati.',
      },
      draw2: { name: 'Tambah dua', note: 'Lawan dapat 2 kartu gratis. Kamu jalan lagi.' },
      wild: { name: 'Liar', note: 'Bisa main kapan aja, dan kamu yang pilih warna berikutnya.' },
      wild4: {
        name: 'Liar +4',
        note: 'Paling jahil! Pilih warna, lawan ambil 4, kamu jalan lagi. Cuma boleh kalau kamu nggak punya warna yang lagi aktif.',
      },
    },
    call: {
      title: '4. Teriak Siji!',
      text: 'Kartu tinggal satu? Buruan tekan tombol ini:',
      // Shown with the button name in bold.
      caught: ['Kelupaan? Siap-siap lawan tekan ', 'Tangkap!', ' dan kamu kena 2 kartu.'],
    },
    finish: {
      title: '5. Habiskan, menang!',
      text: 'Yang kartunya habis duluan jadi pemenang ronde.',
    },
    houseRules: {
      title: '6. Aturan rumah',
      text: 'Bumbu tambahan biar makin seru, bisa dinyalakan waktu bikin room. Baru pertama main? Skip dulu aja.',
      stack:
        'Kena +2? Balas pakai +2. Kena +4? Balas pakai +4. Yang nggak bisa balas, borong semuanya!',
      challenge:
        'Curiga lawan bohong? Tantang! Kalau benar, dia yang ambil 4. Kalau salah, kamu ambil 6.',
      drawUntil: 'Nggak ada yang cocok? Ambil terus satu per satu sampai ketemu.',
      punishment:
        'Juara terakhir pilih jujur atau berani, lalu dapat kartu yang dibaca semua orang. Boleh ganti sekali. Kalau main tim, tim yang kalah ngerjain satu kartu bareng-bareng.',
      dare: (refused: number, failed: number) =>
        `Kartu ini bisa main kapan aja dan kamu pilih warnanya. Pemain berikutnya dapat tantangan: wani atau nyerah? Nyerah ambil ${refused}. Wani tapi gagal ambil ${failed}. Wani dan berhasil boleh buang 1 kartu bebas! Yang menilai semua pemain lain, kecuali yang nantangin. "Sekumpul" buat yang duduk bareng atau video call, "Jarak jauh" buat yang cuma bisa chat.`,
      teams:
        'Dua tim, duduknya selang-seling. Satu orang habis kartunya, satu tim menang! Yang dihitung cuma sisa kartu tim lawan, dan teman setim nggak bisa saling tangkap.',
      wild4OnDraw2: 'Kalau Tumpuk +2 dan +4 nyala, +2 boleh dibalas pakai +4. Kejam!',
      sevenZero:
        'Main 7: tukar semua kartu sama pemain pilihanmu. Main 0: kartu semua orang bergeser searah giliran.',
      timer: 'Mikirnya jangan kelamaan: 20 atau 30 detik tiap keputusan.',
      duration:
        'Khusus satu ronde. Waktunya habis? Selesaikan giliran itu, lalu hitung poin sisa kartu: yang paling kecil menang! Angka sesuai angkanya, Lewati dan Balik arah 20, +2 40, Liar dan WANI! 50, Liar +4 60. Seri? Yang kartunya paling sedikit. Masih seri juga? Main terus sampai ada yang unggul.',
    },
    tryLocal: 'Coba yuk, di satu HP',
  },

  colors: { koral: 'Koral', kunyit: 'Kunyit', laut: 'Laut', plum: 'Plum' } satisfies Record<
    Color,
    string
  >,
  cards: {
    back: 'Kartu tertutup',
    wild: 'Liar',
    faces: {
      skip: 'Lewati',
      reverse: 'Balik arah',
      draw2: '+2',
      wild: 'Liar',
      wild4: 'Liar +4',
      dare: 'WANI!',
    },
  },

  setup: {
    title: 'Main di satu HP',
    names: 'Siapa aja yang main?',
    player: (number: number) => `Pemain ${number}`,
    matchLength: 'Mau main berapa lama?',
    pointsTarget: 'Target poin',
    houseRules: 'Aturan rumah',
    advanced: 'Aturan buat yang jago',
    handSize: 'Kartu di awal',
    callPenalty: 'Lupa teriak Siji, kena',
    cards: (count: number) => `${count} kartu`,
    turnTimer: 'Batas waktu mikir',
    duration: 'Durasi permainan',
    minutes: (count: number) => (count ? `${count} menit` : 'Bebas'),
    start: 'Gas, main!',
    addPlayer: 'Tambah teman',
    removePlayer: (number: number) => `Hapus pemain ${number}`,
  },
  createRoom: {
    title: 'Bikin room',
    names: 'Nama panggilanmu',
    seats: 'Berapa orang?',
    people: (count: number) => `${count} orang`,
    start: 'Bikin, lalu ajak teman',
    offline: 'Yah, internetnya putus. Cek koneksimu, terus coba lagi, ya.',
    failed: 'Aduh, roomnya belum jadi. Tunggu sebentar, terus coba lagi, ya.',
  },
  joinRoom: {
    title: (code: string) => `Gabung ke ${code}`,
    name: 'Nama panggilanmu',
    start: 'Ikut main!',
    watch: 'Nonton aja',
    watchNote: 'Mau lihat keseruannya dulu? Boleh banget.',
  },

  // Someone watching an online room without a seat.
  watch: {
    label: 'Lagi nonton',
    leave: 'Berhenti nonton',
    waiting: 'Sabar, sebentar lagi mulai',
    paused: (names: string) => `Tunggu, ${names} lagi nyambung ulang`,
    turnOf: (name: string) => `Giliran ${name}`,
    roundWinner: (name: string) => `${name} menang ronde ini!`,
    matchWinner: (name: string) => `${name} juaranya!`,
    scores: 'Skor',
    // Shown to players in the lobby and menu.
    count: (count: number) => `${count} orang lagi nonton`,
  },
  lobby: {
    title: 'Pesan tempat',
    qr: (code: string) => `Kode QR untuk room ${code}`,
    scanHint: 'Suruh temanmu scan ini, atau ketik kodenya di beranda.',
    share: 'Ajak teman',
    copied: 'Tautan tersalin, tinggal tempel!',
    shareTitle: 'Yuk, main Siji!',
    shareText: (code: string) => `Sini, main Siji bareng! Kode roomnya: ${code}`,
    ready: 'Siap tempur',
    emptySeat: 'Masih kosong',
    waiting: 'Buat siapa, ya?',
    rulesLabel: 'Aturan mainnya:',
    editRules: 'Ubah aturan',
    autoStart: 'Begitu temanmu masuk, langsung mulai!',
    start: 'Gas, main!',
    needTwo: 'Main sendirian sepi. Tunggu satu orang lagi, ya!',
    waitForHost: (name: string) => `Tinggal tunggu ${name} mulai`,
  },
  // The host closes the room for everyone, after a confirmation.
  closeRoom: {
    button: 'Tutup room',
    title: 'Yakin tutup room?',
    body: 'Semua orang ikut keluar, dan kode room ini nggak bisa dipakai lagi.',
    confirm: 'Ya, tutup',
    cancel: 'Nggak jadi',
  },
  // The host changes the rules of the next match, from the lobby or the results.
  rulesEditor: {
    title: 'Ubah aturan',
    note: 'Berlaku mulai match berikutnya, dan semua orang di room bisa lihat.',
    save: 'Oke, simpan',
  },
  rulesSummary: {
    match: { one: 'satu ronde', bestOf3: 'menang 2 dari 3' },
    points: (target: number) => `sampai ${target} poin`,
    duration: (minutes: number) => `paling lama ${minutes} menit`,
    handSize: (count: number) => `mulai dengan ${count} kartu`,
    stack: 'tumpuk +2 dan +4',
    wild4OnDraw2: '+4 boleh di atas +2',
    challenge: 'tantang liar +4',
    drawUntil: 'ambil sampai dapat',
    teams: 'main tim',
    punishment: 'hukuman Jujur atau Berani',
    dare: { off: null, together: 'kartu WANI! sekumpul', remote: 'kartu WANI! jarak jauh' },
    callPenalty: (count: number) => `lupa Siji ambil ${count}`,
    sevenZero: 'tukar tangan 7-0',
    timer: (seconds: number) => (seconds ? `giliran ${seconds} detik` : 'mikirnya santai'),
  },
  disconnected: {
    title: (name: string) => `Yah, ${name} hilang`,
    body: 'Tenang, permainan dijeda dan kartumu aman. Biasanya cuma layar HP-nya yang mati.',
    waitNote: 'Kalau waktunya habis, kamu boleh sudahi match dan jadi pemenang.',
    endNote: 'Waktunya habis. Kamu boleh sudahi match dan jadi pemenang!',
    countdown: (minutes: number, seconds: number) =>
      `${minutes}:${String(seconds).padStart(2, '0')}`,
    resendLink: 'Colek dia lagi',
    endMatch: 'Sudahi match',
    // Three or more players: the others may go on without whoever is away.
    waitNoteGoOn: 'Kalau waktunya habis, kalian boleh lanjut tanpa dia.',
    endNoteGoOn: 'Waktunya habis. Lanjut tanpa dia, yuk?',
    goOn: 'Lanjut tanpa dia',
    leave: 'Keluar dari room',
  },
  offline: {
    title: 'Eh, koneksinya putus',
    body: 'Lagi nyambung ulang… Tenang, kartumu aman.',
  },
  matchLengths: {
    one: 'Satu ronde',
    bestOf3: 'Menang 2x',
    points: 'Target poin',
  } satisfies Record<Rules['match'], string>,
  houseRules: {
    stack: { name: 'Tumpuk +2 dan +4', note: 'Balas pakai kartu yang sama' },
    challenge: { name: 'Tantang liar +4', note: 'Boleh bohong, siap ditantang' },
    drawUntil: { name: 'Ambil sampai dapat', note: 'Ambil terus sampai ketemu' },
    punishment: { name: 'Jujur atau Berani', note: 'Juara terakhir kena hukuman' },
    teams: { name: 'Main tim', note: 'Buat 4, 6, 8, atau 10 orang' },
    wild4OnDraw2: { name: '+4 di atas +2', note: 'Nyalakan Tumpuk dulu, ya' },
    sevenZero: { name: 'Tukar tangan 7-0', note: 'Main 7 atau 0, kartu pindah' },
  },
  // Whether the deck holds the WANI! cards, and which challenges they bring.
  dareRule: {
    title: 'Kartu WANI!',
    choices: { off: 'Nggak dulu', together: 'Sekumpul', remote: 'Jarak jauh' },
    notes: {
      off: 'Kartu jahil yang nantangin pemain berikutnya, dan yang lain jadi juri.',
      together: 'Buat yang duduk bareng, atau sambil video call.',
      remote: 'Cuma tantangan yang bisa dikerjakan lewat chat.',
    },
    unavailable: 'Butuh 3 orang atau lebih, dan nggak bisa bareng Main tim.',
  },
  // Two teams, named by letter.
  teams: {
    name: (team: number) => `Tim ${team === 0 ? 'A' : 'B'}`,
    with: (names: string) => `Kamu setim dengan ${names}`,
    mate: 'setim',
    needEven: 'Biar adil, main tim butuh 4, 6, 8, atau 10 orang',
    youWon: 'Timmu\nmenang!',
  },
  turnTimers: { 0: 'Santai aja', 20: '20 detik', 30: '30 detik' } satisfies Record<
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
    waitFor: (name: string) => `Sabar, ${name} lagi mikir`,
    matchNumber: (color: string, number: number) => `Cari warna ${color} atau angka ${number}`,
    matchSymbol: (color: string, symbol: string) => `Cari warna ${color} atau ${symbol}`,
    matchColor: (color: string) => `Cari warna ${color}`,
    playOrKeep: 'Wah, cocok! Mainkan atau simpan?',
    mustDraw: 'Nggak ada yang cocok? Ambil sini!',
    // Stamped on the table when an action card lands.
    stamps: {
      skip: 'Dilewati!',
      reverse: 'Putar balik!',
      draw2: '+2!',
      wild: 'Ganti warna!',
      wild4: '+4!',
      dare: 'WANI!',
    },
    yourHand: 'Kartumu',
    draw: 'Ambil kartu',
    keep: 'Simpan aja',
    call: 'Siji!',
    catch: 'Tangkap!',
    // The full name of the button above, read out.
    catchPlayer: (name: string) => `Tangkap! ${name}`,
    timeLeft: (seconds: number) => `Sisa waktu ${seconds} detik`,
    // The clock of a match with a time limit.
    matchTimeLeft: (time: string) => `Sisa waktu permainan ${time}`,
    timeUp: 'Waktu habis!',
    keyboardHint: 'Pilih pakai panah, mainkan pakai Enter',
  },

  // Online rooms only.
  chat: {
    title: 'Chat',
    open: 'Buka chat',
    openNew: (count: number) => `Buka chat, ${count} pesan baru`,
    close: 'Tutup chat',
    everyone: 'Semua pemain di room bisa baca',
    teamOnly: 'Rahasia! Cuma timmu yang bisa baca',
    team: 'Tim',
    messages: 'Pesan',
    empty: 'Masih sepi, nih. Sapa duluan, yuk!',
    input: 'Ketik di sini…',
    send: 'Kirim',
    quickLabel: 'Pesan cepat',
    quick: [
      '👍',
      '😂',
      '😭',
      '🔥',
      '🙏',
      'Woy, giliranmu!',
      'Buruan dong!',
      'Mantap!',
      'Aduh, kena!',
      'Ampun!',
      'Seru nih!',
    ],
  },

  // Short lines that pop up on the table for events the cards alone do not show.
  notices: {
    drew: (name: string, count: number) => `${name} ambil ${count} kartu`,
    kept: (name: string) => `${name} simpan kartunya`,
    called: (name: string) => `${name} teriak Siji!`,
    caught: (name: string, count: number) => `${name} ketahuan! Kena ${count} kartu`,
    caughtYou: (count: number) => `Yah, ketahuan! Kamu kena ${count} kartu`,
    swapped: 'Kartu kalian tertukar!',
    swappedBetween: (first: string, second: string) => `${first} dan ${second} tukar kartu`,
    passedAlong: 'Geser! Semua kartu pindah tangan',
    removed: (name: string) => `Dadah, ${name}!`,
    bluff: 'Hayo, ketahuan bohong!',
    noBluff: 'Ternyata jujur!',
    refused: (name: string, count: number) => `${name} nyerah, ambil ${count} kartu`,
    succeeded: (name: string) => `${name} berhasil!`,
    succeededYou: 'Kamu berhasil!',
    failed: (name: string, count: number) => `${name} gagal! Kena ${count} kartu`,
    failedYou: (count: number) => `Yah, gagal! Kamu kena ${count} kartu`,
    dropped: (name: string) => `${name} buang satu kartu`,
    reshuffled: 'Dek habis, dikocok lagi!',
    timeUp: 'Waktu habis! Giliran ini yang terakhir',
    tied: 'Seri! Lanjut sampai ada yang unggul',
  },

  menu: {
    title: 'Menu',
    resume: 'Lanjut, yuk!',
    howToPlay: 'Cara main',
    sound: 'Suara dan getar',
    music: 'Musik',
    leave: 'Udahan dulu',
  },

  // A 7 with the 7-0 rule and three or more players: who to swap hands with.
  swapPicker: {
    title: 'Tukar sama siapa?',
    note: 'Kartumu jadi punya dia, kartu dia jadi punyamu.',
    player: (name: string, count: number) => `${name}, ${count} kartu`,
    cancel: 'Nggak jadi',
  },

  colorPicker: {
    title: 'Mau warna apa?',
    opponentFollows: (name: string) => `${name} harus nurut pilihanmu`,
    yourCards: 'Sisa kartumu',
    cancel: 'Nggak jadi deh',
  },

  penalty: {
    title: (total: number) => `Kena +${total}!`,
    bluffQuestion: (name: string, color: string) =>
      `${name} minta warna ${color}. Bohong nggak, ya?`,
    pickedColor: (name: string, color: string) => `${name} pilih warna ${color}.`,
    gaveDraw: (name: string, total: number) => `Oleh-oleh dari ${name}: +${total}.`,
    challenge: 'Tantang dia!',
    challengeNote: (name: string, total: number) =>
      `Bohong: ${name} +${total}. Jujur: kamu +${total + 2}.`,
    stack: (label: string) => `Balas pakai ${label}`,
    stackNote: (name: string, total: number) => `${name} balas atau ambil ${total}!`,
    accept: (total: number) => `Ambil ${total} kartu`,
    acceptNote: 'Pasrah aja. Giliranmu lewat.',
    timeLeft: (seconds: number, total: number) =>
      `${seconds} detik lagi, terus otomatis ambil ${total}`,
  },

  passDevice: {
    turnOf: (name: string) => `Giliran ${name}`,
    handOver: 'Oper HP-nya dulu, dan jangan ngintip! Kartunya baru kebuka kalau tombolnya ditekan.',
    lastMove: (name: string, card: string) => `${name} barusan main ${card}`,
    reveal: 'Ini aku, buka!',
  },

  results: {
    youWon: 'Kamu\nmenang!',
    winner: (name: string) => `${name}\nmenang!`,
    roundOver: (round: number) => `Ronde ${round} beres`,
    matchOver: 'Match beres, seru banget!',
    // The match time ran out, so the points left in hand decided it.
    timeUp: 'Waktu habis! Sisa poin paling kecil menang.',
    timeUpTeams: (sides: string) => `Waktu habis! Sisa poin: ${sides}.`,
    teamPoints: (team: string, points: number) => `${team} ${points}`,
    nota: 'Nota Siji',
    roundPoints: (points: number) => `+${points} ronde ini`,
    target: (points: number) => `target ${points}`,
    roundsWon: 'kali menang',
    cardsOf: (name: string) => `Sisa kartu ${name}`,
    yourCards: 'Sisa kartumu',
    cardValue: (label: string, points: number) => `${label} ${points}`,
    noCards: 'Kartunya sudah ludes.',
    nextRound: 'Lanjut ronde berikutnya',
    playAgain: 'Main lagi, yuk!',
    nextRules: 'Aturan match berikutnya:',
    quit: 'Udahan dulu',
  },

  // The final places once a match is over.
  ranking: {
    title: 'Peringkat',
    place: (place: number) => `Juara ${place}`,
    yours: (place: number) => `Match beres, kamu juara ${place}!`,
    score: (score: number) => `skor ${score}`,
    tied: (score: number, points: number) => `skor ${score}, sisa ${points}`,
    left: (points: number) => `sisa ${points} poin`,
    finished: 'ludes!',
  },

  // The punishment after a match. The engine picks a card by its number in these lists, so both
  // hold exactly `punishmentCards` cards. Everything here is meant for all ages: nothing
  // dangerous, nothing costly, and nobody outside the game gets bothered.
  punishment: {
    title: 'Jujur atau Berani',
    for: (names: string) => `Hayo, ${names} kena hukuman!`,
    waiting: (names: string) => `Tunggu, ${names} lagi pilih jujur atau berani…`,
    kinds: { honest: 'Jujur', brave: 'Berani' },
    swap: 'Ganti kartu (cuma sekali)',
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

  // The challenges on the WANI! cards. The engine picks one by its number in this list, so the
  // order matters: the first `remoteDareChallenges` need only words, said aloud or typed in the
  // chat. All of them fit in 30 seconds, sitting down and without props, for all ages, and the
  // jury can tell whether they were done.
  dare: {
    for: (name: string) => `Tantangan buat ${name}`,
    // The player who dared may have left since; their name is empty then.
    daredYou: (from: string) => (from ? `${from} nantangin kamu!` : 'Kamu ditantang!'),
    youDared: (target: string) => `Kamu nantangin ${target}!`,
    dared: (from: string, target: string) =>
      from ? `${from} nantangin ${target}!` : `${target} ditantang!`,
    waitAnswer: (target: string) => `${target} lagi mikir, wani atau nyerah…`,
    accept: 'Wani!',
    acceptNote: (count: number) => `Berhasil: buang 1 kartu. Gagal: ambil ${count}.`,
    refuse: 'Nyerah deh',
    refuseNote: (count: number) => `Ambil ${count} kartu, giliranmu lewat.`,
    perform: 'Tunjukkan!',
    watchThem: (target: string) => `Ayo, ${target}!`,
    jurorsWatch: 'Kerjakan sekarang. Juri lagi menilai!',
    judge: 'Kamu jurinya. Berhasil nggak, nih?',
    agree: 'Tonton bareng, sepakat, terus tekan satu:',
    notJuror: 'Kamu yang nantangin, jadi nggak ikut menilai.',
    voteIn: 'Suaramu masuk! Tunggu juri lain, ya.',
    success: 'Berhasil!',
    fail: 'Gagal!',
    votes: (count: number, total: number) => `${count} dari ${total} juri sudah menilai`,
    youWon: 'Kamu berhasil!',
    won: (target: string) => `${target} berhasil!`,
    failed: (target: string) => `Yah, ${target} gagal!`,
    drew: (count: number) => `Ambil ${count} kartu, deh.`,
    keptLast: 'Kartunya tinggal satu, jadi nggak ada yang dibuang.',
    handBack: (target: string) => `Balikin HP-nya ke ${target}. Yang lain jangan ngintip!`,
    showHand: 'Lihat kartuku',
    pick: 'Pilih 1 kartu buat dibuang. Bebas!',
    drop: (card: string) => `Buang ${card}`,
    dropNone: 'Pilih kartunya dulu',
    waitDrop: (target: string) => `${target} lagi pilih kartu buat dibuang.`,
    timeLeft: (seconds: number) => `${seconds} detik lagi`,
    timeToAnswer: (seconds: number) => `${seconds} detik lagi, terus dianggap nyerah`,
    timeToDrop: (seconds: number) => `${seconds} detik lagi, terus hadiahnya hangus`,
    challenges: [
      'Jual kerupuk melempem ke juri. Berhasil kalau ada juri yang bilang "beli".',
      'Kamu ketahuan makan lemper milik penantangmu. Beri tiga alasan, makin lama makin ngawur.',
      'Lanjutkan jadi pantun berima untuk penantangmu: "Beli klepon di pinggir kali…"',
      'Umumkan sandal jepitmu hilang sebelah, sesedih mungkin, tanpa menyebut kata "sandal".',
      'Rayu galon kosong supaya mau diisi lagi. Harus memuat kata "tutup" dan "tumpah".',
      'Jawab tiga pertanyaan juri hanya dengan nama makanan.',
      'Ceritakan pagimu dalam tiga kalimat. Tiap kalimat harus berakhir dengan "gara-gara ayam".',
      'Selipkan kata "cilok" ke tiga judul film terkenal. Berhasil kalau semua judul aslinya tertebak.',
      'Buat kepanjangan SIJI yang menggambarkan penantangmu, satu kata untuk tiap huruf.',
      'Jelaskan cara mandi kepada alien tanpa kata "air", "sabun", dan "badan".',
      'Pidato kemenangan: kamu juara lomba makan kerupuk. Wajib berterima kasih kepada tiga benda mati.',
      'Ramal nasib penantangmu besok. Harus memuat "kecoak", "tukang parkir", dan "untung besar".',
      'Kamu kucing yang memecahkan vas. Bela diri dalam tiga kalimat, semuanya diakhiri "meong".',
      'Buat tiga nama warung bakso yang bikin orang batal makan.',
      'Ceritakan dongeng Kancil dalam tiga kalimat, tapi semua tokohnya pegawai kantor.',
      'Buat gosip tentang kambing dalam lima kata yang semuanya berawalan huruf K.',
      'Sebutkan lima kalimat yang jangan sampai diucapkan saat kondangan.',
      'Sebutkan dua kejadian konyolmu yang nyata dan satu karangan. Berhasil kalau ada juri yang salah tebak.',
      'Beri ulasan bintang satu untuk kasurmu sendiri, seperti pelanggan yang marah besar.',
      'Ceritakan kisah seram dalam tiga kalimat. Hantunya harus sebuah lemper.',

      // From here on the jury has to see or hear the player.
      'Ucapkan "aku lemper paling memesona" lima kali dengan wajah serius. Gagal kalau kamu tersenyum.',
      'Tatap penantangmu selama 20 detik sambil menggembungkan pipi. Gagal kalau kamu tertawa duluan.',
      'Nyanyikan satu bait "Balonku" dengan semua huruf hidup diganti "o", tanpa tertawa.',
      'Tanpa suara, peragakan hewan yang sedang main HP. Berhasil kalau hewannya tertebak.',
      'Ucapkan "ular melingkar di atas pagar bundar" tiga kali sambil memonyongkan bibir, tanpa salah.',
      'Nyanyikan reff lagu terkenal hanya dengan suara kucing. Berhasil kalau judulnya tertebak.',
      'Buat salah satu pemain tertawa dalam 20 detik, tanpa bicara dan tanpa menyentuh.',
      'Perankan kucing dan tikus yang bertengkar soal tagihan listrik, dua-duanya olehmu, 20 detik tanpa jeda.',
      'Tepuk kepala dan usap perut bersamaan sambil menyanyikan "Cicak di Dinding" sampai habis.',
      'Tirukan motor tua dengan mulutmu: susah menyala, jalan, lalu mogok. Gagal kalau kamu tertawa.',
      'Bertengkar dengan penantangmu 15 detik, hanya dengan kata "cilok". Gagal kalau kamu tertawa duluan.',
      'Jawab lima pertanyaan pemain lain hanya dengan kata "kecoak", tanpa tertawa.',
      'Ucapkan satu kalimat konyol tanpa suara. Berhasil kalau ada yang bisa membaca gerak bibirmu.',
      'Peragakan bersin dalam gerak lambat selama 10 detik, lengkap dengan suaranya, tanpa tertawa.',
      'Bacakan prakiraan cuaca sambil menangis seperti bayi selama 15 detik, tanpa berhenti.',
      'Pejamkan mata. Satu pemain bilang "permisi, paket" dengan suara aneh. Tebak siapa orangnya.',
      'Tirukan lima gerakan konyol buatan penantangmu, berurutan, tanpa salah dan tanpa tertawa.',
      'Lamar benda terdekatmu selama 15 detik seperti di film romantis, tanpa tertawa.',
      'Tertawalah seperti kakek, bayi, kuda, dan hantu. Gagal kalau kamu tertawa sungguhan.',
      'Suit melawan penantangmu, dua kali menang. Yang kalah tiap babak harus mengembik.',
    ],
  },

  // Printed in the terminal by the offline LAN server (`pnpm lan`).
  lan: {
    running: 'Siji LAN sudah nyala!',
    open: 'Buka alamat ini di laptop dan semua HP. Wi-Fi atau hotspotnya harus sama, ya:',
    scan: 'Atau scan aja pakai kamera HP:',
    noNetwork:
      'Laptopnya belum nyambung ke Wi-Fi atau hotspot. Sambungkan dulu, terus jalankan lagi. Buat sementara:',
    noBuild: 'Hasil build web nggak ketemu. Jalankan pakai pnpm lan dari akar proyek, ya.',
    stop: 'Sudah selesai? Tekan Ctrl+C.',
  },

  // The download page of the Siji Host app (/unduh).
  download: {
    title: 'Siji Host',
    intro:
      'Nggak ada internet? Tetap bisa main! Satu HP Android jadi tuan rumah dan nyalakan hotspot, HP lain tinggal buka browser. Cuma HP tuan rumah yang perlu pasang aplikasi ini, dan iPhone juga boleh ikut.',
    button: 'Unduh APK',
    size: 'Android 8 ke atas · sekitar 2,8 MB',
    install: {
      title: 'Cara memasang',
      steps: [
        'Tekan Unduh APK di HP Android, terus buka file siji-host.apk dari notifikasi unduhan.',
        'HP-nya nolak karena sumber tidak dikenal? Buka Setelan dari pesan itu, lalu izinkan browser memasang aplikasi.',
        'Kembali, terus tekan Pasang. Kalau Play Protect nanya, pilih tetap pasang.',
      ],
    },
    use: {
      title: 'Cara main',
      steps: [
        'Buka Siji Host. Belum nyambung ke Wi-Fi? Tekan Nyalakan hotspot.',
        'Teman-teman scan QR Wi-Fi, terus QR alamat Siji, lalu isi nama.',
        'Tekan Main di browser, terus bikin room kayak biasa. Jangan tutup Siji Host selama main, ya.',
      ],
    },
    update: 'Ada versi baru? Pasang aja di atas yang lama, nggak perlu dihapus dulu.',
  },

  // The Siji Host app's own screen (/host), shown in the app while it runs the server.
  host: {
    title: 'Siji Host',
    running: 'Warung buka!',
    address: 'Alamat Siji di Wi-Fi ini',
    scanHint: 'HP lain tinggal scan QR ini, atau ketik alamatnya di browser.',
    copy: 'Salin alamat',
    copied: 'Alamat tersalin!',
    sameWifi: 'Ingat, semua HP harus di Wi-Fi yang sama, ya.',
    noNetwork:
      'HP ini belum nyambung ke Wi-Fi. Sambungkan dulu, atau jadikan HP ini hotspot buat teman-teman. Tenang, kuotamu aman.',
    startHotspot: 'Nyalakan hotspot',
    stopHotspot: 'Pakai Wi-Fi yang ada',
    wifiStep: 'Sambung ke Wi-Fi ini',
    wifiQr: (name: string) => `QR Wi-Fi ${name}`,
    wifiName: 'Nama Wi-Fi',
    wifiPassword: 'Sandi',
    wifiHint: 'Scan pakai kamera, atau pilih nama ini di pengaturan Wi-Fi terus ketik sandinya.',
    noInternet: 'HP bilang Wi-Fi ini tanpa internet? Nggak apa-apa, tetap sambungkan.',
    openStep: 'Buka Siji',
    scanAfterWifi: 'Sudah nyambung ke Wi-Fi di atas? Baru scan yang ini.',
    open: 'Main di browser',
    youToo: 'Kamu juga main dari browser, sama kayak teman-temanmu.',
    stop: 'Matikan server',
    qr: (address: string) => `QR alamat ${address}`,
    rooms: 'Room aktif',
    noRooms: 'Masih sepi. Begitu ada yang bikin room, muncul di sini.',
    room: (code: string) => `Room ${code}`,
    status: {
      waiting: 'Nunggu pemain',
      playing: 'Lagi main',
      paused: 'Dijeda',
      over: 'Beres',
    },
    seats: (taken: number, seats: number, spectators: number) =>
      [`${taken} dari ${seats} kursi`, spectators > 0 && `${spectators} penonton`]
        .filter(Boolean)
        .join(' · '),
    away: 'hilang',
    watch: 'Nonton',
    watchRoom: (code: string) => `Tonton room ${code}`,
    update: (version: string) => `Siji Host ${version} sudah keluar!`,
    updateHint:
      'Unduh lewat internet, terus pasang di atas versi ini. Room yang lagi jalan ikut tertutup, ya.',
    updateButton: 'Perbarui',
    version: (version: string) => `Versi ${version}`,
  },

  // Android resources of the Siji Host app, written to strings.xml by apps/android/build.sh.
  android: {
    appName: 'Siji Host',
    failed:
      'Yah, servernya nggak bisa nyala. Tutup aplikasi lain yang memakai port 3000, lalu buka lagi.',
    notificationChannel: 'Server Siji',
    notificationText: 'Warung buka! Ketuk untuk lihat alamatnya.',
    hotspotFailed:
      'Hotspotnya nggak mau nyala. Matikan hotspot biasa dan nyalakan lokasi, lalu coba lagi. Atau pakai Wi-Fi yang sudah ada.',
    hotspotPermission: 'Siji Host perlu izin perangkat sekitar buat menyalakan hotspot.',
    updateDownloading: 'Mengunduh pembaruan Siji Host',
    updateFailed: 'Yah, pembaruannya gagal diunduh. Cek internet, lalu coba lagi.',
  },

  errors: {
    not_your_turn: 'Sabar, belum giliranmu.',
    illegal_card: 'Kartu itu belum bisa dimainkan.',
    illegal_action: 'Eits, belum bisa sekarang.',
    stale_rev: 'Tenang, langkahmu sudah masuk.',
    bad_message: 'Servernya bingung. Coba lagi, ya.',
    room_full: 'Yah, roomnya sudah penuh.',
    room_not_found:
      'Room itu nggak ketemu, atau sudah tutup. Room tutup sendiri kalau kosong 30 menit atau servernya mati. Cek lagi kodenya, atau bikin room baru, yuk!',
    rate_limited: 'Wah, semangat banget! Istirahat sebentar, terus coba lagi.',
    room_closed: 'Roomnya sudah ditutup host. Makasih sudah main!',
    spectators_full: 'Yah, kursi penontonnya sudah penuh.',
    chat_too_fast: 'Pelan-pelan, jempolnya istirahat dulu sebentar.',
  } satisfies Record<ErrorCode, string>,
} as const;
