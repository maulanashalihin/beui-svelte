# beUI Svelte (be-ui-svelte)

Port Svelte 5 dari [beUI](https://beui.dev) (repo `../be-ui`, React).
Distribusi sama seperti versi React & React Native: **copy-paste source**
via registry — bukan npm package. Repo ini adalah sumbernya; situs beUI
menyinkronkannya menjadi catalog + endpoint `/svelte/r/*`.

Status: **Portasi penuh berjalan** — spike Phase 1 lolos evaluasi dan semua
kategori sedang diport (205 slug registry React). Sudah terport & terverifikasi
visual (playwright-cli): fondasi Phase 2 lengkap (layers, focus trap/modal
scope, scroll-lock, row cursor, presence, i18n messages, sound system 48 suara),
button family + action buttons, tooltip, action-swap, text/number group,
form primitives (switch/checkbox/radio/select/input), slider family +
wheel-picker + OTP, micro-interactions (28), tabs/collapsible/bouncy-accordion/
pagination/theme-toggle, layout family (card/alert/avatar/aspect/marquee/tilt),
popover + dropdown, dialogs/drawer/bottom-sheet/context-menu, expandable
controls, color selector, loader (17 varian), shader background, scroll group
(Lenis), liquid + adaptive stepper, shared-layout-bg, before/after.
Portabilitas terbukti dua arah: playground SvelteKit **dan** build+runtime di
proyek dummy Vite + Svelte SPA non-Kit (`bun run check:portable`).

Perbedaan spike yang disengaja (ditutup di Phase 2, bukan lupa):

- `button` belum punya prop `sound` — menyusul fondasi sound.
- `action-swap` animasi `cascade` dipetakan ke `roll` (per-letter cascade belum).
- `tooltip` trigger `asChild`: listener di wrapper `display: contents`, geometri
  membaca elemen anak pertama; aria wiring mendarat di wrapper (React clone).
- `tooltip` belum mendukung anchor eksternal (`anchorRef` untuk chart) dan
  layer stack pada dismiss (Escape hanya milik tooltip sendiri) — Phase 2.
- Lebar tombol action-swap di-tween (320ms easeOut), bukan spring layout persis.

## Kenapa repo terpisah

Meniru pola `beui-native`: source tinggal di repo sendiri, repo beUI hanya
menyimpan hasil sync (`lib/svelte/catalog.json`, read-only) dan
mengeksposnya di `/svelte/r/{slug}` + halaman `/svelte/[slug]`.
Kontrak publik React di `/r/{name}.json` tidak disentuh.

## Target struktur

```
be-ui-svelte/
  src/lib/
    components/{motion,charts,agents}/   # *.svelte, satu komponen per file
    hooks/*.svelte.ts                    # rune modules: dismiss, focus-trap, row-cursor, ...
    ease.ts                              # port 1:1 dari be-ui/lib/ease.ts (token murni)
    utils.ts                             # cn() — sama seperti be-ui
    theme.css                            # port dari be-ui/lib/theme-css.ts
    sounds/                              # engine WebAudio murni, diport dari be-ui/lib/sounds/
  src/routes/playground/[slug]/          # demo per komponen (dev saja, tidak ikut terinstall)
  scripts/manifest.ts                    # hasilkan catalog.json (slug, files[], shared[], libraries[])
  scripts/check-registry.ts              # validasi: props JSDoc lengkap, preview ada, manifest sinkron
```

## Konvensi yang dibawa dari beUI React

- Svelte 5 runes only (`$props`, `$state`, `$effect`) — tidak ada sintaks legacy.
- Token gerak hanya dari `ease.ts`. Animasikan `transform`/`opacity` saja,
  blur ≤ 10px, exit lebih cepat dari entrance, UI < ~300ms.
- Gerakan transform wajib di-gate `useReducedMotion` (ekuivalen `matchMedia`),
  efek hover dekoratif di-gate kemampuan hover (sentuh = tidak).
- Setiap komponen menerima `className` (digabung via `cn()`), string UI lewat
  prop `labels` dengan default Inggris `<name>Messages` — sama persis dengan
  pola di beUI React (`lib/i18n.tsx` diganti prop langsung).
- Komponen besar: controlled + uncontrolled (`value`/`defaultValue`/`onChange` → `bind:value`).
- Setiap prop wajib JSDoc satu baris (apa, satuan, `Default: x`) — dipakai
  generator docs/manifest, seperti `check:registry` di beUI React.

## Kontrak portabilitas — bisa dipakai di semua proyek Svelte

SvelteKit di repo ini hanya playground untuk demo & rekaman preview.
Source yang terinstall ke proyek user **wajib jalan di SvelteKit,
Vite + Svelte (SPA), dan setup Svelte biasa** — bukan hanya di sini.

- **Dilarang di komponen terinstall**: impor `$app/*`, `$env/*`,
  `import.meta.env`, akses `window`/`document` di top-level, dan
  `$lib/...` alias SvelteKit. Deteksi browser pakai `browser` dari
  `typeof window` guard di dalam effect client.
- **Import antar-file terinstall selalu relatif** (`../ease`, `./tooltip/...`).
  Proyek user tidak perlu alias `$lib` apa pun; syaratnya hanya pertahankan
  struktur folder saat menyalin — sama seperti setup beUI Native.
- **Dependensi hanya package Svelte standar**: `svelte` itu sendiri dan
  `lucide-svelte` untuk ikon. Tidak ada ketergantungan pada routing/state/build
  tooling Kit, dan tidak ada package animasi/overlay tambahan (lihat
  Keputusan terkunci).
- **Tanpa preprocess khusus**: tidak ada SCSS/`lang` khusus; styling lewat
  class Tailwind saja (syarat proyek user: sudah ada Tailwind, seperti
  beUI React).
- **Syarat user yang jujur** (dicatat di setup docs, meniru Native):
  Svelte **>= 5** (runes; proyek Svelte 4 tidak didukung), TypeScript,
  dan Tailwind CSS. Di luar itu tidak ada asumsi.
- **Gate otomatis** `scripts/check-portable.ts`: gagal bila ada file
  terinstall yang mengimpor `$app/`/`$env/`/`import.meta.env` atau tidak
  bisa dikompilasi standalone oleh `svelte/compiler` tanpa konteks Kit.
- **Gate install lintas target** tiap komponen baru: dicoba di dua proyek
  dummy — SvelteKit dan Vite + Svelte SPA — sebelum dinyatakan selesai.

## Keputusan terkunci (14 Des 2026)

Tidak lagi terbuka — spike **memverifikasi**, bukan memutuskan:

- **Scope awal: spike dulu.** Scaffold + `button` + `tooltip` +
  `action-swap-roll`, berhenti untuk evaluasi. Fondasi penuh (Phase 2)
  baru dimulai setelah spike lolos gate portabilitas.
- **Animasi: bawaan Svelte + CSS.** Transitions, `Spring`/`Tween` dari
  `svelte/motion`, dan token `ease.ts`. Package `motion` for Svelte tidak
  dipakai; meninjaunya kembali hanya bila spike Tier 3 membuktikan perlu,
  dan itu pun butuh keputusan baru.
- **Overlay: port logika kustom beUI.** Perilaku paritas dengan React —
  termasuk grace polygon & delay tooltip serta layer stack Escape. bits-ui
  bukan basis perilaku; memakainya berarti keputusan baru per komponen.
- **Syarat proyek user: Svelte ≥ 5 + TypeScript + Tailwind CSS.** Tercatat
  di atas; proyek Svelte 4 dan proyek tanpa TS secara resmi tidak didukung.

Yang sengaja belum diputuskan (tidak memblokir Phase 0–3): nama & visibilitas
repo publik di GitHub dan detail integrasi Phase 4 ke beUI.

## Plan

### Phase 0 — Fondasi (sebelum komponen apa pun)
1. Scaffold: SvelteKit sebagai playground/demo, `svelte-check`, formatter/linter.
2. Port yang murni TS/CSS apa adanya: `ease.ts`, `utils.ts` (cn), theme CSS, engine sounds.
3. Terapkan keputusan terkunci di atas: animasi bawaan Svelte, overlay port
   kustom. Spike Phase 1 membuktikan keduanya cukup, bukan memilihnya.

### Phase 1 — Spike (3 komponen, satu dari tiap kelas risiko)
| Komponen | Menguji |
|---|---|
| `button` (base) | spring press, variants, `className`, controlled state |
| `tooltip` | portal, presence/exit, floating position, grace logic |
| `action-swap-roll` | swap konten + layout kecil |

Selesai Phase 1 = toolchain terbukti: `svelte-check` bersih, demo jalan di
playground, dan satu file bisa di-`shadcn-svelte add` ke **dua** proyek dummy
(lihat Kontrak portabilitas) — SvelteKit dan Vite + Svelte SPA non-Kit.

### Phase 2 — Fondasi bersama (sekali, dipakai semua komponen)
Rune modules hasil port `lib/hooks/` beUI: controllable state, layer stack
(Escape hanya untuk overlay terdalam), dismiss, focus trap, scroll-lock,
row cursor (identitas baris, bukan posisi), slider, reduced-motion/hover-capable.
Ditambah `useSound` ekuivalen Svelte.

### Phase 3 — Port per tier (berdasarkan pola di source React)
Data source: 265 file di `components/motion/`, 182 impor `motion/react`,
87 pakai `AnimatePresence`, 79 layout/shared-element, 47 spring/motion-value, 27 drag, 19 portal.

- **Tier 1 — tanpa layout/drag/portal**: badge, varian button, loading states,
  toggle/switch, animated number, teks scramble. Opacity/transform saja.
- **Tier 2 — presence, portal, focus**: tooltip, dialog, dropdown, popover,
  toast, accordion, command palette.
- **Tier 3 — layout & fisika**: morphing tabs/panel, dock magnetik, slider,
  sortable, before-after slider, swipe/drag. `layoutId` tidak ada padanannya
  di Svelte — perlu FLIP manual per kasus.
- **Tier 4 — khusus/berat**: charts (`components/charts/xy`), casino games,
  canvas, dan file raksasa (color-picker 1230 baris, flight-seat-map, dll).
  Dinilai kasus per kasus; boleh subset atau dilewati.

Setiap port wajib: lolos `svelte-check`, JSDoc props lengkap, demo playground,
cek keyboard/focus + reduced motion manual. Test otomatis hanya aksesibilitas
(axe), mengikuti kebijakan repo beUI.

### Phase 4 — Integrasi ke beUI (repo `../be-ui`)
Setelah manifest stabil, tiru integrasi native:
1. `scripts/sync-svelte.ts` di beUI → `lib/svelte/catalog.json` (+ `generatedFrom: be-ui-svelte@<commit>`).
2. `lib/svelte-registry.ts` + route Worker `/svelte/r/*` (tambah ke `run_worker_first`).
3. Halaman `/svelte` & `/svelte/[slug]`, markdown twin, entri `llms.txt`,
   switcher React/Svelte di sidebar (meniru platform switch native).

### Phase 5 — Jaga paritas
Komponen React baru dari beUI dipertimbangkan untuk diport di sini.
Manifest selalu mencatat commit sumber agar drift terlihat.

## Yang TIDAK dilakukan

- Tidak menyentuh repo `be-ui` sampai Phase 4.
- Tidak big-bang rewrite semua komponen.
- Tidak menerbitkan npm package — distribusi tetap copy-paste source.
