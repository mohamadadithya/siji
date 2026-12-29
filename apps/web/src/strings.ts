import type { Color, ErrorCode, Rules } from '@siji/engine';

// Every piece of UI text lives in this file. The UI language is Indonesian.
export const strings = {
  title: 'Siji',
  tagline: 'Kartu cepat untuk dua orang. Buang semua kartumu lebih dulu.',
  playOnOneDevice: 'Main di satu HP',
  back: 'Kembali',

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
    playerNames: 'Nama pemain',
    player: (number: number) => `Pemain ${number}`,
    matchLength: 'Panjang match',
    houseRules: 'Aturan rumah',
    turnTimer: 'Batas waktu giliran',
    start: 'Mulai main',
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
  } satisfies Record<ErrorCode, string>,
} as const;
