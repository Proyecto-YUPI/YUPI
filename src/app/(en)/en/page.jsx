import HomePage from '@/components/HomePage';
import en from '@/content/en';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({ lang: 'en', ...en.meta, path: '/en', alternates: { es: '/', en: '/en' } });

export default function Page() {
  return <HomePage t={en} otherHref="/" />;
}
