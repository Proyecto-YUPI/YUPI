import HomePage from '@/components/HomePage';
import es from '@/content/es';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({ lang: 'es', ...es.meta, path: '/', alternates: { es: '/', en: '/en' } });

export default function Page() {
  return <HomePage t={es} otherHref="/en" />;
}
