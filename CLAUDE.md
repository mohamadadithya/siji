# Siji

Game kartu cepat untuk dua orang di browser. UI berbahasa Indonesia.

## Baca dulu

- `docs/desain-teknis.md`: perilaku, aturan, state, protokol. Kalau ada yang berbeda dengan gambar, dokumen ini yang benar.
- `docs/tugas.md`: urutan kerja dan tanda selesai. Kerjakan satu tahap, lalu berhenti untuk ditinjau.
- `docs/layar/*.png`: tampilan akhir tiap layar. Sumber markup dengan nilai persisnya ada di `docs/layar-sumber/*.dc.html`.
- `apps/web/src/cards/`: gambar kartu yang berlaku. Karakter jajanan pasar di `snacks.ts`, motif batik di `batik.ts`, susunannya di `cards.ts`. `referensi/` berisi gambar lama sebagai arsip.

`docs/layar-sumber` hanya acuan. Formatnya bukan Svelte, jadi jangan diimpor atau dijalankan.

## Stack

pnpm workspaces, TypeScript strict, Svelte 5 (runes) + Vite, Cloudflare Workers + Durable Objects lewat PartyServer, PartySocket, Valibot, Vitest, fast-check, Playwright. Cek dokumentasi versi terbaru sebelum memakai API PartyServer dan Wrangler.

## Perintah

Jalankan dari akar proyek. Butuh Node 24 dan pnpm 12.

- `pnpm dev`: web di `http://localhost:5173`, room di `http://localhost:8787`. Vite meneruskan `/api` dan `/parties` ke room, jadi buka web saja.
- `pnpm test`: semua tes Vitest, sekitar 1,5 menit karena 10.000 match acak. Tes room jalan di workerd lewat `@cloudflare/vitest-plugin`. Satu paket: `pnpm test --project @siji/engine`. Satu file: `pnpm exec vitest run packages/engine/test/rules.test.ts`
- `pnpm check`: ESLint, cek format Prettier, lalu cek tipe tiap paket
- `pnpm build`: build web, lalu bundel room dengan `wrangler deploy --dry-run`. Worker room ikut menyajikan hasil build web
- `pnpm release`: build web lalu deploy Worker `siji` ke Cloudflare. Butuh `wrangler login`, dan isi `SITE_URL` dengan alamat publik supaya pratinjau tautan bergambar
- `pnpm lan`: build web, lalu nyalakan server LAN offline di port 3000 (`PORT` untuk menggantinya). Terminal menampilkan alamat IP laptop dan QR untuk HP
- `pnpm test:e2e`: Playwright memainkan ketiga panjang match di satu HP dan satu match online di dua browser, di layar 390 × 844, sekitar 10 menit dengan dua worker (hemat memori; `--workers=4` lebih cepat). Web disajikan dari hasil build lewat `vite preview`. Tangkapan layar tiap layar: tambahkan `SCREENSHOT_DIR=<folder>`
- `pnpm format`: rapikan semua file
- `pnpm --filter @siji/web site-images`: buat ulang ikon layar utama dan gambar pratinjau tautan di `apps/web/public/` dari aplikasi yang berjalan. Nyalakan `pnpm dev` dulu
- `pnpm --filter @siji/web music`: render ulang musik dan jingle di `apps/web/src/assets/music/` dari `apps/web/scripts/music.mjs`. Butuh ffmpeg dengan libopus dan libmp3lame
- `pnpm android`: build web dan bundel room, lalu buat APK Siji Host di `apps/android/build/siji-host.apk` tanpa Gradle (skrip `apps/android/build.sh`). Butuh JDK 17 dan Android SDK di `~/Library/Android/sdk` (atau `ANDROID_HOME`) dengan platform `android-37.1` dan build-tools 37.0.0. Pasang ke HP: `adb install -r apps/android/build/siji-host.apk`
- `pnpm android:release`: sama seperti `pnpm android`, tetapi APK ditandatangani kunci rilis menjadi `apps/android/build/siji-host-<versi>.apk`. Kunci dibuat sekali dengan `sh apps/android/release-key.sh` (`~/.android/siji-release.jks`, sandi di Keychain macOS dengan nama layanan `siji-release`). Naikkan `versionCode` dan `versionName` di `apps/android/build.sh` untuk setiap APK yang dibagikan
- Rilis Siji Host: naikkan versi di `apps/android/build.sh`, commit, lalu push tag `v<versionName>` (misalnya `git tag v1.0 && git push origin v1.0`). Workflow `.github/workflows/release-android.yml` membangun APK bertanda tangan dan melampirkannya ke GitHub Release tag itu. Butuh secret `SIJI_KEYSTORE_BASE64` (isi `.jks` dalam base64) dan `SIJI_KEY_PASS`
- `pnpm --filter @siji/lan bundle`: bundel inti room (`apps/lan/src/host.ts`) menjadi satu file `apps/lan/dist/room-host.js` untuk sandbox JavaScript di aplikasi Android
- `pnpm --filter @siji/room types`: buat ulang tipe `Env` setelah `wrangler.jsonc` berubah

## Aturan yang tidak boleh dilanggar

- `packages/engine` murni: tanpa dependensi, `Date`, `Math.random`, timer, atau I/O. Acak hanya dari `rngState`.
- Klien hanya mengirim niat. Server memvalidasi semua pesan dan memutuskan hasil.
- `PlayerView` tidak pernah berisi kartu lawan, isi dek, atau `bluff`. Satu-satunya pengecualian: `revealed` berisi sisa kartu lawan di fase `roundOver` dan `matchOver`, untuk layar Hasil. Harus ada tes untuk ini.
- State disimpan ke SQLite sebelum server membalas langkah.
- UI hanya bicara ke interface `Transport`, tidak tahu mode apa yang aktif.
- Kode yang memakai PartyServer ada di satu file adapter saja.
- Nama, logo, dan gambar kartu UNO tidak dipakai di kode, UI, metadata, maupun aset.
- Semua teks UI ada di satu file, tidak tersebar di komponen.

## Kebiasaan

- Semua kode dalam bahasa Inggris: identifier, nama file dan komponen, komentar, nama tes, dan pesan error. Teks UI (di `apps/web/src/strings.ts`) dan dokumen tetap berbahasa Indonesia. Nama warna `koral`, `kunyit`, `laut`, dan `plum` adalah nama kartu, jadi tidak diterjemahkan.
- Semua pasangan warna lulus WCAG 2.2 AA: teks 4,5:1, komponen dan indikator fokus 3:1. Warna hanya lewat token di `apps/web/src/tokens.css`, dan `apps/web/src/contrast.test.ts` memeriksanya.

- Tulis tes skenario sebelum mengubah aturan di engine.
- Area sentuh minimal 44 px, semua aksi bisa lewat keyboard, dan `prefers-reduced-motion` dihormati.
- Kalau dokumen tidak menjawab sesuatu yang mengubah aturan main, tanya dulu. Untuk detail lain, pilih yang paling sederhana dan catat di `docs/keputusan.md`.
- Jangan menambah fitur di luar cakupan rilis pertama.
