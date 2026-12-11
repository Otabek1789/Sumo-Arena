import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BrainEditor } from '@/components/brain/BrainEditor';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'brain' });
  return { title: t('editorTitle') };
}

export default async function BrainEditorPage({ params }: { params: Promise<{ locale: string; programId: string }> }) {
  const { locale, programId } = await params;
  setRequestLocale(locale);
  return <BrainEditor programId={programId} />;
}
