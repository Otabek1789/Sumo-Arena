// Maxsus qobiliyatlar (faqat "Arkada" rejimida). Har bir robot ikkitasini tanlaydi;
// tanlangan shart bajarilganda qobiliyat o'zi ishga tushadi. Ta'sirlari fizika dvigatelida hisoblanadi.

import type { L10n } from '../catalog/types';

export type AbilityId = 'turbo' | 'anchor' | 'eagle' | 'ram' | 'stealth' | 'overclock' | 'lastChance' | 'emp';
export type TriggerId = 'start' | 'see' | 'near' | 'push' | 'edge';

export interface AbilityPick {
  id: AbilityId;
  trigger: TriggerId;
}

/** Qobiliyat faol bo'lgan paytdagi ko'paytiruvchilar */
export interface AbilityFx {
  speed?: number;
  force?: number;
  grip?: number;
  /** Robot joyidan qimirlamaydi */
  anchor?: boolean;
  /** Sensor masofasi ko'paytiruvchisi */
  range?: number;
  /** Raqib sensorlari bu robotni ko'rmaydi */
  stealth?: boolean;
}

export interface AbilityDef {
  id: AbilityId;
  /** Ta'sir davomiyligi, s */
  dur: number;
  /** Bir raundda necha marta ishlatiladi */
  uses: number;
  /** Qayta ishlatishgacha kutish, s */
  cooldown: number;
  triggers: TriggerId[];
  fx: AbilityFx;
  /** Tugagandan keyingi "jarima" (masalan, qizib ketish) */
  after?: { dur: number; fx: AbilityFx };
  /** Bir zumlik ta'sir */
  instant?: 'stun' | 'recenter';
  /** Qaysi nishon bilan ochiladi (sirli qobiliyat) */
  secret?: string;
  color: string;
  name: L10n;
  text: L10n;
  science: L10n;
}

export const TRIGGERS: Record<TriggerId, L10n> = {
  start: { uz: 'Raund boshida', ru: 'В начале раунда', en: 'At the start of the round' },
  see: { uz: "Raqibni ko'rganda", ru: 'При обнаружении соперника', en: 'When the opponent is detected' },
  near: { uz: 'Raqib 15 sm dan yaqin kelganda', ru: 'Когда соперник ближе 15 см', en: 'When the opponent is closer than 15 cm' },
  push: { uz: 'Raqibga 0,4 s dan ortiq tiralganda', ru: 'Когда робот упирается в соперника дольше 0,4 с', en: 'After pushing against the opponent for 0.4 s' },
  edge: { uz: 'Ring chetiga yetganda', ru: 'Когда робот достигает края ринга', en: 'When the robot reaches the edge' },
};

export const ABILITIES: AbilityDef[] = [
  {
    id: 'turbo', dur: 1.5, uses: 1, cooldown: 0, triggers: ['near', 'see', 'push', 'start'], fx: { speed: 1.45, force: 1.4 }, color: '#ff9f1c',
    name: { uz: 'Turbo', ru: 'Турбо', en: 'Turbo' },
    text: { uz: '1,5 soniya davomida tezlik va itarish kuchi 1,4 baravar oshadi.', ru: 'На 1,5 секунды скорость и сила толчка вырастают в 1,4 раза.', en: 'For 1.5 seconds speed and pushing force rise 1.4 times.' },
    science: { uz: "LiPo akkumulyator qisqa muddatga odatdagidan ko'proq tok bera oladi.", ru: 'LiPo-аккумулятор способен кратковременно отдавать повышенный ток.', en: 'A LiPo battery can deliver extra current for a short burst.' },
  },
  {
    id: 'anchor', dur: 2, uses: 2, cooldown: 1.5, triggers: ['push', 'edge', 'near'], fx: { grip: 2.2, anchor: true }, color: '#9aa3ae',
    name: { uz: "Po'lat oyoq", ru: 'Стальная нога', en: 'Steel foot' },
    text: { uz: "2 soniya davomida tortishish 2,2 baravar kuchayadi, lekin robot joyidan qimirlamaydi.", ru: 'На 2 секунды сцепление усиливается в 2,2 раза, но робот стоит на месте.', en: 'For 2 seconds grip is 2.2 times stronger, but the robot cannot move.' },
    science: { uz: "Tortishish kuchi F = μ · N: bosim (N) oshsa, robotni itarish qiyinlashadi.", ru: 'Сила сцепления F = μ · N: чем больше прижим N, тем труднее сдвинуть робота.', en: 'Grip is F = μ · N: more downforce N makes the robot harder to shove.' },
  },
  {
    id: 'eagle', dur: 4, uses: 1, cooldown: 0, triggers: ['start', 'edge', 'see'], fx: { range: 1.6 }, color: '#ffc861',
    name: { uz: "Burgut ko'zi", ru: 'Орлиный глаз', en: 'Eagle eye' },
    text: { uz: "4 soniya davomida masofa sensorlari 1,6 baravar uzoqroqni ko'radi.", ru: 'В течение 4 секунд дальномеры видят в 1,6 раза дальше.', en: 'For 4 seconds the distance sensors see 1.6 times farther.' },
    science: { uz: "Sensor o'lchov vaqtini uzaytirsa, uzoqroqdan qaytgan kuchsiz signalni ham ajrata oladi.", ru: 'Если датчик измеряет дольше, он различает и слабый сигнал от дальнего объекта.', en: 'A longer measurement lets a sensor pick out the weak echo from a far object.' },
  },
  {
    id: 'ram', dur: 1.2, uses: 2, cooldown: 2, triggers: ['push', 'near'], fx: { force: 1.6, grip: 1.25 }, color: '#ef4444',
    name: { uz: 'Taran', ru: 'Таран', en: 'Ram' },
    text: { uz: "1,2 soniya davomida itarish kuchi 1,6 baravar oshadi — tiralib qolgan raqibni joyidan qo'zg'atadi.", ru: 'На 1,2 секунды сила толчка вырастает в 1,6 раза — сдвигает упёршегося соперника.', en: 'For 1.2 seconds pushing force rises 1.6 times — enough to shift a stuck opponent.' },
    science: { uz: "Motor to'xtab turganda eng katta momentni beradi: qisqa muddatli katta tok — katta kuch.", ru: 'Мотор даёт наибольший момент на упоре: кратковременный большой ток — большая сила.', en: 'A motor gives its greatest torque at stall: a short burst of high current means high force.' },
  },
  {
    id: 'stealth', dur: 3, uses: 1, cooldown: 0, triggers: ['start', 'see', 'edge'], fx: { stealth: true }, color: '#94a3b8',
    name: { uz: "Ko'rinmaslik", ru: 'Невидимость', en: 'Stealth' },
    text: { uz: "3 soniya davomida raqib sensorlari robotingizni ko'rmaydi.", ru: 'В течение 3 секунд датчики соперника не видят вашего робота.', en: "For 3 seconds the opponent's sensors cannot see your robot." },
    science: { uz: "Qiya va yumshoq sirt ultratovush va infraqizil nurni sensorga qaytarmaydi.", ru: 'Наклонная и мягкая поверхность не возвращает ультразвук и ИК-луч к датчику.', en: 'A slanted, soft surface does not bounce ultrasound or infrared back to the sensor.' },
  },
  {
    id: 'overclock', dur: 12, uses: 1, cooldown: 0, triggers: ['start'], fx: { force: 1.25, speed: 1.1 }, after: { dur: 999, fx: { force: 0.8, speed: 0.9 } }, color: '#f43f5e',
    name: { uz: 'Overclock', ru: 'Разгон', en: 'Overclock' },
    text: { uz: "12 soniya davomida kuch 25% oshadi. Keyin motorlar qiziydi va quvvat 20% pasayadi.", ru: 'В течение 12 секунд сила выше на 25%. Затем моторы нагреваются, и мощность падает на 20%.', en: 'For 12 seconds force is up 25%. Then the motors heat up and power drops 20%.' },
    science: { uz: "Ruxsat etilganidan yuqori kuchlanishda motor haqiqatan ham qizib ketadi.", ru: 'При напряжении выше допустимого мотор действительно перегревается.', en: 'Run above its rated voltage, a motor really does overheat.' },
  },
  {
    id: 'lastChance', dur: 0.6, uses: 1, cooldown: 0, triggers: ['edge'], fx: { force: 1.5 }, instant: 'recenter', secret: 'first_win', color: '#5fd49a',
    name: { uz: "So'nggi imkoniyat", ru: 'Последний шанс', en: 'Last chance' },
    text: { uz: "Ringdan tushib ketish oldidan bir marta robotni markaz tomonga otadi.", ru: 'Один раз перед падением с ринга бросает робота к центру.', en: 'Once, just before falling off, it throws the robot back towards the centre.' },
    science: { uz: "Chiziq sensori aynan shu ishni qiladi — faqat u buni har doim bajaradi.", ru: 'Датчик линии делает то же самое — только постоянно.', en: 'A line sensor does exactly this — only all the time.' },
  },
  {
    id: 'emp', dur: 0.4, uses: 1, cooldown: 0, triggers: ['near', 'push'], fx: {}, instant: 'stun', secret: 'beat_medium', color: '#60a5fa',
    name: { uz: 'EMI zarba', ru: 'ЭМИ-удар', en: 'EMP strike' },
    text: { uz: "Raqib 12 sm dan yaqin bo'lsa, uning motorlarini 1 soniyaga to'xtatadi.", ru: 'Если соперник ближе 12 см, останавливает его моторы на 1 секунду.', en: 'If the opponent is closer than 12 cm, its motors stop for 1 second.' },
    science: { uz: "Elektromagnit impuls elektronikani ishdan chiqarishi mumkin. Haqiqiy musobaqalarda bunday ta'sir taqiqlangan.", ru: 'Электромагнитный импульс может нарушить работу электроники. На настоящих соревнованиях это запрещено.', en: 'An electromagnetic pulse can upset electronics. In real competitions this is forbidden.' },
  },
];

const BY_ID = new Map(ABILITIES.map((a) => [a.id, a]));

export function abilityDef(id: string): AbilityDef | undefined {
  return BY_ID.get(id as AbilityId);
}

/** Qobiliyat tanlovini tozalaydi: noma'lum identifikator yoki mos kelmaydigan shart tashlab yuboriladi. */
export function sanitizePicks(picks: unknown): AbilityPick[] {
  if (!Array.isArray(picks)) return [];
  const out: AbilityPick[] = [];
  for (const p of picks.slice(0, 2)) {
    const def = p && typeof p === 'object' ? abilityDef(String((p as AbilityPick).id)) : undefined;
    if (!def || out.some((x) => x.id === def.id)) continue;
    const trigger = (p as AbilityPick).trigger;
    out.push({ id: def.id, trigger: def.triggers.includes(trigger) ? trigger : def.triggers[0] });
  }
  return out;
}
