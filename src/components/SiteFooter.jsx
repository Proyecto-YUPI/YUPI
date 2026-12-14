import Link from 'next/link';
import Logo from './Logo';
import { WHATSAPP_URL } from '@/lib/site';
import { industryList } from '@/content/industries';

export default function SiteFooter({ t }) {
  const showIndustries = t.lang === 'es';
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Logo href={t.paths.home} />
          <p className="footer-tag">{t.footer.tagline}</p>
          <p className="footer-made">{t.footer.made}</p>
        </div>
        <nav aria-label={t.footer.links} className="footer-links">
          {showIndustries && industryList.map((i) => <Link key={i.slug} href={`/${i.slug}`}>{i.name}</Link>)}
          <Link href={t.paths.privacy}>{t.footer.privacy}</Link>
          {WHATSAPP_URL && <a href={WHATSAPP_URL} data-track="contact_click" data-location="footer" data-target="whatsapp" rel="noopener">WhatsApp</a>}
        </nav>
        <p className="footer-legal">{t.footer.legal}</p>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} YUPPI</span>
      </div>
    </footer>
  );
}
