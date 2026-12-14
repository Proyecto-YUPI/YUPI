import PrivacyPage from '@/components/PrivacyPage';
import es from '@/content/es';
import { privacy } from '@/content/privacy';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({ lang: 'es', ...privacy.es.meta, path: '/privacidad', alternates: { es: '/privacidad', en: '/en/privacy' } });

export default function Page() {
  return <PrivacyPage t={es} otherHref="/en/privacy" />;
}
