import { SITE_URL, absoluteUrl } from '@/lib/site';
import { industryList } from '@/content/industries';
import { publishedBusinesses } from '@/content/businesses';

export const dynamic = 'force-static';

// Sin dominio definitivo no se publican URLs (devolvería direcciones incorrectas).
export default function sitemap() {
  if (!SITE_URL) return [];
  const pair = (es, en) => ({ es: absoluteUrl(es), en: absoluteUrl(en) });
  return [
    { url: absoluteUrl('/'), alternates: { languages: pair('/', '/en') }, changeFrequency: 'monthly', priority: 1 },
    { url: absoluteUrl('/en'), alternates: { languages: pair('/', '/en') }, changeFrequency: 'monthly', priority: 0.8 },
    ...industryList.map((i) => ({ url: absoluteUrl(`/${i.slug}`), changeFrequency: 'monthly', priority: 0.7 })),
    ...publishedBusinesses.map((b) => ({ url: absoluteUrl(`/negocios/${b.slug}`), changeFrequency: 'monthly', priority: 0.7 })),
    { url: absoluteUrl('/privacidad'), alternates: { languages: pair('/privacidad', '/en/privacy') }, changeFrequency: 'yearly', priority: 0.3 },
    { url: absoluteUrl('/en/privacy'), alternates: { languages: pair('/privacidad', '/en/privacy') }, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
