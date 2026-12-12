import { SITE_URL, absoluteUrl } from '@/lib/site';

export const dynamic = 'force-static';

export default function robots() {
  return { rules: { userAgent: '*', allow: '/' }, ...(SITE_URL ? { sitemap: absoluteUrl('/sitemap.xml') } : {}) };
}
