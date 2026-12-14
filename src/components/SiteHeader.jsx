import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import Logo from './Logo';
import MobileMenu from './MobileMenu';

export default function SiteHeader({ t, otherHref }) {
  const base = t.paths.home === '/' ? '/' : t.paths.home;
  const anchor = (hash) => `${base}${hash}`;
  return (
    <header className="site-header">
      <div className="container header-row">
        <Logo href={t.paths.home} />
        <nav className="main-nav" aria-label={t.navLabel}>
          {t.nav.map(([text, hash]) => <a key={hash} href={anchor(hash)}>{text}</a>)}
        </nav>
        <div className="header-actions">
          {otherHref && (
            <Link className="lang" href={otherHref} hrefLang={t.paths.otherLabel.toLowerCase()} lang={t.paths.otherLabel.toLowerCase()}>
              {t.paths.otherName}
            </Link>
          )}
          <a className="btn btn-primary btn-sm" href={anchor('#piloto')} data-track="cta_click" data-location="header" data-target="piloto">
            {t.cta}<ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <MobileMenu label={t.menu} navLabel={t.navLabel} items={t.nav} cta={t.cta} base={base} otherHref={otherHref} otherLabel={t.paths.otherLabel} otherName={t.paths.otherName} />
        </div>
      </div>
    </header>
  );
}
