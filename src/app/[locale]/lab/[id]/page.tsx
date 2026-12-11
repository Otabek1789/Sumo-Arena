import { setRequestLocale } from 'next-intl/server';
import { LabExperiment } from '@/components/lab/LabPage';

export default async function LabExperimentPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <LabExperiment id={id} />;
}
