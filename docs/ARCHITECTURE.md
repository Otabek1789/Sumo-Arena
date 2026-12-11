# SumoArena — arxitektura (1-bosqich, tasdiqlash uchun)

Holat: **2-bosqich (MVP) amalga oshirildi.** Quyidagi "0. MVP'dagi haqiqiy holat" bo'limi amaldagi kodni
tasvirlaydi; qolgan bo'limlar — to'liq platforma (3–4-bosqichlar) uchun mo'ljal.

## 0. MVP'dagi haqiqiy holat

Loyiha egasi "hammasini o'zing hal qil, React'da qil, keyin GitHub + Vercel'ga qo'yaman" degani uchun
1-bosqich rejasidan quyidagi farqlar bilan qurildi:

| Reja | MVP'da | Sabab |
|---|---|---|
| Monorepo (apps/*, packages/*) | Bitta Next.js ilovasi (repo ildizida); yadro `src/core/*` da izomorf holda | Vercel'ga sozlashsiz deploy; worker servisi 3-bosqichda ajratiladi |
| Docker'dagi PostgreSQL + Redis | Lokalda ichki PostgreSQL (PGlite, `.data/`), prod'da `DATABASE_URL`; Redis yo'q | Kompyuterda Docker/WSL yo'q; MVP'da navbat kerak emas |
| Robot/Program jadvallari bilan sinxronlash | `UserSave` — foydalanuvchining butun holati bitta tekshirilgan JSON hujjatda | Serverdagi simulyatsiya (3-bosqich) kelguncha normallashtirish shart emas |
| Server testni baholaydi | Test va mukofotlar klientda hisoblanadi | MVP'da reyting yo'q; 3-bosqichda server tasdiqlaydi |
| Email tasdiqlash, parolni tiklash | Yo'q | Xat yuborish xizmati (SMTP) sozlanmagan |
| Rate limit — Redis | Xotirada (bitta jarayon) | Redis 3-bosqichda |

Qo'shimcha (rejada yo'q edi): **Laboratoriya** bo'limi — interaktiv tajribalar, mini turnir, detallar
kutubxonasi, replaylar (namuna sifatida berilgan Sumo Lab saytidagi bo'limlar asosida, qayta ishlangan).

Amalda ishlaydigan API: `/api/auth/*`, `POST /api/v1/auth/register`, `GET|PUT /api/v1/sync`, `GET /api/v1/health`.

## 1. Umumiy ko'rinish

```
                        ┌──────────────────────────────────────────┐
  Brauzer               │  apps/web  — Next.js 16 (Vercel)         │
  ┌──────────────────┐  │  • UI (App Router, RSC, next-intl)       │
  │ UI (React 19)    │◄─┤  • REST API  /api/v1/*  (Route Handlers) │
  │ R3F 3D sahna     │  │  • Auth.js (email, Google, Telegram)     │
  │ Web Worker:      │  └───────┬───────────────┬──────────────────┘
  │  ├ sim (Rapier)  │          │ Prisma        │ BullMQ (navbatga qo'yish)
  │  └ sandbox       │          ▼               ▼
  │    (QuickJS)     │   ┌────────────┐   ┌──────────┐
  └───────▲──────────┘   │ PostgreSQL │   │  Redis   │◄──────────┐
          │ Socket.io    └─────▲──────┘   └────┬─────┘           │ pub/sub
          │                    │               │ jang vazifalari │
  ┌───────┴──────────┐         │          ┌────▼──────────────┐  │
  │ apps/realtime    │         └──────────┤ apps/worker       ├──┘
  │ Socket.io server │◄── Redis pub/sub ──┤ BullMQ worker'lar │
  │ (jonli efir,     │                    │ headless sim:     │──► S3 (replay,
  │  bildirishnoma)  │                    │ Rapier + QuickJS  │     sertifikat, rasm)
  └──────────────────┘                    └───────────────────┘
   alohida server (Docker)                 alohida server (Docker)
```

Asosiy g'oya: **simulyatsiya yadrosi bitta paket** (`packages/sim` + `packages/sandbox`) va u
brauzerda ham, serverda ham **aynan bir xil** ishlaydi. Shuning uchun mashqda ko'rgan natija
serverdagi reyting jangida ham takrorlanadi, replay esa istalgan qurilmada qayta o'ynaladi.

## 2. Texnologiyalar

| Qatlam | Tanlov | Izoh |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | umumiy paketlar web/worker/realtime orasida |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui | |
| 3D | React Three Fiber + drei | konstruktor va arena sahnasi |
| Holat | Zustand | konstruktor, arena, muharrir holati |
| Animatsiya | Framer Motion (motion) | |
| i18n | next-intl, `/[locale]/...` | uz (asosiy), ru, en |
| API | Next.js Route Handlers, `/api/v1` | Zod validatsiya, yagona xato formati |
| DB | PostgreSQL 17 + Prisma 7 | 51 model, 32 enum |
| Navbat/keş | Redis 7 + BullMQ | jang simulyatsiyasi, sertifikat PDF, turnir bosqichlari |
| Realtime | Socket.io (alohida Node servis) + Redis adapter | Vercel WebSocket serverini qo'llamaydi |
| Fizika | Rapier 3D, deterministik build (`@dimforge/rapier3d-deterministic-compat`) | 120 Hz fixed timestep |
| Sandbox | QuickJS → WASM (`quickjs-emscripten`), brauzerda Web Worker ichida | 4.2-bo'limga qarang |
| Vizual dasturlash | Blockly → JavaScript generator | |
| Kod muharriri | Monaco Editor (JS/TS, robot API uchun `.d.ts`) | |
| Auth | Auth.js v5: email, Google, Telegram | |
| Fayllar | S3-mos (lokalda MinIO; prod: Cloudflare R2 yoki AWS S3) | |
| PDF | `@react-pdf/renderer` (worker'da) | sertifikat |
| Testlar | Vitest (determinizm, reyting, bracket), Playwright (E2E) | |
| Deploy | Docker (worker, realtime, Postgres, Redis, MinIO); web — Vercel | |

## 3. Papka tuzilmasi

```
sumoarena/
├─ apps/
│  ├─ web/                          # Next.js: UI + REST API
│  │  ├─ src/
│  │  │  ├─ app/
│  │  │  │  ├─ [locale]/
│  │  │  │  │  ├─ page.tsx                     # bosh sahifa
│  │  │  │  │  ├─ (auth)/login, register, verify, reset
│  │  │  │  │  ├─ academy/                     # darslar ro'yxati
│  │  │  │  │  │  └─ [slug]/                   # dars: nazariya → vizual → kod → test → amaliyot
│  │  │  │  │  ├─ garage/                      # robotlarim
│  │  │  │  │  │  └─ [robotId]/                # 3D konstruktor
│  │  │  │  │  ├─ brain/[programId]/           # Blockly / Monaco
│  │  │  │  │  ├─ arena/
│  │  │  │  │  │  ├─ practice/                 # botga qarshi mashq
│  │  │  │  │  │  ├─ match/[matchId]/          # jang natijasi
│  │  │  │  │  │  ├─ replay/[slug]/            # replay ko'rish (ulashiladigan havola)
│  │  │  │  │  │  └─ live/                     # jonli efir
│  │  │  │  │  ├─ ranked/                      # reyting, ligalar, mavsum
│  │  │  │  │  ├─ tournaments/[slug]/          # turnir, bracket
│  │  │  │  │  ├─ community/                   # galereya, forum, challenjlar
│  │  │  │  │  ├─ classroom/                   # o'qituvchi rejimi
│  │  │  │  │  ├─ profile/[username]/
│  │  │  │  │  ├─ settings/, notifications/
│  │  │  │  │  ├─ certificate/[code]/          # sertifikatni ochiq tekshirish
│  │  │  │  │  └─ admin/                       # users, lessons, parts, balance, tournaments, moderation, stats
│  │  │  │  └─ api/
│  │  │  │     ├─ auth/[...nextauth]/route.ts
│  │  │  │     └─ v1/...                       # docs/API.md
│  │  │  ├─ components/
│  │  │  │  ├─ ui/                             # shadcn/ui
│  │  │  │  ├─ layout/, academy/, garage/, brain/, arena/, tournament/, community/, admin/
│  │  │  ├─ server/                            # faqat serverda ishlaydigan kod
│  │  │  │  ├─ auth/                           # Auth.js sozlamasi, Telegram tekshiruvi, RBAC
│  │  │  │  ├─ services/                       # biznes-mantiq (lessons, robots, matches, ...)
│  │  │  │  ├─ http/                           # route wrapper: Zod, xatolar, rate limit, CSRF
│  │  │  │  ├─ queue.ts, storage.ts, redis.ts
│  │  │  ├─ workers/                           # sim.worker.ts (brauzer Web Worker)
│  │  │  ├─ stores/                            # Zustand
│  │  │  ├─ i18n/messages/{uz,ru,en}.json
│  │  │  └─ proxy.ts                           # locale yo'naltirish, xavfsizlik sarlavhalari (CSP)
│  │  └─ tests/e2e/                            # Playwright
│  ├─ worker/                       # BullMQ: battle, certificate, tournament, season
│  └─ realtime/                     # Socket.io server
├─ packages/
│  ├─ sim/                          # DETERMINISTIK yadro (izomorf): fizika, sensorlar, jang qoidalari, replay
│  ├─ sandbox/                      # QuickJS-WASM'da foydalanuvchi kodini bajarish (izomorf)
│  ├─ robot-api/                    # robot API tiplari, Monaco .d.ts, Blockly bloklari + generator
│  ├─ catalog/                      # detal tiplari (Zod), robot ko'rsatkichlari kalkulyatori, sinf cheklovlari
│  ├─ shared/                       # Zod sxemalar, Glicko-2, bracket generator, konstantalar
│  ├─ db/                           # Prisma sxema, klient, seed (darslar, detallar, botlar)
│  └─ config/                       # tsconfig, eslint, tailwind preset
├─ docker/                          # Dockerfile.worker, Dockerfile.realtime, docker-compose.yml
├─ docs/                            # ARCHITECTURE.md, API.md
├─ .env.example
├─ turbo.json, pnpm-workspace.yaml, package.json
```

## 4. Asosiy qarorlar

### 4.1. Deterministik simulyatsiya (`packages/sim`)

- **Rapier 3D deterministik build**, `dt = 1/120 s`. Bu build bitlar darajasida platformalararo
  bir xil natija beradi (IEEE 754 qat'iy rejim) — brauzer va server natijalari mos keladi.
- Simulyatsiya ichida `Math.random`, `Date.now`, `Math.sin/cos` (dvigatelga bog'liq) **ishlatilmaydi**:
  seed'li PRNG (xoshiro128**) va o'zimizning deterministik trigonometriya.
- **Miya chastotasi 60 Hz** (har 2 fizika qadamida bir marta `onTick`). Sensorlar ham shu chastotada yangilanadi.
- **G'ildirak modeli** — o'zimizniki (Rapier'ning tayyor "vehicle"i emas): DC motor chiziqli modeli
  (stall moment, no-load RPM) → g'ildirakdagi kuch → `μ·N` bilan cheklangan tortishish.
  `N` = og'irlik + magnit bosimi (faqat ruxsat etilgan sinflarda). Pichoq raqib tagiga kirsa,
  raqib g'ildiraklaridagi `N` kamayadi — haqiqiy sumodagi asosiy mexanika shu.
- **Sensorlar**: masofa — raycast (konus ichida bir nechta nur, seed'li shovqin, sensor turiga xos
  kechikish); chiziq — sensor nuqtasining dohyo markazidan masofasi.
- **Jang qoidalari**: start signali → 5 s kutish → 3 daqiqagacha raund → ringdan birinchi tushgan
  yutqazadi → 2 Yuko = g'alaba. Parametrlar `MatchConfig`da (sinf, dohyo diametri, vaqtlar).
- **Versiyalash**: `simVersion` + `balanceVersion` har bir jang va replayda saqlanadi. Yadro
  o'zgarsa versiya oshadi; eski replaylar o'z versiyasidagi yadro bilan o'ynaladi.
- **Testlar** (Vitest): bir xil kirish → bir xil `stateHash` (100 marta takror); brauzer (Playwright)
  va Node xeshlari tengligi; "oltin" replaylar regressiya testi.

### 4.2. Foydalanuvchi kodi sandbox'i (`packages/sandbox`) — texnik topshiriqdan farq

Topshiriqda "Web Worker yoki isolated-vm" deyilgan. Men **ikkala muhitda ham QuickJS-WASM**ni taklif qilaman
(brauzerda u baribir Web Worker ichida ishlaydi):

| | Web Worker + isolated-vm | QuickJS-WASM (taklif) |
|---|---|---|
| Brauzer va server bir xil dvigatelmi | yo'q (V8 / SpiderMonkey / JSC) | ha — natija hamma joyda bir xil |
| Vaqt limiti | devor soati (ms) — kompyuter tezligiga bog'liq, **determinizmni buzadi** | bajarilgan amallar soni — deterministik |
| Xotira limiti | isolated-vm'da bor, Worker'da yo'q | bor (`setMemoryLimit`) |
| Tarmoq/DOM | Worker'da `fetch` mavjud, qo'lda o'chirish kerak | umuman yo'q (faqat biz bergan API) |
| O'rnatish | isolated-vm — native C++ yig'ish (Windows'da muammoli), loyiha "maintenance" rejimida | sof WASM, yig'ish kerak emas |
| Tezlik | juda tez (JIT) | ~20–50 marta sekin, lekin `onTick` uchun yetarli |

Limitlar: har `onTick` uchun amallar byudjeti, 8 MB xotira, stek chuqurligi, kod hajmi ≤ 64 KB.
Byudjetdan oshsa — o'sha tik uchun motorlar oldingi holatda qoladi va ogohlantirish; takroriy
buzilish — raundda mag'lubiyat (`SANDBOX_VIOLATION`).

TypeScript serverda `typescript.transpileModule` bilan JS'ga o'giriladi; Blockly XML'dan JS'ni ham
**server o'zi** generatsiya qiladi (klient yuborgan "tayyor JS"ga ishonilmaydi).

### 4.3. Replay formati

Replay = `{ simVersion, balanceVersion, seed, matchConfig, ikkala robotning build snapshot'i,
har miya-tikidagi motor buyruqlari (2 robot × 2 × int8), raund natijalari, stateHash }`.

- **Raqib kodi replay ichida yo'q** — tomoshabin fizikani buyruqlar oqimi bo'yicha qayta hisoblaydi.
  Bu kodni maxfiy saqlaydi va tomoshabinda sandbox ishga tushirish shart emas.
- Hajmi: 3 daqiqalik raund ≈ 43 KB (gzip'dan keyin ancha kam). S3'da saqlanadi.
- Ulashish: `/arena/replay/{shareSlug}`.

### 4.4. Onlayn jang oqimi (anti-cheat)

1. Klient `POST /api/v1/ranked/queue { weightClass }` yuboradi — **faqat ID'lar**, natija emas.
2. Server raqibni reyting bo'yicha tanlaydi, `Match(QUEUED)` yaratadi, BullMQ `battle` navbatiga qo'yadi.
3. Worker DB'dan robot va dastur snapshot'larini oladi, headless simulyatsiya qiladi.
4. Bitta tranzaksiyada: natija, raundlar, Glicko-2 reyting, tanga/XP; replay — S3'ga.
5. Redis pub/sub → realtime servis → klientga `match:finished`.

**"Real vaqtli" jang**: robotlar avtonom bo'lgani uchun inson kiritishi yo'q. Shuning uchun jonli efir =
server hisoblagan jangni **sinxron translyatsiya** qilish: realtime servis buyruqlar oqimini haqiqiy
tezlikda xonaga (`match:{id}`) uzatadi, hamma tomoshabin bir vaqtda ko'radi, natija oxirigacha yashirin.
Bu arzon, aldab bo'lmaydi va minglab tomoshabinga masshtablanadi.

### 4.5. Reyting

Glicko-2 (asinxron va notekis o'ynaladigan janglar uchun ELO'dan aniqroq), har sinf uchun alohida.
Ligalar: Bronza → Kumush → Oltin → Platina → Olmos (chegaralar `Setting`da). Mavsum tugaganda
reyting yumshoq qayta o'rnatiladi (soft reset).

### 4.6. Mashq natijalarini tekshirish

Dars amaliyoti va challenjlar brauzerda o'ynaladi, lekin XP/tanga berishdan oldin server o'sha
`robotVersion + programVersion + seed` bilan jangni **qayta simulyatsiya qiladi** (determinizm tufayli
natija bir xil chiqishi shart). Shunday qilib mukofotlarni soxtalashtirib bo'lmaydi.

## 5. Xavfsizlik

- **Kod izolyatsiyasi**: 4.2-bo'lim. Worker konteynerlari tarmoqdan faqat Postgres/Redis/S3'ga chiqadi, root emas.
- **Validatsiya**: barcha API kirishlari Zod orqali (`packages/shared`dagi sxemalar klient va serverda umumiy).
- **Rate limiting**: Redis sliding window — IP va foydalanuvchi bo'yicha (login, ro'yxatdan o'tish,
  jang navbati, izoh, shikoyat uchun alohida limitlar).
- **CSRF**: `SameSite=Lax` cookie + o'zgartiruvchi so'rovlarda `Origin` tekshiruvi.
- **XSS**: foydalanuvchi matni faqat oddiy matn / cheklangan Markdown (`rehype-sanitize`); qat'iy CSP;
  robot nomi, izoh va h.k. hech qachon HTML sifatida chiqarilmaydi.
- **RBAC**: `USER < TEACHER < MODERATOR < ADMIN`; admin amallari `AuditLog`ga yoziladi.
- **Voyaga yetmaganlar xavfsizligi**: shaxsiy xabarlar (DM) yo'q; izohlarda so'kinish filtri (uz/ru/en)
  va shaxsiy ma'lumot (telefon, havola) filtri; har kontentda shikoyat tugmasi; moderatsiya navbati;
  jonli efirda erkin chat o'rniga tayyor reaksiyalar; yangi akkauntlar izohi oldindan moderatsiyadan o'tadi.
- **Maxfiy kalitlar**: faqat `.env` (repoga kirmaydi), `.env.example` namunasi beriladi.

## 6. Robot-sumo qoidalari bo'yicha aniqlashtirishlar

Topshiriqdagi raqamlar asosiy qoidalarga mos (Mega 20×20 sm / 3 kg, Mini 10×10 / 500 g,
Micro 5×5 / 100 g, Nano 2.5×2.5 / 25 g). Lekin darslarda ochiq aytiladigan farqlar bor:

- **5 soniyalik kutish** — an'anaviy qoida; hozir ko'p musobaqalar (jumladan RobotChallenge) hakam
  pultidan ishlaydigan **start-modul** bilan o'tkaziladi va robot signal kelishi bilan darhol boshlaydi.
  Arena ikkala rejimni qo'llaydi (`startDelayMs`), standart — 5 s.
- **Balandlik**: Mega va Mini'da odatda cheklanmagan; Micro 5 sm, Nano 2.5 sm.
- **Dohyo diametri**: Mega 154 sm, Mini 77 sm, Micro 38.5 sm, Nano 19.25 sm (chegara chizig'i ham shunga mos kichrayadi).
- **Magnit**: po'lat dohyoli Mega sinfida odatiy; kichik sinflarda ko'pincha taqiqlangan. Vakuum/so'rish
  qurilmalari bo'yicha qoidalar musobaqaga qarab farq qiladi.

Bu bandlar mening hozirgi bilimim asosida yozilgan; 2-bosqichda darslarni yozishdan oldin All Japan
Robot-Sumo va RobotChallenge rasmiy qoidalari matni bilan solishtirib, manbalarini darsda ko'rsataman.

## 7. Bosqichlar

| Bosqich | Tarkib |
|---|---|
| 1 (shu hujjat) | Arxitektura, papka tuzilmasi, Prisma sxema, API ro'yxati |
| 2 — MVP | Monorepo, auth, 5 ta dars (to'liq format), oddiy 3D konstruktor, Blockly, `sim` + `sandbox` yadrosi, botga qarshi arena (brauzerda), determinizm testlari |
| 3 | Worker + navbat, reyting janglari (Glicko-2), replaylar (S3), jonli efir, Monaco (JS/TS) |
| 4 | Turnirlar, hamjamiyat, o'qituvchi rejimi, admin panel, sertifikat PDF, qolgan darslar |

2-bosqich hajmi katta, shuning uchun uni ichki qadamlarga bo'laman (2a: skelet + auth + DB;
2b: sim yadrosi + testlar; 2c: konstruktor; 2d: Blockly + arena; 2e: 5 ta dars) va har qadamda
ishlaydigan holatni topshiraman.
