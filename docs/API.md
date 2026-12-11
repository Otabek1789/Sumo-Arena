# SumoArena — API ro'yxati (1-bosqich, tasdiqlash uchun)

Barcha yo'llar `/api/v1` bilan boshlanadi (Auth.js yo'llari — `/api/auth/*`).

**Umumiy qoidalar**

- Format: JSON. Muvaffaqiyat: `{ "data": ... }`, ro'yxatlarda `{ "data": [...], "nextCursor": "..." }`.
- Xato: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": {...} } }`.
- Har bir kirish (body, query, params) Zod sxemasi bilan tekshiriladi.
- Auth: sessiya cookie'si. Ustunlardagi belgilar: **—** ochiq, **U** kirgan foydalanuvchi, **T** o'qituvchi,
  **M** moderator, **A** admin. "egasi" — faqat resurs egasi.
- O'zgartiruvchi so'rovlar (`POST/PUT/PATCH/DELETE`) `Origin` tekshiruvidan va rate limit'dan o'tadi.
- Bosqich ustuni: endpoint qaysi bosqichda yoziladi (2 = MVP, 3, 4).

## Auth va profil

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| * | `/api/auth/*` | — | 2 | Auth.js: sessiya, Google OAuth, chiqish |
| POST | `/auth/register` | — | 2 | Email + parol bilan ro'yxatdan o'tish, tasdiqlash xati |
| POST | `/auth/verify-email` | — | 2 | Email tokenini tasdiqlash |
| POST | `/auth/password/forgot` | — | 2 | Parolni tiklash xati |
| POST | `/auth/password/reset` | — | 2 | Yangi parol o'rnatish |
| POST | `/auth/telegram` | — | 2 | Telegram Login vidjeti ma'lumotini HMAC bilan tekshirish va kirish |
| GET | `/me` | U | 2 | Joriy foydalanuvchi (XP, daraja, tangalar) |
| PATCH | `/me` | U | 2 | Profilni tahrirlash (ism, til, bio, avatar) |
| DELETE | `/me` | U | 4 | Akkauntni o'chirish (soft delete) |
| GET | `/me/coins` | U | 2 | Tanga tranzaksiyalari tarixi |
| GET | `/users/:username` | — | 4 | Ochiq profil: nishonlar, reyting, ochiq robotlar |
| POST | `/uploads/presign` | U | 4 | S3'ga yuklash uchun imzolangan URL (avatar, stiker) |

## Akademiya

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/lessons?tier=` | — | 2 | Darslar ro'yxati (kirgan bo'lsa — progress bilan) |
| GET | `/lessons/:slug` | — | 2 | Dars: nazariya, vizualizatsiya kaliti, kod, savollar (to'g'ri javoblarsiz) |
| POST | `/lessons/:slug/progress` | U | 2 | Qadamni belgilash (`theory` o'qildi) |
| POST | `/lessons/:slug/quiz` | U | 2 | Test javoblarini yuborish; server baholaydi, izohlarni qaytaradi |
| POST | `/lessons/:slug/practice` | U | 2 | Amaliy topshiriq natijasi; server jangni qayta simulyatsiya qilib tasdiqlaydi |
| GET | `/me/progress` | U | 2 | Umumiy progress, XP, daraja |
| GET | `/badges` | — | 2 | Barcha nishonlar |
| GET | `/me/badges` | U | 2 | Olingan nishonlar |
| POST | `/certificates` | U | 4 | Bosqich tugagach sertifikat so'rash (PDF navbatga qo'yiladi) |
| GET | `/certificates/:code` | — | 4 | Sertifikatni ochiq tekshirish |
| GET | `/certificates/:code/pdf` | — | 4 | PDF faylga yo'naltirish |

## Garaj

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/parts?category=&weightClass=` | — | 2 | Detallar katalogi |
| GET | `/me/inventory` | U | 2 | Sotib olingan detallar |
| POST | `/parts/:sku/purchase` | U | 2 | Detalni tangaga sotib olish |
| POST | `/robots/validate` | — | 2 | Build'ni saqlamasdan tekshirish va ko'rsatkichlarni hisoblash |
| GET | `/robots` | U | 2 | Mening robotlarim |
| POST | `/robots` | U | 2 | Yangi robot (1-versiya bilan) |
| GET | `/robots/:id` | egasi | 2 | Robot va oxirgi versiyasi |
| PATCH | `/robots/:id` | egasi | 2 | Nom, tavsif, ko'rinish (`visibility`) |
| DELETE | `/robots/:id` | egasi | 2 | O'chirish (soft delete) |
| POST | `/robots/:id/duplicate` | egasi | 2 | Nusxalash |
| GET | `/robots/:id/versions` | egasi | 2 | Versiyalar tarixi |
| POST | `/robots/:id/versions` | egasi | 2 | Yangi versiya saqlash (server qayta tekshiradi va hisoblaydi) |
| POST | `/robots/:id/versions/:version/restore` | egasi | 2 | Eski versiyani yangi versiya sifatida tiklash |
| GET | `/shared/robots/:shareSlug` | — | 4 | Ulashilgan robotni ko'rish |
| POST | `/shared/robots/:shareSlug/fork` | U | 4 | "Fork" qilish |

## Robot miyasi

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/programs` | U | 2 | Mening dasturlarim |
| POST | `/programs` | U | 2 | Yangi dastur (BLOCKS / JAVASCRIPT / TYPESCRIPT) |
| GET | `/programs/:id` | egasi | 2 | Dastur va oxirgi versiyasi |
| PATCH | `/programs/:id` | egasi | 2 | Nom, bog'langan robot |
| DELETE | `/programs/:id` | egasi | 2 | O'chirish |
| GET | `/programs/:id/versions` | egasi | 2 | Versiyalar |
| POST | `/programs/:id/versions` | egasi | 2 | Yangi versiya: server kompilyatsiya qiladi va tekshiradi |
| POST | `/programs/compile` | U | 3 | Saqlamasdan kompilyatsiya (TS xatolarini ko'rish) |

## Arena va replaylar

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/bots` | — | 2 | Mashq botlari (Oson, O'rta, Qiyin): build va tavsif |
| POST | `/matches` | U | 3 | Do'stona jang yaratish (`opponentUserId`) — server simulyatsiya qiladi |
| GET | `/matches/:id` | U | 3 | Jang holati va natijasi |
| GET | `/me/matches?type=` | U | 3 | Janglar tarixi |
| POST | `/replays` | U | 3 | Mashq replayini saqlash (server qayta simulyatsiya bilan tasdiqlaydi) |
| GET | `/replays/:shareSlug` | — | 3 | Replay metama'lumoti |
| GET | `/replays/:shareSlug/data` | — | 3 | Replay fayli (imzolangan S3 havolasi) |
| PATCH | `/replays/:shareSlug` | egasi | 3 | Ko'rinishni o'zgartirish |
| DELETE | `/replays/:shareSlug` | egasi | 3 | O'chirish |

## Reyting va jonli efir

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/seasons/current` | — | 3 | Joriy mavsum |
| GET | `/ladder?weightClass=&league=` | — | 3 | Reyting jadvali |
| GET | `/ladder/me` | U | 3 | Mening reyting yozuvlarim |
| PUT | `/ladder/entry` | U | 3 | Sinf uchun faol robot + dasturni belgilash |
| POST | `/ranked/queue` | U | 3 | Reyting jangiga navbatga turish (raqibni server tanlaydi) |
| GET | `/ladder/entries/:id/history` | — | 3 | Reyting o'zgarishi grafigi |
| GET | `/live` | — | 3 | Hozirgi va rejalashtirilgan jonli efirlar |

## Turnirlar

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/tournaments?status=` | — | 4 | Turnirlar ro'yxati |
| POST | `/tournaments` | T/A | 4 | Turnir yaratish |
| GET | `/tournaments/:slug` | — | 4 | Turnir ma'lumoti va ishtirokchilar |
| PATCH | `/tournaments/:slug` | tashkilotchi/A | 4 | Tahrirlash (boshlanmagan bo'lsa) |
| POST | `/tournaments/:slug/register` | U | 4 | Robot + dastur bilan ro'yxatdan o'tish |
| DELETE | `/tournaments/:slug/register` | U | 4 | Ro'yxatdan chiqish |
| POST | `/tournaments/:slug/start` | tashkilotchi/A | 4 | Bracket/guruhlarni avtomatik generatsiya qilish va boshlash |
| GET | `/tournaments/:slug/bracket` | — | 4 | Bracket daraxti va guruh jadvallari |
| POST | `/tournaments/:slug/cancel` | tashkilotchi/A | 4 | Bekor qilish |

## O'qituvchi rejimi

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/classrooms` | U | 4 | Mening sinflarim (o'qituvchi yoki o'quvchi sifatida) |
| POST | `/classrooms` | T | 4 | Sinf yaratish (qo'shilish kodi bilan) |
| GET | `/classrooms/:id` | a'zo | 4 | Sinf ma'lumoti |
| PATCH | `/classrooms/:id` | T (egasi) | 4 | Tahrirlash, arxivlash |
| POST | `/classrooms/:id/join-code` | T (egasi) | 4 | Qo'shilish kodini yangilash |
| POST | `/classrooms/join` | U | 4 | Kod orqali sinfga qo'shilish |
| DELETE | `/classrooms/:id/members/:userId` | T (egasi) | 4 | O'quvchini chiqarish |
| GET | `/classrooms/:id/progress` | T (egasi) | 4 | O'quvchilar progressi (darslar, testlar, janglar) |
| GET | `/classrooms/:id/assignments` | a'zo | 4 | Topshiriqlar |
| POST | `/classrooms/:id/assignments` | T (egasi) | 4 | Topshiriq berish |
| POST | `/classrooms/:id/tournaments` | T (egasi) | 4 | Sinf ichidagi turnir |

## Hamjamiyat

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/gallery/robots?sort=&weightClass=` | — | 4 | Ochiq robotlar galereyasi |
| PUT / DELETE | `/robots/:id/like` | U | 4 | Yoqtirish / bekor qilish |
| GET | `/comments?postId=\|robotId=\|replayId=\|lessonId=` | — | 4 | Izohlar |
| POST | `/comments` | U | 4 | Izoh yozish (filtr + moderatsiya) |
| PATCH / DELETE | `/comments/:id` | muallif/M | 4 | Tahrirlash / o'chirish |
| GET | `/posts?type=&tag=&locale=` | — | 4 | Forum mavzulari |
| POST | `/posts` | U | 4 | Mavzu / savol yaratish |
| GET | `/posts/:id` | — | 4 | Mavzu va javoblar |
| PATCH / DELETE | `/posts/:id` | muallif/M | 4 | Tahrirlash / o'chirish |
| POST | `/posts/:id/accept` | muallif | 4 | Javobni "to'g'ri" deb belgilash |
| PUT | `/votes` | U | 4 | Mavzu yoki izohga ovoz (+1 / −1 / 0) |
| GET | `/challenges` | — | 4 | Challenjlar ro'yxati (joriy haftalik bilan) |
| GET | `/challenges/:slug` | — | 4 | Challenj shartlari va peshqadamlar |
| POST | `/challenges/:slug/submissions` | U | 4 | Yechim topshirish (server simulyatsiya qiladi) |
| GET | `/notifications` | U | 4 | Bildirishnomalar |
| POST | `/notifications/read` | U | 4 | O'qilgan deb belgilash |
| POST | `/reports` | U | 4 | Shikoyat yuborish |

## Admin (`/admin/*`)

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/admin/users?q=&role=&status=` | M | 4 | Foydalanuvchilar |
| PATCH | `/admin/users/:id` | A | 4 | Rol, holat, tanga tuzatish |
| GET / POST | `/admin/lessons` | A | 4 | Darslar CMS: ro'yxat / yaratish |
| GET / PUT / DELETE | `/admin/lessons/:id` | A | 4 | Dars, tarjimalar, savollar |
| POST | `/admin/lessons/:id/publish` | A | 4 | Nashr qilish / qoralamaga qaytarish |
| GET / POST | `/admin/parts` | A | 4 | Detallar katalogi |
| PUT / DELETE | `/admin/parts/:id` | A | 4 | Detalni tahrirlash / o'chirish |
| GET / POST | `/admin/balance` | A | 4 | Balans presetlari: ro'yxat / yangi versiya |
| POST | `/admin/balance/:version/activate` | A | 4 | Presetni faollashtirish |
| GET / POST | `/admin/seasons` | A | 4 | Mavsumlar |
| POST | `/admin/seasons/:id/close` | A | 4 | Mavsumni yopish, mukofotlar |
| GET / POST / PUT | `/admin/challenges[/:id]` | A | 4 | Challenjlar |
| GET / POST / PUT | `/admin/badges[/:id]` | A | 4 | Nishonlar |
| GET | `/admin/reports?status=` | M | 4 | Shikoyatlar navbati |
| POST | `/admin/reports/:id/resolve` | M | 4 | Shikoyatni yopish (chora bilan) |
| POST | `/admin/moderation/actions` | M | 4 | Ogohlantirish, mute, ban, kontentni yashirish |
| GET | `/admin/moderation/pending` | M | 4 | Oldindan moderatsiya navbati |
| GET | `/admin/stats/overview` | A | 4 | Statistika: foydalanuvchilar, janglar, darslar |
| GET | `/admin/audit?entity=` | A | 4 | Audit jurnali |
| GET / PUT | `/admin/settings/:key` | A | 4 | Umumiy sozlamalar |

## Xizmat

| Metod | Yo'l | Auth | Bosqich | Vazifa |
|---|---|---|---|---|
| GET | `/health` | — | 2 | DB va Redis holati |

## Socket.io (apps/realtime)

Ulanish: sessiya tokeni bilan (mehmonlar faqat tomosha qila oladi).

| Namespace | Yo'nalish | Hodisa | Ma'lumot |
|---|---|---|---|
| `/user` | server → klient | `notification:new` | bildirishnoma |
| `/user` | server → klient | `match:queued` / `match:running` / `match:finished` | jang holati |
| `/live` | klient → server | `live:join` / `live:leave` | `{ matchId }` |
| `/live` | server → klient | `live:init` | match config, robot build'lari, seed |
| `/live` | server → klient | `live:commands` | motor buyruqlari bo'lagi (haqiqiy tezlikda) |
| `/live` | server → klient | `live:round` / `live:end` | raund / jang natijasi |
| `/live` | klient → server | `live:reaction` | tayyor reaksiya (rate limit bilan) |
| `/live` | server → klient | `live:viewers` | tomoshabinlar soni |
| `/tournament` | klient → server | `tournament:join` | `{ slug }` |
| `/tournament` | server → klient | `tournament:update` | bracket tuguni o'zgardi |
| `/classroom` | server → klient | `classroom:progress` | o'quvchi progressi (faqat o'qituvchiga) |

## Navbatlar (BullMQ, apps/worker)

| Navbat | Vazifa |
|---|---|
| `battle` | Jangni headless simulyatsiya qilish, natija va replayni yozish |
| `verify` | Mashq / challenj natijasini qayta simulyatsiya bilan tasdiqlash |
| `tournament` | Bracket bo'yicha keyingi janglarni yaratish, g'olibni ko'tarish |
| `certificate` | PDF sertifikat yaratish va S3'ga yuklash |
| `season` | Mavsumni yopish, soft reset, mukofotlar |
| `notify` | Bildirishnomalarni yozish va realtime'ga uzatish |
