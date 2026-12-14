import Link from 'next/link';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import Enhancements from './Enhancements';
import { privacy } from '@/content/privacy';

export default function PrivacyPage({ t, otherHref }) {
  const p = privacy[t.lang];
  return (
    <>
      <a className="skip" href="#contenido">{t.skip}</a>
      <SiteHeader t={t} otherHref={otherHref} />
      <main id="contenido" className="legal">
        <div className="container narrow">
          <p className="kicker">YUPPI</p>
          <h1 className="display">{p.title}</h1>
          <p className="legal-updated">{p.updated}</p>
          {p.sections.map(([title, body]) => (
            <section key={title}><h2>{title}</h2><p>{body}</p></section>
          ))}
          <Link className="btn-link" href={t.paths.home}>← {p.back}</Link>
        </div>
      </main>
      <SiteFooter t={t} />
      <Enhancements locale={t.locale} />
    </>
  );
}
