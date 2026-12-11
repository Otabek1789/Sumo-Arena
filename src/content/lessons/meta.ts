import type { LessonMeta } from './types';

export const LESSONS: LessonMeta[] = [
  { slug: 'robot-sumo-nima', tier: 'BEGINNER', order: 1, minutes: 8, viz: 'push', answers: [1, 2, 0, 3, 1], practice: { kind: 'match_played' }, practiceHref: '/arena?bot=easy' },
  { slug: 'sinflar-va-dohyo', tier: 'BEGINNER', order: 2, minutes: 10, viz: 'classes', answers: [2, 0, 1, 3, 0], practice: { kind: 'mass', minG: 450 }, practiceHref: '/garage' },
  { slug: 'robot-tuzilishi', tier: 'BEGINNER', order: 3, minutes: 12, viz: 'anatomy', answers: [0, 3, 1, 2, 2], practice: { kind: 'robot_saved' }, practiceHref: '/garage' },
  { slug: 'sensorlar', tier: 'BEGINNER', order: 4, minutes: 12, viz: 'sensors', answers: [3, 1, 0, 2, 1], practice: { kind: 'sensors', distance: 3, line: 4 }, practiceHref: '/garage' },
  { slug: 'birinchi-dastur', tier: 'BEGINNER', order: 5, minutes: 15, viz: 'states', answers: [1, 0, 2, 3, 0], practice: { kind: 'win', bot: 'easy' }, practiceHref: '/arena?bot=easy' },
];

export function lessonMeta(slug: string): LessonMeta | undefined {
  return LESSONS.find((l) => l.slug === slug);
}
