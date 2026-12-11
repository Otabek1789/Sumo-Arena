# SumoArena i18n dictionary — translator brief

The app in `public/sumolab/` is a vanilla-JS single-page site ("Sumo Lab", robot-sumo learning lab). Its user-visible
texts are hard-coded inside the JS modules in `public/sumolab/js/`, mostly Russian but MIXED with Uzbek (Latin) words
and phrases (a known defect). We add languages WITHOUT touching the JS: a runtime layer looks up every text node /
canvas text in a dictionary and replaces it.

## Your output
One JSON file (path given in your task): an ARRAY of entries
`{ "src": "...", "ru": "...", "uz": "...", "en": "..." }`

- `src` — the text EXACTLY as it appears at runtime in ONE DOM text node (or one canvas `fillText` call, or one
  `title`/`placeholder`/`aria-label` attribute, or a `confirm`/`alert` message). Whitespace is normalised at lookup
  (trim + collapse), so do not worry about indentation.
- Dynamic parts become numbered placeholders `{0}`, `{1}`… in order of appearance:
  `` `Масса ${M} г ${ok ? '≤' : '>'} ${lim} г` `` → `"Масса {0} г {1} {2} г"`;
  `'Не может двигаться: ' + why.join(', ')` → `"Не может двигаться: {0}"` (and each possible reason as its own entry —
  captured parts are translated recursively, and a comma-separated list is NOT split automatically, so also add common
  joined forms only if there are few; otherwise single items are enough).
- HTML strings (`innerHTML`, `html:` props): the lookup happens per TEXT NODE, so split at tags:
  `"Изучите <b>сумо-робота</b> изнутри."` → three entries: `"Изучите"`, `"сумо-робота"`, `"изнутри."`.
  Prefer translating so that the pieces still read correctly in order.
- `ru` — clean, natural Russian. If `src` is already good Russian, `ru` = `src`. If `src` contains Uzbek words
  (e.g. "Робот harakatlana oladi", "Tanlanmagan", "Qo'llanma", "моторыga buyruq beradi") write proper Russian.
- `uz` — natural, correct Uzbek in LATIN script, plain ASCII apostrophe (o', g'). Technical but friendly, for school
  students 12+. Terms: дохё/ринг → dohyo/ring, клин → pona (pichoq), датчик → sensor, датчик линии → chiziq sensori,
  основание/шасси → asos (shassi), корпус → korpus, аккумулятор → akkumulyator, драйвер моторов → motor drayveri,
  сцепление → tortishish (ishqalanish), толкание → itarish, соперник → raqib, бой → jang, мастерская → ustaxona,
  гараж → garaj, способность → qobiliyat, Юко → Yuko.
- `en` — natural English for the same audience.
- All three targets must contain exactly the same placeholders as `src`.
- Keep units/symbols sensible per language (г/см/мм/В/А → g/sm/mm/V/A in uz; g/cm/mm/V/A in en). Keep product names
  (Arduino Nano, TB6612FNG, HC-SR04, VL53L0X, LiPo, N20…) unchanged. Brand "SumoArena" unchanged.

## What to include
EVERY user-visible string of your module(s): Cyrillic ones AND the Uzbek-Latin ones (e.g. 'Tanlanmagan',
'Detallar', "Qo'llanma", 'Strategiya', 'Ixtiyoriy · tanlanmagan'), including: headings, button labels, option labels,
descriptions, tooltips, toast/confirm messages, table cells, list items, canvas labels drawn with `fillText`,
labels painted onto 3D textures if they are words, names of bots/templates/parts/abilities/strategies, lesson titles
and intros (`Lessons.add({ title, short, intro })`), section titles.
Also include single-language strings that need no change in Russian (ru = src) — they still need uz and en.

## What NOT to include
Identifiers, object keys, CSS class names, ids, localStorage keys, colour codes, `console.*` messages, code comments,
part/strategy ids ('charge', 'n20'), pure numbers/symbols, file names.

## Rules
- Do NOT modify any file except your own JSON output. Do not run git, do not start servers, do not install packages.
- No duplicate `src` values inside your file.
- Valid JSON (UTF-8, no trailing commas). Write it in chunks if large, but the final file must parse.

## Self-check (required)
From `C:\Users\acer\sumoarena` run, for each of your modules:
`node scripts/i18n-coverage.mjs public/sumolab/js/<module>.js <your.json>`
It lists Cyrillic text segments of the module that no entry matches (exactly or via a `{n}` pattern), plus invalid
entries and placeholder mismatches. Iterate until "not covered" is 0 or only contains things that are genuinely not
user-visible (say which). Use `--all` as a 4th argument to see the full list. The checker only knows about Cyrillic
segments — Uzbek-Latin strings you must find by reading the code.

## Report back (short)
File written, number of entries, final checker output line per module, and anything you deliberately left out.
