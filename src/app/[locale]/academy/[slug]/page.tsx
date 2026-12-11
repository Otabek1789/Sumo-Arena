import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { LessonView } from '@/components/academy/LessonView';
import { LESSONS, lessonMeta, lessonText } from '@/content/lessons';
import type { Locale } from '@/core/catalog';
import { routing } from '@/i18n/routing';

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => LESSONS.map((l) => ({ locale, slug: l.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const text = lessonText(slug, locale as Locale);
  return { title: text?.title, description: text?.summary };
}

export default async function LessonPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (!lessonMeta(slug)) notFound();
  return <LessonView slug={slug} />;
}
