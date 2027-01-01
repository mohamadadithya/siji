import type { ActionKind, Color, Rules } from '@siji/engine';
import type { ErrorCode } from '@siji/protocol';

// Every piece of UI text lives in this file. The UI language is Indonesian.
const botLevels = { easy: 'Gampang', normal: 'Biasa', hard: 'Jago' };

// A real minus sign, as wide as the plus.
const minus = (value: number | string) => String(value).replace('-', '−');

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
    // The example match, one caption per scene in `lib/demos.ts`.
    demo: {
      title: 'Lihat contohnya',
      me: 'Kamu',
      rival: 'Lawan',
      won: 'Menang!',
      play: 'Putar',
      pause: 'Jeda',
      again: 'Ulangi',
      previous: 'Adegan sebelumnya',
      next: 'Adegan berikutnya',
      sums: {
        pair: '4 + 1 = 5',
        taken: '6 − 8 teh = −2',
        run: '5, bukan 11',
        end: '5 − 8 teh = −3',
      },
      captions: {
        siji: [
          'Di meja ada Laut 7. Kamu punya Laut 3: warnanya sama, jadi boleh dimainkan.',
          'Kartumu pindah ke meja. Sekarang giliran lawan.',
          'Lawan main Plum 3. Warnanya beda, tapi angkanya sama, jadi boleh.',
          'Nggak punya warna plum atau angka 3? Ambil satu kartu dari dek.',
          'Dapat Kunyit 3, dan ternyata cocok. Langsung mainkan!',
          'Lawan main Kunyit 5, warnanya sama.',
          'Saatnya kartu jahil! Tambah dua bikin lawan ambil 2 kartu, dan kamu jalan lagi.',
          'Kartumu tinggal satu? Buruan teriak Siji!',
          'Kartu terakhir keluar. Yang kartunya habis duluan menang!',
        ],
        ngitung: [
          'Di etalase ada 7, dan kamu punya 7. Angkanya sama, jadi cocok.',
          'Masih giliranmu. Etalase satunya 5, dan kartumu 4 + 1 = 5. Dua kartu juga boleh!',
          'Tiga kartu keluar dalam satu giliran. Sisa satu? Teriak Siji!',
          'Kartu yang sudah dicocokkan diganti kartu baru. Lawan mencocokkan 8 dengan 8.',
          'Giliranmu, tapi 9 nggak cocok sama 6 atau 10. Ambil satu dari dek: dapat 3.',
          'Masih nggak ada yang cocok? Taruh satu kartumu di etalase.',
          'Lawan mencocokkan 6 dan 10 dalam satu giliran.',
          'Muncul 9 di etalase! Kartu terakhirmu cocok, dan kamu menang.',
        ],
        nolak: [
          'Ada dua piring jajanan. Angkanya bikin kenyang, dan yang paling nggak kenyang menang.',
          'Nggak mau? Tolak! Bayar 1 teh, taruh di salah satu piring. Tehmu jadi 6.',
          'Lawan ikut nolak dan bayar 1 teh. Teh di piring makin banyak.',
          'Sekarang untung! Kamu ambil Laut 6 dan 2 teh di atasnya. Tiap teh mengurangi kenyang 1.',
          'Datang Laut 5, urut sama Laut 6 punyamu. Lawan nolak, jadi bisa kamu ambil!',
          'Kamu ambil. Kartu sewarna yang urut cukup dihitung yang terkecil: 5, bukan 11.',
          'Lawan nolak lagi? Teriak Siji! Sekali seronde, pemain berikutnya wajib ambil.',
          'Lawan terpaksa ambil Koral 9 dan 3 teh di atasnya.',
          'Dek habis dan sisa satu piring: hitung! Kamu −3, lawan 9 − 7 = 2. Kamu menang!',
        ],
        sijido: [
          'Semua pion mulai di gerobak, dan cuma angka 6 yang bisa mengeluarkannya.',
          'Kamu dapat 6! Satu pion keluar. Jalan pakai 6 juga dapat lempar sekali lagi.',
          'Lemparan kedua dapat 4, jadi pionmu jalan 4 petak.',
          'Lawan dapat 3, padahal semua pionnya masih di gerobak. Gilirannya lewat.',
          'Beberapa giliran kemudian, pion lawan ada 5 petak di depanmu.',
          'Dapat 5, pas di petaknya. Gusur! Dia balik ke gerobak, dan kamu dapat lempar sekali lagi.',
          'Kamu dapat 4, padahal petak bintang yang aman cuma 1 langkah lagi.',
          'Teriak Siji! Dadunya jadi 1, dan pionmu aman di petak bintang.',
          'Tiga pionmu sudah pulang. Yang terakhir di lorong warnamu, kurang 2 langkah. Dadunya harus pas!',
          'Dapat 2, pas! Pionnya masuk ke tengah. Semua pulang, kamu menang!',
        ],
      },
    },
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
        `Kartu ini bisa main kapan aja dan kamu pilih warnanya. Pemain berikutnya dapat tantangan: wani atau nyerah? Nyerah ambil ${refused}. Wani tapi gagal ambil ${failed}. Wani dan berhasil boleh buang 1 kartu bebas! Yang menilai semua pemain lain, kecuali yang nantangin. Kalau cuma berdua, yang nantangin jadi jurinya. "Sekumpul" buat yang duduk bareng atau video call, "Jarak jauh" buat yang cuma bisa chat. Waktu juri bisa kamu atur.`,
      adult:
        'Pilihannya muncul kalau kartu WANI! nyala. Warungnya pindah ke pasar malam, dan isi kartu WANI! serta Jujur atau Berani jadi genit dan nakal. Semua yang masuk room harus bilang dulu kalau sudah 18 tahun ke atas. Nggak bisa diganti setelah room dibuat.',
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

    racing: {
      intro:
        'Balapan pulang! Bawa keempat pionmu keliling pasar sekali, dan gusur yang menghalangi.',
      roll: {
        title: '1. Lempar, lalu jalan',
        text: 'Tiap giliran, ketuk dadunya sekali, lalu ketuk satu pion buat jalan sebanyak angkanya. Semua pion mulai di gerobak, dan cuma angka 6 yang bisa mengeluarkannya. Jalan pakai 6 dapat lempar sekali lagi, tapi 6 tiga kali berturut-turut bikin giliranmu hangus. Nggak ada pion yang bisa jalan? Giliranmu lewat.',
      },
      kick: {
        title: '2. Gusur lawan',
        text: 'Berhenti pas di petak pion lawan? Dia balik ke gerobaknya, dan kamu dapat lempar sekali lagi. Di petak panah, petak bintang, dan lorong pulang, nggak ada yang bisa digusur. Dua pionmu di satu petak jadi benteng: lawan boleh lewat dan berhenti di situ, tapi nggak bisa menggusur.',
      },
      shout: {
        title: '3. Teriak Siji!',
        text: 'Ubah dadumu jadi angka 1 sebelum jalan. Kamu mulai dengan satu Siji!, dan dapat lagi kalau digusur. Ikon toa di gerobak tandanya Siji! pemain itu belum dipakai.',
      },
      finish: {
        title: '4. Pulang semua, menang!',
        text: 'Setelah satu putaran, pion belok ke lorong warnanya sendiri, dan di sana nggak bisa digusur. Buat masuk ke tengah papan, angkanya harus pas. Kelebihan? Pion itu diam dulu. Tiap pion yang pulang juga dapat bonus lempar sekali. Yang keempat pionnya pulang duluan menang.',
      },
    },
    // The parts that are different in Siji Ngitung.
    refusing: {
      intro:
        'Kamu lagi di hajatan, dan tuan rumah nawarin jajanan terus. Yang paling nggak kekenyangan menang!',
      choose: {
        title: '1. Ambil atau tolak',
        text: 'Pilih satu dari dua piring. Ambil: kartu dan semua teh di atasnya jadi milikmu. Tolak: bayar 1 teh, taruh di piring mana aja. Semua mulai dengan 7 teh. Kalau habis, kamu nggak bisa nolak lagi.',
      },
      count: {
        title: '2. Hitung kenyangmu',
        text: 'Jumlahkan angka kartumu, lalu kurangi 1 untuk tiap teh yang tersisa. Kartu sewarna yang angkanya urut cukup dihitung yang terkecil. Jadi tiga kartu ini cuma bernilai 4:',
      },
      shout: {
        title: '3. Teriak Siji!',
        text: 'Sekali seronde, paksa pemain berikutnya ambil satu piring. Dia boleh balas pakai Siji! miliknya, jadi yang kena pemain sesudahnya.',
      },
      houseRules: '5. Aturan rumah',
      finish: {
        title: '4. Kapan selesainya?',
        text: 'Begitu dek habis dan di meja tinggal siji piring. Seri? Yang kartunya paling sedikit menang, lalu yang tehnya paling banyak. Di awal ronde beberapa kartu disisihkan, jadi kartu yang kamu tunggu belum tentu ada.',
      },
    },
    counting: {
      intro:
        'Modalnya cuma bisa ngitung! Habiskan kartumu duluan sebelum yang lain. Semua mulai dengan 7 kartu.',
      match: {
        title: '1. Cocokkan angkanya',
        // Shown with the two ways in bold.
        text: [
          'Pilih satu kartu di etalase, lalu keluarkan ',
          'satu kartu yang angkanya sama',
          ' atau ',
          'dua kartu yang jumlahnya pas',
          '. Warnanya bebas.',
        ],
        onShelf: 'Kartu di etalase:',
        examples: { same: 'Angka sama', sum: '4 + 3 = 7', none: '5 + 4 = 9' },
        more: 'Masih ada yang cocok? Lanjut terus di giliran yang sama, asal kartu etalasenya beda.',
      },
      draw: {
        title: '2. Nggak ada yang cocok?',
        text: 'Ambil satu kartu dari dek. Kalau jadi ada yang cocok, langsung cocokkan. Kalau tetap nggak ada, taruh satu kartumu di etalase.',
      },
      special: {
        title: '3. Kartu sakti dan bonus sewarna',
        two: { name: 'Loro', note: 'Selalu bernilai 2, dan warnanya ikut kartu lain.' },
        any: {
          name: 'Bebas',
          note: 'Jadi angka berapa aja dari 1 sampai 10, pokoknya pas. Warnanya tetap.',
        },
        one: {
          name: 'Satu kartu, sewarna',
          note: 'Warnanya sama dengan kartu etalase? Di akhir giliran, taruh 1 kartu lagi.',
        },
        pair: {
          name: 'Dua kartu, semuanya sewarna',
          note: 'Taruh 1 kartu lagi, dan pemain berikutnya langsung ambil 1!',
        },
      },
      duration:
        'Khusus satu ronde. Waktunya habis? Selesaikan giliran itu, lalu hitung poin sisa kartu: yang paling kecil menang! Angka sesuai angkanya, Loro 20, Bebas 40. Seri? Yang kartunya paling sedikit. Masih seri juga? Main terus sampai ada yang unggul.',
    },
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
      two: 'Loro',
      any: 'Bebas',
    },
  },

  // Which game the match is.
  games: {
    title: 'Mau main apa?',
    names: {
      siji: 'Siji',
      ngitung: 'Siji Ngitung',
      nolak: 'Siji Nolak',
      sijido: 'Siji-do',
      juragan: 'Siji Juragan',
    } satisfies Record<Rules['game'], string>,
    notes: {
      siji: 'Cocokkan warna atau angka, plus kartu jahil.',
      ngitung: 'Cocokkan angka di etalase, pakai satu kartu atau jumlah dua kartu.',
      nolak: 'Ambil jajanannya, atau bayar teh untuk menolak. Yang paling tidak kenyang menang.',
      sijido: 'Balapan pulang pakai dadu. Pion lawan di petak yang sama kena gusur!',
      juragan: 'Keliling pasar, beli lapak, tarik sewa. Yang paling kaya saat pasar tutup menang.',
    } satisfies Record<Rules['game'], string>,
    tooMany: (game: string, limit: number) => `${game} cuma muat ${limit} orang.`,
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
    board: { near: 'jarak dekat', middle: 'jarak sedang', far: 'jarak jauh' },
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
    juryTime: (seconds: number) =>
      `juri menilai ${seconds < 60 ? `${seconds} detik` : `${seconds / 60} menit`}`,
    adult: 'versi 18+',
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
      off: 'Kartu jahil yang nantangin pemain berikutnya. Yang lain jadi juri. Main berdua? Penantangnya yang menilai.',
      together: 'Buat yang duduk bareng, atau sambil video call.',
      remote: 'Cuma tantangan yang bisa dikerjakan lewat chat.',
    },
    juryTime: 'Waktu juri',
    juryChoice: (seconds: number) => (seconds < 60 ? `${seconds} detik` : `${seconds / 60} menit`),
    unavailable: 'Nggak bisa bareng Main tim, soalnya jurinya jadi berpihak.',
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
    everyone: 'Semua pemain',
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
    } as Partial<Record<ActionKind, string>>,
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

  // The table of Siji Ngitung.
  counting: {
    shelf: 'Etalase',
    matchedWith: (card: string, others: string) => `${card}, sudah dicocokkan dengan ${others}`,
    partner: (card: string) => `${card}, bisa jadi pasangannya`,
    number: (value: string) => `Angka ${value}`,
    // "4 + 3 = 7"; a Bebas card makes the sum a range
    sum: (cards: string[], total: string) => `${cards.join(' + ')} = ${total}`,
    range: (low: number, high: number) => `${low} sampai ${high}`,
    find: 'Cari angka yang sama, atau dua kartu yang jumlahnya pas',
    findMore: 'Masih ada yang cocok. Lanjut atau selesai?',
    pickTarget: (sum: string) => `${sum}. Ketuk kartu yang cocok di etalase!`,
    pickPartner: (sum: string) => `${sum}. Tambah satu kartu bertanda\u00a0+`,
    draw: 'Nggak ada yang cocok. Ambil satu kartu, yuk!',
    stillNothing: 'Belum cocok juga. Tekan Selesai, lalu taruh 1 kartu',
    done: 'Mantap! Tekan Selesai',
    doneBonus: (count: number) => `Sewarna! Tekan Selesai, lalu taruh ${count} kartu lagi`,
    putHint: (count: number) => `Pilih ${count} kartu buat ditaruh di etalase`,
    endTurn: 'Selesai',
    put: 'Taruh',
    sameColor: 'Sewarna!',
    keyboardHint: 'Pilih kartu pakai panah dan Enter, cocokkan pakai 1 sampai 6',
  },

  // Online rooms only.
  bots: {
    title: 'Lawan bot',
    names: 'Nama panggilanmu',
    cast: ['Tumpeng', 'Klepon', 'Lemper', 'Onde-onde', 'Cenil', 'Cilok', 'Putu', 'Serabi', 'Lupis'],
    you: 'Kamu',
    count: 'Berapa bot?',
    bots: (count: number) => `${count} bot`,
    level: 'Seberapa jago?',
    levels: botLevels,
    notes: {
      easy: 'Sering asal pilih, dan suka lupa teriak Siji!',
      normal: 'Mainnya wajar, sesekali meleset.',
      hard: 'Mikir tiap langkah, dan nggak pernah lupa Siji!',
    },
    against: (level: keyof typeof botLevels) => `Lawan bot: ${botLevels[level]}`,
    start: 'Gas, lawan!',
  },
  // Siji Nolak.
  refusing: {
    plates: 'Piring',
    tea: (count: number) => `${count} teh`,
    full: (value: number | string) => `Kenyang ${minus(value)}`,
    deck: (count: number) => (count > 0 ? `Sisa ${count}` : 'Dek habis'),
    take: 'Ambil',
    refuse: 'Tolak',
    takePlate: (card: string, tea: number, effect: string) =>
      `Ambil ${card} dan ${tea} teh, kenyang ${minus(effect)}`,
    refusePlate: (card: string) => `Tolak, taruh 1 teh di ${card}`,
    choose: 'Ambil satu, atau bayar 1 teh buat nolak',
    forced: 'Kena Siji! Wajib ambil satu piring',
    forcedAnswer: 'Kena Siji! Ambil satu piring, atau balas pakai Siji!',
    forcedOther: (name: string) => `Kena Siji! ${name} wajib ambil satu`,
    noTea: 'Tehnya habis. Harus ambil satu piring',
    noTeaShout: 'Tehnya habis. Ambil satu piring, atau teriak Siji!',
    shouted: 'Siji! sudah dipakai',
    shoutedButton: 'Terpakai',
    canShout: 'masih punya Siji!',
    everyone: 'Semua jajanan',
    close: 'Tutup',
    yourDishes: 'Jajananmu',
    dishesOf: (name: string) => `Jajanan ${name}`,
    sum: (points: number, tea: number, full: number) =>
      `Kartu ${points}, dikurangi ${tea} teh: kenyang ${minus(full)}`,
    keyboardHint: 'Ambil pakai 1 dan 2, tolak pakai Q dan W',
  },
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
  // The board of Siji-do, by how far it is to get home.
  boards: {
    title: 'Jarak pulang',
    names: { near: 'Dekat', middle: 'Sedang', far: 'Jauh' },
    notes: {
      near: 'Papan kecil, sekali putar 28 petak. Paling cepat beres.',
      middle: 'Sekali putar 36 petak.',
      far: 'Papan ludo ukuran biasa, sekali putar 52 petak. Paling lama.',
    },
  },
  // Siji-do.
  racing: {
    die: (value: number) => `Dadu ${value}`,
    yard: (name: string, inCart: number, home: number, canShout: boolean) =>
      `${name}: ${inCart} di gerobak, ${home} pulang, ${canShout ? 'masih punya Siji!' : 'Siji! sudah dipakai'}`,
    // Read out for the board. `left`: the steps to go for each pawn on it.
    places: (name: string, left: number[]) =>
      left.length > 0
        ? `Pion ${name} di jalur, sisa ${left.join(', ')} petak`
        : `${name} tidak punya pion di jalur`,
    homeCount: (count: number) => `${count} pulang`,
    stepsLeft: (steps: number) => `Sisa ${steps}`,
    sum: (home: number, steps: number) =>
      steps > 0 ? `${home} pion pulang, sisa ${steps} petak` : 'Semua pion sudah pulang',
    yourPawns: 'Pionmu',
    pawn: (number: number, what: string) => `Pion ${number}, ${what}`,
    pawnHome: (number: number) => `Pion ${number}, sudah pulang`,
    inCart: 'Gerobak',
    ahead: (die: number) => `Maju ${die}`,
    leave: 'Keluar',
    goHome: 'Pulang!',
    kickWho: (names: string) => `Gusur ${names}!`,
    roll: 'Lempar dadu',
    shout: (die: number) => `Siji! Ubah dadu ${die} jadi 1`,
    rolling: 'Dadunya lagi muter...',
    rollFirst: 'Ketuk dadunya',
    rollAgain: 'Bonus lempar! Ketuk dadunya sekali lagi',
    pickPawn: (die: number) => `Ketuk pion buat jalan ${die}`,
    movesAlone: (die: number) => `Cuma satu pilihan, jalan ${die}`,
    keyboardHint: 'Lempar pakai D, pilih pion pakai 1 sampai 4',
  },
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
    matched: (name: string, count: number) => `${name} mencocokkan ${count} kartu`,
    sameColorYou: (name: string) => `${name} dapat sewarna! Kamu ambil 1 kartu`,
    placed: (name: string) => `${name} taruh 1 kartu di etalase`,
    took: (name: string, card: string, tea: number) =>
      tea > 0 ? `${name} ambil ${card} dan ${tea} teh` : `${name} ambil ${card}`,
    refusedPlate: (name: string, card: string) => `${name} nolak ${card}`,
    forced: (name: string, next: string) => `${name} teriak Siji! ${next} wajib ambil`,
    forcedYou: (name: string) => `${name} teriak Siji! Kamu wajib ambil`,
    rolled: (name: string, die: number) => `${name} dapat ${die}`,
    stuck: (name: string, die: number) => `${name} dapat ${die}, nggak bisa jalan`,
    thirdSix: (name: string) => `${name} dapat 6 tiga kali, giliran hangus`,
    thirdSixYou: 'Dapat 6 tiga kali, giliranmu hangus!',
    stuckYou: (die: number) => `Dapat ${die}, nggak ada pion yang bisa jalan`,
    madeOne: (name: string, die: number) => `${name} teriak Siji! Dadu ${die} jadi 1`,
    kicked: (name: string, victim: string) => `${name} menggusur ${victim}!`,
    kickedYou: (name: string) => `Yah, digusur ${name}! Siji!-mu kembali`,
    pawnHome: (name: string) => `Satu pion ${name} pulang!`,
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
    // Siji Ngitung; `drawn`: cards the matches made the next player draw
    lastMatches: (name: string, count: number, drawn: number) => {
      if (count === 0) return `${name} nggak punya yang cocok`;
      const penalty = drawn > 0 ? ` Ada yang sewarna, jadi kamu ambil ${drawn} kartu!` : '';
      return `${name} barusan mencocokkan ${count} kartu.${penalty}`;
    },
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
    full: (value: number) => `kenyang ${minus(value)}`,
    tiedFull: (score: number, value: number) => `skor ${score}, kenyang ${minus(value)}`,
    pawns: (count: number) => `sisa ${count} pion`,
    allHome: 'pulang semua!',
    tiedPawns: (score: number, count: number) => `skor ${score}, sisa ${count} pion`,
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
        'Apa alasan paling konyol yang pernah kamu pakai untuk datang terlambat?',
        'Lagu apa yang diam-diam sering kamu putar, tapi malu mengakuinya?',
        'Kapan terakhir kali kamu menangis, dan karena apa?',
        'Apa makanan yang kamu pura-pura suka supaya tidak menyinggung yang memasak?',
        'Apa hal paling memalukan yang pernah terjadi padamu di sekolah?',
        'Pernahkah kamu curang waktu main kartu? Ceritakan.',
        'Apa barang paling tidak berguna yang pernah kamu beli?',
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
        'Apa hadiah yang pernah kamu terima, tapi tidak kamu suka?',
        'Apa keputusan yang paling ingin kamu ulang?',
        'Hal apa yang baru kamu bisa lakukan setelah besar, padahal orang lain sudah bisa sejak kecil?',
        'Berapa jam kamu menatap layar HP kemarin? Cek, lalu sebutkan.',
        'Apa mimpi paling aneh yang masih kamu ingat?',
        'Apa pujian yang paling membuatmu senang sampai sekarang?',
        'Kalau punya sepuluh juta hari ini, apa yang pertama kamu beli?',
        'Apa yang kamu lakukan kalau sedang sendirian di rumah?',
        'Hal baik apa tentang pemain di sebelahmu yang belum pernah kamu katakan?',
        // The last three need a group.
        'Siapa di permainan ini yang paling susah kamu kalahkan?',
        'Kalau bisa bertukar hidup sehari dengan pemain lain di sini, kamu pilih siapa?',
        'Kebiasaan siapa di sini yang diam-diam kamu tiru?',
      ],
      brave: [
        'Nyanyikan reff lagu anak-anak dengan gaya penyanyi rock.',
        'Tirukan suara tiga hewan pilihan pemain lain.',
        'Bicara dengan logat penyiar radio selama dua menit.',
        'Berjoget 20 detik tanpa musik.',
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
        'Pakai benda terdekat sebagai topi sampai match berikutnya mulai.',
        'Jelaskan aturan Siji dalam 20 detik tanpa menyebut kata "kartu".',
        'Bicara tanpa huruf "a" selama satu menit.',
        'Bergaya seperti model majalah dengan tiga pose berbeda.',
        'Ceritakan lelucon. Kalau tidak ada yang tertawa, ceritakan satu lagi.',
        'Lakukan sepuluh lompat bintang sambil menghitung keras-keras.',
        // The last three need a group.
        'Tirukan salah satu pemain sampai yang lain bisa menebak siapa.',
        'Ucapkan nama semua pemain dari belakang ke depan.',
        'Nyanyikan nama setiap pemain dengan nada lagu "Selamat Ulang Tahun".',
      ],
    },
  },

  // The challenges on the WANI! cards. The engine picks one by its number in this list, so the
  // order matters: the first `remoteDareChallenges` need only words, said aloud or typed in the
  // chat. All of them fit in 30 seconds, sitting down and without props, for all ages, and the
  // jury can tell whether they were done. After them come the ones for two
  // players and then the ones for a crowd, each with the chat first.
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
    challengerJudges: (from: string) => `${from} yang menilai. Jujur, ya!`,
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

      // For two players: the one who dares is the jury. These work in the chat.
      'Sambung kata dengan penantangmu: suku kata terakhir jadi awal kata berikutnya. Berhasil kalau ia buntu duluan.',
      'Bergantian sebut nama gorengan dengan penantangmu. Berhasil kalau ia mengulang atau diam lima detik.',
      'Penantangmu memikirkan satu hewan. Tebak hewannya dengan paling banyak tujuh pertanyaan ya atau tidak.',
      'Jawab lima pertanyaan penantangmu tanpa kata "ya", "tidak", dan "nggak".',
      'Penantangmu memilih satu huruf. Buat kalimat lima kata yang semuanya berawalan huruf itu.',
      'Tebak angka 1 sampai 20 pilihan penantangmu dalam empat tebakan. Ia cuma bilang "naik" atau "turun".',
      'Sebutkan dua fakta nyata dan satu karangan tentangmu. Berhasil kalau penantangmu salah tebak.',
      'Balas tiga kalimat penantangmu dengan kalimat yang berima, makin lama makin ngawur.',
      'Penantangmu menyebut tiga benda. Buat cerita tiga kalimat yang memuat semuanya dan berakhir dengan "lalu aku dipecat".',
      'Penantangmu menuduhmu mencuri gorengan. Beri lima alibi, dan semuanya harus menyebut nama hewan.',

      // For two players in one place.
      'Adu tatap dengan penantangmu. Berhasil kalau ia tertawa atau berkedip duluan.',
      'Suit melawan penantangmu, dua kali menang. Yang kalah tiap babak harus berkokok.',
      'Penantangmu bebas melucu 20 detik tanpa menyentuhmu. Berhasil kalau kamu tidak tersenyum sama sekali.',
      'Jadi cermin: tirukan semua gerakan penantangmu selama 20 detik. Gagal kalau kamu salah arah atau tertawa.',
      'Nyanyikan "Cicak di Dinding" sampai habis selagi penantangmu menyanyikan "Balonku". Gagal kalau kamu terbawa.',
      'Penantangmu menunjuk lima benda di sekitar kalian. Sebut semuanya dengan nama yang salah, tanpa jeda.',
      'Pejamkan mata, lalu sebutkan lima benda yang ada di dekat penantangmu. Gagal kalau ada yang salah.',
      'Penantangmu berjoget sambil menghitung mundur dari 15. Tatap dia sampai habis tanpa tertawa.',
      'Tirukan tiga irama tepuk tangan penantangmu, makin lama makin panjang, tanpa salah.',
      'Sambil duduk, angkat kedua kaki dari lantai bersama penantangmu. Berhasil kalau kakinya turun duluan.',

      // For a crowd of six or more. These work in the chat.
      'Beri setiap pemain julukan nama jajanan pasar. Gagal kalau ada yang terlewat atau sama.',
      'Tiap juri menyebut satu kata. Rangkai semuanya jadi satu cerita, tanpa ada yang terlewat.',
      'Bagikan peran di sinetron azab kepada semua pemain, satu kalimat per orang.',
      'Kamu pembawa acara kondangan. Sambut semua pemain satu per satu, lengkap dengan isi amplopnya.',
      'Tiga pemain masing-masing memberi satu pertanyaan. Jawab ketiganya dalam satu kalimat saja.',
      'Pilih satu pemain diam-diam, lalu beri tiga petunjuk konyol. Berhasil kalau paling sedikit dua juri menebaknya.',
      'Buat pantun yang memuat nama tiga pemain.',
      'Perahu bocor, cuma muat separuh pemain. Pilih siapa yang ikut, dan beri alasan konyol untuk tiap orang.',
      'Bagi semua pemain jadi tim tahu dan tim tempe, dengan alasan berbeda untuk tiap orang.',
      'Tiap juri melarang satu kata. Ceritakan sarapanmu dalam tiga kalimat tanpa memakai satu pun.',

      // For a crowd in one place.
      'Pimpin semua pemain membuat gelombang seperti penonton bola, dua putaran tanpa putus.',
      'Jadi dirigen: bagi pemain jadi ayam, kambing, dan bebek, lalu mainkan satu bait "Balonku".',
      'Tatap semua pemain satu per satu, tiga detik tiap orang. Gagal kalau kamu tertawa.',
      'Semua pemain melucu bersamaan selama 15 detik. Berhasil kalau kamu tidak tersenyum.',
      'Buat paling sedikit tiga pemain tertawa dalam 30 detik, tanpa menyentuh siapa pun.',
      'Pejamkan mata. Tiga pemain mengembik bergantian. Tebak paling sedikit dua orangnya.',
      'Sebut nama semua pemain searah jarum jam dalam satu napas, lalu ulangi ke arah sebaliknya.',
      'Pejamkan mata, lalu sebutkan warna baju empat pemain dengan benar.',
      'Tirukan gaya khas tiga pemain. Berhasil kalau ketiganya tertebak.',
      'Ajari semua pemain irama tepuk tangan buatanmu. Berhasil kalau semuanya kompak empat putaran.',
    ],
  },

  // The version for adults: the same game at the night market, with cards of its own. They are
  // cheeky, never explicit: no undressing, touching or drinking, nobody outside the game gets
  // bothered, and every one can be laughed off. The numbers follow the same order and counts as
  // the regular cards.
  adult: {
    name: 'Versi 18+',
    note: 'Pindah ke pasar malam, isi kartunya jadi nakal',
    confirmTitle: 'Khusus 18 tahun ke atas',
    confirmAll: 'Isinya genit dan nakal. Semua yang ikut main sudah 18 tahun ke atas?',
    confirmHost:
      'Isinya genit dan nakal. Kamu sudah 18 tahun ke atas? Temanmu juga ditanya waktu masuk.',
    confirm: 'Ya, 18+',
    cancel: 'Nggak jadi',
    roomTitle: 'Room ini 18+',
    roomNote: 'Isi kartunya genit dan nakal. Masuk cuma kalau kamu sudah 18 tahun ke atas, ya.',
    join: 'Saya 18+, gabung',
    watch: 'Saya 18+, nonton',
    challenges: [
      'Rayu penantangmu dengan gombalan bertema gorengan. Berhasil kalau ada juri yang bilang "aduh".',
      'Tulis pesan "kangen" ke mantan khayalan, lalu tutup dengan alasan kenapa pesannya salah kirim.',
      'Sebutkan tiga tanda seseorang belum bisa melupakan mantannya. Yang ketiga harus dari pengalamanmu.',
      'Buat bio aplikasi kencan untuk penantangmu: tiga kalimat, menjual, dan sedikit memalukan.',
      'Jelaskan cara makan pisang goreng dengan nada paling menggoda, tanpa kata "pisang" dan "makan".',
      'Jawab tiga pertanyaan juri seolah kamu baru ketahuan selingkuh dari tukang nasi goreng.',
      'Buat pantun genit untuk salah satu juri. Baris terakhirnya harus memuat kata "bantal".',
      'Akui satu hal bodoh yang pernah kamu lakukan demi gebetan. Berhasil kalau ada juri yang malu mendengarnya.',
      'Tolak ajakan balikan dari mantan khayalan dalam tiga kalimat, semuanya memakai istilah parkir.',
      'Sebutkan lima kalimat yang terdengar mesum, padahal cuma soal memasak.',
      'Tebak tipe idaman penantangmu dalam tiga ciri. Berhasil kalau ia mengaku satu saja benar.',
      'Buat tiga alasan kenapa kamu masih mengintip akun mantan jam dua pagi.',
      'Rayu petugas pinjol supaya cicilanmu diputihkan. Harus memuat kata "sayang" dan "jatuh tempo".',
      'Beri ulasan bintang dua untuk kencan pertama terburukmu, nyata atau karangan.',
      'Ceritakan malam pertama tanpa jeda iklan: tiga kalimat, dan ternyata soal langganan film.',
      'Buat tiga kode rahasia untuk "ayo pulang, aku bosan" saat kondangan bersama pasangan.',
      'Sebutkan dua kejadian asmaramu yang nyata dan satu karangan. Berhasil kalau ada juri yang salah tebak.',
      'Buat judul dan sinopsis sinetron tengah malam tentang tukang galon dan ibu kos.',
      'Kirim gombalan yang bagian akhirnya malah menagih utang. Berhasil kalau ada juri yang tertawa.',
      'Sebutkan lima nama kontak samaran yang cocok untuk gebetan supaya tidak ketahuan.',

      // From here on the jury has to see or hear the player.
      'Ucapkan "mas, galonnya sudah basah" tiga kali dengan suara mendesah. Gagal kalau kamu tertawa.',
      'Tatap penantangmu 20 detik dengan tatapan paling menggoda. Gagal kalau kamu tertawa duluan.',
      'Bacakan resep mi instan dengan suara penyiar radio tengah malam, 20 detik tanpa tertawa.',
      'Berkedip genit ke setiap juri, satu per satu. Gagal kalau kamu tertawa sebelum selesai.',
      'Tirukan suara orang mengangkat galon ke dispenser selama 10 detik, tanpa tertawa.',
      'Lamar penantangmu dengan cincin khayalan, lalu putuskan dia dalam 15 detik yang sama.',
      'Buat salah satu juri salah tingkah dalam 20 detik, hanya dengan kata-kata dan tatapan.',
      'Perankan pasangan yang bertengkar sambil berbisik karena mertua ada di kamar sebelah, 20 detik.',
      'Berjalan seperti model majalah dewasa edisi daster, lalu berpose tiga kali tanpa tertawa.',
      'Telepon khayalan: mantan mengajak balikan, tetapi bosmu ada di sebelah. Mainkan 20 detik.',
      'Makan camilan khayalan seolah itu adegan iklan es krim paling seksi. Gagal kalau kamu tertawa.',
      'Jawab lima pertanyaan pemain lain hanya dengan "tergantung kamu maunya apa", tanpa tertawa.',
      'Tirukan tiga gaya orang mabuk asmara. Berhasil kalau juri bisa menebak satu saja.',
      'Nyanyikan reff lagu dangdut dengan suara berbisik paling mesra, tanpa tertawa.',
      'Goda benda terdekatmu sampai seolah ia tersipu, 15 detik penuh, tanpa jeda.',
      'Pejamkan mata. Satu pemain bilang "kamu sudah tidur?" dengan suara genit. Tebak siapa orangnya.',
      'Peragakan tanpa suara: pulang diam-diam jam tiga pagi. Berhasil kalau ada yang menebaknya.',
      'Beri pengakuan dosa kecil soal asmara dengan gaya pembaca berita, tanpa tersenyum.',
      'Bilang "aku bisa jelaskan" dengan empat perasaan: panik, genit, marah, dan mengantuk.',
      'Suit melawan penantangmu, dua kali menang. Yang kalah tiap babak harus menggombali pemenangnya.',

      // For two players: the one who dares is the jury. These work in the chat.
      'Balas-balasan gombalan dengan penantangmu. Berhasil kalau ia tertawa atau kehabisan gombalan duluan.',
      'Jawab lima pertanyaan penantangmu soal mantan tanpa kata "dia", "mantan", dan "sayang".',
      'Sebutkan dua kisah asmaramu yang nyata dan satu karangan. Berhasil kalau penantangmu salah tebak.',
      'Penantangmu memilih satu kata. Buat pantun genit yang berakhir dengan kata itu.',
      'Penantangmu memilih jumlah mantan khayalannya, 1 sampai 20. Tebak dalam empat kali, ia cuma bilang "lebih" atau "kurang".',
      'Balas lima kalimat biasa dari penantangmu seperti pacar yang cemburu. Tidak boleh ada balasan yang sama.',
      'Penantangmu menyebut tiga benda dapur. Selipkan semuanya ke dalam satu gombalan.',
      'Bergantian sebut alasan putus paling konyol. Berhasil kalau penantangmu mengulang atau diam lima detik.',
      'Penantangmu memilih satu pekerjaan. Rayu dia dengan tiga istilah dari pekerjaan itu.',
      'Penantangmu jadi mantan yang mengajak balikan. Tolak tiga kali tanpa kata "tidak", "nggak", dan "maaf".',

      // For two players in one place.
      'Adu tatapan paling menggoda. Berhasil kalau penantangmu tertawa atau membuang muka duluan.',
      'Suit melawan penantangmu, dua kali menang. Yang kalah tiap babak harus memanggil pemenangnya "sayangku".',
      'Penantangmu menggombalimu selama 20 detik. Berhasil kalau kamu tidak tersenyum dan tidak membuang muka.',
      'Bergantian ucapkan "kamu sudah makan?", makin lama makin genit. Berhasil kalau penantangmu tertawa duluan.',
      'Kamu ketahuan pulang jam tiga pagi. Jawab lima pertanyaan penantangmu tanpa jeda dan tanpa tertawa.',
      'Berkedip genit tiap kali penantangmu bertepuk tangan, selama 20 detik. Gagal kalau ada yang terlewat.',
      'Penantangmu menunjuk lima benda di sekitar kalian. Puji semuanya seperti memuji gebetan, tanpa tertawa.',
      'Bisikkan menu warteg semesra mungkin sambil menatap penantangmu, 15 detik. Gagal kalau kamu tertawa.',
      'Jadi cermin: tirukan semua pose genit penantangmu selama 20 detik. Gagal kalau kamu tertawa.',
      'Bertengkar mesra dengan penantangmu 15 detik, hanya dengan kata "sayang". Gagal kalau kamu tertawa duluan.',

      // For a crowd of six or more. These work in the chat.
      'Beri setiap pemain judul film romantis tengah malam. Tidak boleh ada yang sama.',
      'Jodohkan semua pemain dengan benda di warung, lengkap dengan alasan kenapa cocok.',
      'Buat satu gombalan yang memuat nama tiga pemain sekaligus.',
      'Tebak siapa di sini yang paling sering mengintip akun mantan. Berhasil kalau orangnya mengaku.',
      'Pilih satu pemain diam-diam, lalu buat iklan jodohnya. Berhasil kalau paling sedikit dua juri menebaknya.',
      'Kamu mak comblang. Promosikan tiga pemain, masing-masing dengan satu kelebihan dan satu aib ringan.',
      'Tiap juri menyebut satu kata. Rangkai semuanya jadi surat cinta, tanpa ada yang terlewat.',
      'Beri semua pemain nama samaran di kontak HP supaya pacarmu tidak curiga. Tidak boleh ada yang sama.',
      'Tiga pemain jadi mantanmu dan bertanya "kenapa putus?". Beri mereka alasan yang berbeda-beda.',
      'Ramal nasib asmara setiap pemain, satu kalimat per orang, makin lama makin nakal.',

      // For a crowd in one place.
      'Pejamkan mata. Tiga pemain bergantian bilang "sayang" dengan suara aneh. Tebak paling sedikit dua orangnya.',
      'Semua pemain menggombalimu bersamaan selama 15 detik. Berhasil kalau kamu tidak tersenyum.',
      'Buat paling sedikit tiga pemain tersipu atau tertawa dalam 30 detik, hanya dengan kata-kata.',
      'Tirukan gaya merayu tiga pemain. Berhasil kalau ketiganya tertebak.',
      'Pimpin semua pemain bilang "cieee" dari berbisik sampai paling keras, lalu berhenti serentak saat kamu mengepalkan tangan.',
      'Audisi jodoh: tiga pemain merayumu bergantian. Tolak semuanya dengan alasan berbeda, tanpa tertawa.',
      'Nyanyikan lagu dangdut mesra sambil menatap semua pemain bergiliran. Gagal kalau kamu tertawa.',
      'Cinta segitiga: pilih dua pemain, lalu perankan orang yang ketahuan oleh keduanya selama 20 detik.',
      'Ucapkan "kita cuma teman" ke setiap pemain dengan perasaan berbeda. Gagal kalau ada yang sama.',
      'Perkenalkan semua pemain seperti pembawa acara kencan, dengan suara paling menggoda dan tanpa tertawa.',
    ],
    punishments: {
      honest: [
        'Siapa mantan yang akunnya masih sering kamu intip?',
        'Apa gombalan paling memalukan yang pernah kamu kirim, dan apa balasannya?',
        'Apa kebohongan terbesar yang pernah kamu ucapkan saat pendekatan?',
        'Berapa lama rekor terpendekmu berpacaran, dan kenapa berakhir?',
        'Apa hal paling nekat yang pernah kamu lakukan demi gebetan?',
        'Apa kebiasaan seseorang yang langsung membuatmu ilfil?',
        'Apa kebiasaan seseorang yang diam-diam membuatmu langsung suka?',
        'Pernah pura-pura tidur supaya tidak perlu membalas pesan? Dari siapa?',
        'Apa alasan paling jahat yang pernah kamu pakai untuk memutuskan hubungan?',
        'Siapa nama samaran gebetanmu di kontak HP, dulu atau sekarang?',
        'Kapan terakhir kali kamu cemburu, dan apakah alasannya masuk akal?',
        'Kencan terburukmu seperti apa? Ceritakan bagian yang paling memalukan.',
        'Kalau harus berkencan dengan tokoh publik semalam saja, kamu pilih siapa?',
        'Apa pesan tengah malam yang paling kamu sesali paginya?',
        'Pernah punya dua gebetan sekaligus? Bagaimana cara mengatur jadwalnya?',
        'Apa bagian dari dirimu yang menurutmu paling menggoda?',
        'Apa hal yang kamu sembunyikan dari orang tuamu sampai sekarang?',
        'Pernah salah sebut nama pasangan? Ceritakan akibatnya.',
        'Berapa pengeluaran terbesarmu untuk orang yang akhirnya tidak jadi?',
        'Lagu apa yang langsung mengingatkanmu pada mantan?',
        'Apa rahasia kantor atau kampus yang paling gatal ingin kamu ceritakan? Tanpa nama, ya.',
        'Hubungan tanpa status: pernah, sedang, atau jangan sampai? Kenapa?',
        'Apa hal romantis yang menurut orang lain manis, tetapi menurutmu geli?',
        'Siapa orang yang seharusnya tidak kamu taksir, tetapi terlanjur?',
        'Apa isi pencarian terakhir di HP-mu yang berani kamu bacakan?',
        'Kalau mantanmu menulis ulasan tentangmu, berapa bintangnya dan apa isinya?',
        'Apa kalimat yang paling ampuh membuatmu luluh?',
        // The last three need a group.
        'Siapa di sini yang paling mungkin balikan dengan mantannya? Jelaskan alasannya.',
        'Pernah naksir pasangan atau mantan temanmu? Cukup jawab pernah atau tidak, lalu ceritakan sedikit.',
        'Menurutmu siapa di sini yang paling jago merayu, dan siapa yang paling payah?',
      ],
      brave: [
        'Gombali pemenang match ini selama 20 detik, tanpa tertawa.',
        'Bacakan pesan terakhir yang kamu kirim dengan suara paling menggoda.',
        'Perankan adegan putus paling dramatis dengan benda di dekatmu.',
        'Buat pengakuan cinta untuk galon, kipas angin, atau kasurmu selama 20 detik.',
        'Bicara dengan suara mendesah sampai ronde pertama match berikutnya selesai.',
        'Tulis bio aplikasi kencanmu sejujur-jujurnya, lalu bacakan.',
        'Berjoget paling genit selama 15 detik tanpa musik.',
        'Buat iklan yang menjual dirimu sebagai pasangan dalam 20 detik. Sebutkan juga cacat produknya.',
        'Panggil semua pemain "sayang" sampai match berikutnya selesai.',
        'Nyanyikan lagu galau dengan gaya orang yang baru diputuskan lima menit lalu.',
        'Berpose seperti sampul novel romantis selama 10 detik, tatapan jauh ke depan.',
        'Ceritakan kisah cintamu yang gagal seperti komentator sepak bola.',
        'Baca aturan pakai sampo dengan gaya adegan ranjang film lama.',
        'Biarkan pemenang menentukan nama panggilan mesramu sampai match berikutnya selesai.',
        'Tirukan tiga gaya tidur mantan khayalanmu, lengkap dengan suaranya.',
        'Perankan orang yang ketahuan pasangan sedang membuka aplikasi kencan, 20 detik.',
        'Buat pantun nakal tentang juara terakhir, yaitu kamu sendiri.',
        'Jual kasur bekas dengan rayuan maut. Pembelinya pemain di sebelahmu.',
        'Ucapkan "aku tidak butuh siapa-siapa" lima kali, makin lama makin menangis.',
        'Perankan mertua galak yang mewawancarai pemenang match ini, tiga pertanyaan.',
        'Tunjukkan gaya mendekati gebetan di kondangan. Pemain di sebelahmu jadi gebetannya, tanpa disentuh.',
        'Bacakan daftar belanja seperti surat cinta.',
        'Buat jingle untuk mantan terburukmu, tanpa menyebut nama.',
        'Tatap pemain yang tepat di atas peringkatmu 15 detik sambil menggigit bibir. Jangan tertawa.',
        'Ceritakan lelucon dewasa paling sopan yang kamu tahu. Kalau tidak ada yang tertawa, ulangi.',
        'Tirukan suara tetangga kos yang paling mengganggu. Yang lain menebak ia sedang apa.',
        'Umumkan status hubunganmu dengan gaya juru bicara istana.',
        // The last three need a group.
        'Tirukan cara salah satu pemain merayu. Yang lain menebak siapa.',
        'Beri setiap pemain satu gombalan. Tidak boleh ada yang sama.',
        'Kedipkan mata ke setiap pemain sambil menyebut kelebihannya.',
      ],
    },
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
    adult_room: 'Room ini khusus 18 tahun ke atas.',
    spectators_full: 'Yah, kursi penontonnya sudah penuh.',
    chat_too_fast: 'Pelan-pelan, jempolnya istirahat dulu sebentar.',
  } satisfies Record<ErrorCode, string>,
} as const;
