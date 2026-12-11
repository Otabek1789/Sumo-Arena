import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import en from './messages/en';
import ru from './messages/ru';
import uz from './messages/uz';
import { routing } from './routing';

type Messages = { [key: string]: string | Messages };

/** Tarjimasi yo'q kalitlar uchun o'zbekcha matn zaxira sifatida ishlatiladi. */
function withFallback(base: Messages, over: Messages): Messages {
  const out: Messages = { ...base };
  for (const key of Object.keys(over)) {
    const b = base[key];
    const o = over[key];
    out[key] = typeof b === 'object' && typeof o === 'object' ? withFallback(b, o) : o;
  }
  return out;
}

const ALL: Record<string, Messages> = {
  uz: uz as Messages,
  ru: withFallback(uz as Messages, ru as Messages),
  en: withFallback(uz as Messages, en as Messages),
};

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return { locale, messages: ALL[locale] };
});
