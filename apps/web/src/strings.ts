import type { Color, Rules } from '@siji/engine';
import type { ErrorCode } from '@siji/protocol';

// Every piece of UI text lives in this file. The UI language is Indonesian.
export const strings = {
  title: 'Siji',
  tagline: 'Kartu cepat untuk dua orang. Buang semua kartumu lebih dulu.',
  playOnOneDevice: 'Main di satu HP',
  back: 'Kembali',

  home: {
    createRoom: 'Buat room',
    roomCode: 'Kode room',
    join: 'Gabung',
    invalidCode: 'Kode room terdiri dari 5 huruf dan angka.',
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
    houseRules: 'Aturan rumah',
    turnTimer: 'Batas waktu giliran',
    start: 'Mulai main',
  },
  createRoom: {
    title: 'Buat room',
    names: 'Namamu',
    start: 'Buat dan undang teman',
    offline: 'Tidak ada internet. Periksa koneksimu, lalu coba lagi.',
    failed: 'Room belum bisa dibuat. Coba lagi sebentar lagi.',
  },
  joinRoom: {
    title: (code: string) => `Gabung room ${code}`,
    name: 'Namamu',
    start: 'Masuk room',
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
    autoStart: 'Mulai otomatis begitu temanmu masuk',
  },
  rulesSummary: {
    match: { one: 'satu ronde', bestOf3: 'menang 2 dari 3', points500: 'sampai 500 poin' },
    stack: 'tumpuk +2 dan +4',
    challenge: 'tantang liar +4',
    drawUntil: 'ambil sampai dapat',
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
    leave: 'Keluar dari room',
  },
  offline: {
    title: 'Koneksi terputus',
    body: 'Menyambung ulang… Kartumu aman di server.',
  },
  matchLengths: {
    one: 'Satu\nronde',
    bestOf3: 'Menang 2\ndari 3',
    points500: 'Sampai\n500 poin',
  } satisfies Record<Rules['match'], string>,
  houseRules: {
    stack: { name: 'Tumpuk +2 dan +4', note: 'Balas dengan kartu yang sama' },
    challenge: { name: 'Tantang liar +4', note: 'Boleh menggertak, boleh ditantang' },
    drawUntil: { name: 'Ambil sampai dapat', note: 'Terus ambil sampai ada yang cocok' },
  },
  turnTimers: { 0: 'Mati', 20: '20 detik', 30: '30 detik' } satisfies Record<
    Rules['timer'],
    string
  >,

  table: {
    cardCount: (count: number) => `${count} kartu`,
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
    yourHand: 'Kartumu',
    draw: 'Ambil kartu',
    keep: 'Simpan kartu',
    call: 'Siji!',
    catch: (name: string) => `Tangkap ${name}!`,
    timeLeft: (seconds: number) => `Sisa waktu ${seconds} detik`,
  },

  menu: {
    title: 'Menu',
    resume: 'Lanjut main',
    leave: 'Keluar dari match',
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
    target: 'target 500',
    roundsWon: 'ronde dimenangkan',
    cardsOf: (name: string) => `Sisa kartu ${name}`,
    yourCards: 'Sisa kartumu',
    cardValue: (label: string, points: number) => `${label} ${points}`,
    noCards: 'Kartunya habis.',
    nextRound: 'Ronde berikutnya',
    playAgain: 'Main lagi',
    quit: 'Selesai main',
  },

  errors: {
    not_your_turn: 'Belum giliranmu.',
    illegal_card: 'Kartu itu tidak bisa dimainkan sekarang.',
    illegal_action: 'Belum bisa melakukan itu sekarang.',
    stale_rev: 'Langkahmu sudah tercatat.',
    bad_message: 'Pesan tidak dikenali server.',
    room_full: 'Room itu sudah penuh.',
    room_not_found: 'Kode room tidak ditemukan.',
  } satisfies Record<ErrorCode, string>,
} as const;
