import { notFound } from 'next/navigation';
import BusinessPage from '@/components/BusinessPage';
import { publishedBusinesses } from '@/content/businesses';
import { pageMetadata } from '@/lib/seo';

export const dynamicParams = false;
export function generateStaticParams() {
  return publishedBusinesses.length ? publishedBusinesses.map(({ slug }) => ({ slug })) : [{ slug: '_no-disponible' }];
}

async function getBusiness(params) {
  const { slug } = await params;
  const business = publishedBusinesses.find((item) => item.slug === slug);
  if (!business) notFound();
  return business;
}

export async function generateMetadata({ params }) {
  const business = await getBusiness(params);
  return pageMetadata({ lang: 'es', title: `${business.name} | YUPPI`, description: business.description, path: `/negocios/${business.slug}` });
}

export default async function Page({ params }) {
  return <BusinessPage business={await getBusiness(params)} />;
}
