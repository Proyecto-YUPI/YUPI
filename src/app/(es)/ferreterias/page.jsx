import IndustryPage from '@/components/IndustryPage';
import industries from '@/content/industries';
import { pageMetadata } from '@/lib/seo';

const data = industries.ferreterias;
export const metadata = pageMetadata({ lang: 'es', ...data.meta, path: '/ferreterias' });

export default function Page() {
  return <IndustryPage data={data} />;
}
