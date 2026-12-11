import type { Locale } from '@/core/catalog';
import en from './en';
import ru from './ru';
import type { LessonText } from './types';
import uz from './uz';

export * from './meta';
export * from './types';

const ALL: Record<Locale, Record<string, LessonText>> = { uz, ru, en };

/** Dars matni: tanlangan tilda bo'lmasa, o'zbekchasi qaytadi. */
export function lessonText(slug: string, locale: Locale): LessonText | undefined {
  return ALL[locale]?.[slug] ?? uz[slug];
}
