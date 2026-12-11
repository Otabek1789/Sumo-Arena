import { EXPERIMENT_METAS } from './registry.generated';

type L = { uz: string; ru: string; en: string };
export type LabSection = 'robots' | 'sonar' | 'strategy' | 'battle' | 'tools';

export interface LabMeta {
  id: string;
  section: LabSection;
  order: number;
  title: L;
  short: L;
}

export const SECTIONS: { id: LabSection; title: L; text: L }[] = [
  { id: 'robots', title: { uz: 'Robot turlari', ru: 'Типы роботов', en: 'Robot types' }, text: { uz: "Sinflar, g'ildirak va gusenitsa, 2WD va 4WD, pichoq shakllari, og'ir sinf", ru: 'Классы, колёса и гусеницы, 2WD и 4WD, формы ножа, тяжёлый класс', en: 'Classes, wheels vs tracks, 2WD vs 4WD, blade shapes, the heavy class' } },
  { id: 'sonar', title: { uz: 'Ultratovush sensori', ru: 'Ультразвуковой датчик', en: 'Ultrasonic sensor' }, text: { uz: "Radar, tovush tezligi, ko'rinmas obyektlar, o'zaro xalaqit, sensorlarni solishtirish", ru: 'Радар, скорость звука, невидимые объекты, взаимные помехи, сравнение датчиков', en: 'Radar, speed of sound, invisible objects, crosstalk, sensor comparison' } },
  { id: 'strategy', title: { uz: 'Strategiya va ring', ru: 'Стратегия и ринг', en: 'Strategy and the ring' }, text: { uz: 'Dohyo qoidalari, taktikalar, keng tarqalgan xatolar va sinf turniri', ru: 'Правила дохё, тактики, частые ошибки и турнир для класса', en: 'Dohyo rules, tactics, common mistakes and a class tournament' } },
  { id: 'battle', title: { uz: 'Robotlar jangi', ru: 'Бои роботов', en: 'Robot combat' }, text: { uz: "Sumodan farqli sport: qurollar, arena to'siqlari va taktika", ru: 'Другой вид спорта: оружие, препятствия арены и тактика', en: 'A different sport: weapons, arena hazards and tactics' } },
  { id: 'tools', title: { uz: 'Asboblar', ru: 'Инструменты', en: 'Tools' }, text: { uz: 'Detallar kutubxonasi va saqlangan janglar', ru: 'Библиотека деталей и сохранённые бои', en: 'Parts library and saved matches' } },
];

const BUILTIN: LabMeta[] = [
  { id: 'tournament', section: 'strategy', order: 9, title: { uz: 'Mini turnir', ru: 'Мини-турнир', en: 'Mini tournament' }, short: { uz: 'Robotlaringiz va botlar o\'rtasida olimpik tizimdagi turnir', ru: 'Турнир на выбывание между вашими роботами и ботами', en: 'A knockout tournament between your robots and bots' } },
  { id: 'parts', section: 'tools', order: 1, title: { uz: 'Detallar kutubxonasi', ru: 'Библиотека деталей', en: 'Parts library' }, short: { uz: 'Barcha detallarning xususiyatlari va solishtirish', ru: 'Характеристики всех деталей и сравнение', en: 'Specs of every part, side by side' } },
  { id: 'replays', section: 'tools', order: 2, title: { uz: 'Janglarni qayta ko\'rish', ru: 'Повтор боёв', en: 'Match replays' }, short: { uz: 'Oxirgi janglarni istalgan kameradan tomosha qiling', ru: 'Смотрите последние бои с любой камеры', en: 'Watch your latest matches from any camera' } },
];

export const LAB_ITEMS: LabMeta[] = [...(EXPERIMENT_METAS as LabMeta[]), ...BUILTIN].sort((a, b) => a.order - b.order);

export function labItem(id: string): LabMeta | undefined {
  return LAB_ITEMS.find((x) => x.id === id);
}
