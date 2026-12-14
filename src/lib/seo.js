import { SITE_URL, absoluteUrl } from './site';

const OG_IMAGE = '/og/yupi-og.png';

/**
 * Metadatos por página. Todo lo que requiere el dominio (canonical, hreflang, og:url, og:image)
 * solo se emite cuando NEXT_PUBLIC_SITE_URL está definido, para no publicar URLs incorrectas.
 */
export function pageMetadata({ lang, title, description, path, alternates }) {
  const meta = {
    title,
    description,
    openGraph: {
      type: 'website',
      siteName: 'YUPPI',
      title,
      description,
      locale: lang === 'en' ? 'en_US' : 'es_BO',
    },
    twitter: { card: 'summary_large_image', title, description },
    icons: { icon: '/yuppi-symbol.svg' },
  };
  if (SITE_URL) {
    meta.metadataBase = new URL(SITE_URL);
    meta.alternates = { canonical: absoluteUrl(path) };
    if (alternates) {
      meta.alternates.languages = {
        es: absoluteUrl(alternates.es),
        en: absoluteUrl(alternates.en),
        'x-default': absoluteUrl(alternates.es),
      };
    }
    meta.openGraph.url = absoluteUrl(path);
    meta.openGraph.images = [{ url: absoluteUrl(OG_IMAGE), width: 1200, height: 630, alt: 'YUPPI: tu negocio, en una conversación' }];
    meta.twitter.images = [absoluteUrl(OG_IMAGE)];
  }
  return meta;
}

export function organizationJsonLd() {
  if (!SITE_URL) return null;
  return [
    { '@context': 'https://schema.org', '@type': 'Organization', name: 'YUPPI', url: SITE_URL, logo: absoluteUrl('/og/yupi-logo-512.png') },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'YUPPI', url: SITE_URL, inLanguage: ['es', 'en'] },
  ];
}

export function faqJsonLd(items, lang) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: lang,
    mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}
