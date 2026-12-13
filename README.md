# SumoArena

Sumo robotlarini o'rganish, yig'ish, dasturlash va bellashtirish platformasi.
Tillar: o'zbek (asosiy), rus, ingliz — til yon paneldagi (telefonda — yuqoridagi) tugmadan almashtiriladi.

## Kompyuterda ochish (eng oson yo'l)

1. `C:\Users\acer\sumoarena` papkasini oching.
2. **`SumoArena-ni ochish.bat`** faylini ikki marta bosing.
3. Qora oyna ochiladi, bir necha soniyadan keyin brauzerda (Google Chrome) sayt o'zi ochiladi:
   **http://localhost:3000**
4. Saytni yopish uchun qora oynani yoping.

Qo'lda ishga tushirish: papkada terminal ochib `npm run dev` yozing va brauzerda `http://localhost:3000` ni oching.

Hech narsa sozlash shart emas. Akkaunt va ma'lumotlar bazasi yo'q: progress brauzerda saqlanadi.

## Nimalar bor

Asosiy sayt — `public/sumolab/` (brauzerda `/` manzilida ochiladi). Uch tilda ishlaydi: o'zbek, rus, ingliz; til yon paneldagi tugma orqali almashadi va eslab qolinadi.

| Bo'lim | Tarkibi |
|---|---|
| 3D robotlar | Mini/mikro/nano sinflar, gusenitsa, 4WD, pona va pichoq, og'ir sumo — 3D modellar bilan |
| Robot janglari | Qurollar va mustahkamlik, arena to'siqlari, taktika va qobiliyatlar (strategiyalarning jonli namoyishi bilan) |
| Laboratoriya | Sensorlar laboratoriyasi, arena muharriri, janglar takrori, detallar kutubxonasi |
| Ultratovush | Radar, tovush tezligi, ko'rinmas jismlar, o'zaro xalaqit, sensorlarni taqqoslash |
| Strategiya | Dohyo qoidalari, taktik sxemalar, keng tarqalgan xatolar, sinf turniri (o'quvchilar robot kodini yuboradi, o'qituvchi turnir o'tkazadi) |
| Robot yig'ish | Garaj (8 ta tayyor shablon: 4 ta sumo va 4 ta jangovar robot), ustaxona (detalma-detal yig'ish, hakam tekshiruvi), 3D arena |

Qo'shimcha React sahifalar (`/uz/academy`, `/uz/garage`, `/uz/brain`, `/uz/arena`, `/uz/lab`) loyihada bor, lekin hozircha menyuga ulanmagan:

| Bo'lim | Tarkibi |
|---|---|
| Akademiya | 5 ta dars: nazariya → interaktiv tajriba → Arduino C++ kodi → 5 savollik test → amaliy topshiriq. XP, darajalar, nishonlar |
| Garaj | Ustaxona: haqiqiy ko'rinishdagi 3D detallardan robot yig'ish (slotlar), hakam tekshiruvi (100 balldan), taktika va hujum masofasi, 2 ta maxsus qobiliyat, versiyalar. Hamma detal tekin |
| Miya | Blockly bloklari bilan dasturlash, hosil bo'lgan JavaScript kodini ko'rish, versiyalar |
| Arena | Rapier 3D fizikasi (120 Hz, deterministik), 3 darajali botlar yoki o'z robotingizga qarshi jang, kamera rejimlari, sekinlashtirish, sensor vizualizatsiyasi, debug jurnali, replay |
| Laboratoriya | Interaktiv tajribalar: robot turlari, ultratovush sensori, strategiya, robotlar jangi; mini turnir, detallar kutubxonasi, janglarni qayta ko'rish |

## Buyruqlar

| Buyruq | Vazifasi |
|---|---|
| `npm run dev` | Ishlab chiqish rejimida ishga tushirish |
| `npm run build` va `npm start` | Tayyor (tez) versiyani yig'ish va ishga tushirish |
| `npm test` | Testlar: fizika determinizmi, replay, sandbox, katalog |
| `npm run typecheck` | TypeScript tekshiruvi |
| `npm run test:e2e` | Brauzer testlari (avval `npm run dev`): bosh sahifa, til almashtirish, barcha darslar, tarjima to'liqligi |
| `npm run sumolab:i18n` | Tarjima lug'atini qayta yig'ish (`public/sumolab/i18n/src/*.json` → `dict.js`) |
| `npm run sumolab:strings` | Tez tarjima tekshiruvi (brauzersiz): manba koddagi har bir matn lug'atda bor-yo'qligini tekshiradi |
| `npm run sumolab:check` | Tarjima tekshiruvi (avval `npm run dev`): lug'atda yo'q yoki boshqa tilda qolgan matnlarni ko'rsatadi |
| `node scripts/garage-thumbs.mjs` | Garajdagi shablon rasmlarini qayta chizish (avval `npm run dev`); shablon yoki korpus ko'rinishi o'zgarganda kerak |
| `node scripts/audit-shot.mjs <papka> 1536 730` | Hamma sahifadan skrinshot va joylashuv tekshiruvi (avval `npm run dev`) |

## Internetga joylash (GitHub + Vercel)

1. **GitHub**: repozitoriy ulangan (`origin`, `main` tarmog'i). O'zgarishlarni yuborish uchun shu papkada:
   ```
   git add .
   git commit -m "Nima o'zgargani haqida qisqa izoh"
   git push
   ```
2. **Vercel**: vercel.com → *Add New → Project* → GitHub repozitoriyni tanlang → *Deploy*. Hech qanday sozlama yoki maxfiy kalit kerak emas.
   Loyiha bir marta ulangach, har bir `git push` dan keyin Vercel saytni o'zi yangilaydi.

## Tuzilishi

```
public/sumolab/  asosiy sayt: js/ (darslar, 3D, simulyatsiya), css/ (dizayn), i18n/ (tarjima lug'ati)
src/core/        izomorf yadro: katalog va hisob-kitob, fizika simulyatsiyasi, sandbox
src/workers/     simulyatsiya Web Worker'i
src/components/  interfeys (garaj, miya, arena, akademiya, laboratoriya)
src/content/     dars matnlari (uz/ru/en)
src/app/         qo'shimcha React sahifalar (API yo'llari hozircha yo'q)
prisma/          kelajakdagi server bosqichlari uchun baza sxemasi (hozir ishlatilmaydi)
docs/            arxitektura va kelajakdagi API rejasi (API hali qurilmagan)
tests/           Vitest (unit) va Playwright (e2e) testlari
scripts/         yordamchi skriptlar: tarjima lug'ati, tekshiruvlar, skrinshotlar
```

## Xavfsizlik

- Foydalanuvchi kodi QuickJS-WASM sandbox'ida, Web Worker ichida bajariladi: tarmoq, DOM va fayllarga kirish yo'q;
  vaqt limiti bajarilgan amallar soni bilan, xotira 16 MB bilan cheklangan.
- Server tomonda foydalanuvchi ma'lumoti saqlanmaydi; qat'iy CSP sarlavhalari yoqilgan.
- `.env`, `.data/` va `node_modules` GitHub'ga yuklanmaydi (`.gitignore`).
