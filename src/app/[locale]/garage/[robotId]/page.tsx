import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { GarageEditor } from '@/components/garage/GarageEditor';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'garage' });
  return { title: t('editorTitle') };
}

export default async function GarageEditorPage({ params }: { params: Promise<{ locale: string; robotId: string }> }) {
  const { locale, robotId } = await params;
  setRequestLocale(locale);
  return <GarageEditor robotId={robotId} />;
}
