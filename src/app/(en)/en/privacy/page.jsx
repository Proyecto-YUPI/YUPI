import PrivacyPage from '@/components/PrivacyPage';
import en from '@/content/en';
import { privacy } from '@/content/privacy';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({ lang: 'en', ...privacy.en.meta, path: '/en/privacy', alternates: { es: '/privacidad', en: '/en/privacy' } });

export default function Page() {
  return <PrivacyPage t={en} otherHref="/privacidad" />;
}
