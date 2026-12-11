import { setRequestLocale } from 'next-intl/server';
import { ProfileView } from '@/components/auth/ProfileView';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ProfileView />;
}
