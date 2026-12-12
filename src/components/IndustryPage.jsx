import Link from 'next/link';
import { ArrowUpRight, Check, Info } from 'lucide-react';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import VideoPlayer from './VideoPlayer';
import Enhancements from './Enhancements';
import Title from './Title';
import Phone, { Window } from './Phone';
import es from '@/content/es';
import { CASES } from '@/lib/media';

export default function IndustryPage({ data }) {
  const t = es;
  const c = CASES.find((x) => x.id === data.caseId);
  const isConsole = data.image === 'consola';
  return (
    <>
      <a className="skip" href="#contenido">{t.skip}</a>
      <SiteHeader t={t} />
      <main id="contenido">
        <section className="hero hero-sub dark" aria-labelledby="ind-title">
          <div className="hero-glow" aria-hidden="true" />
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow"><span className="pulse" aria-hidden="true" />{data.eyebrow}</p>
              <Title as="h1" id="ind-title" lines={data.title} className="hero-title hero-title-sm" />
              <p className="lede">{data.lede}</p>
              <div className="actions">
                <a className="btn btn-primary btn-lg" href="/#piloto" data-track="cta_click" data-location={`industry-${data.slug}`} data-target="piloto">{t.cta}<ArrowUpRight size={18} aria-hidden="true" /></a>
              </div>
            </div>
            <div className="sub-art">
              {isConsole
                ? <Window name={data.image} alt={data.imageAlt} title={t.hero.stageConsole} className="win-lg" priority />
                : <Phone name={data.image} alt={data.imageAlt} className="phone-lg" priority />}
            </div>
          </div>
        </section>

        <section className="section light scenes" aria-labelledby="scenes-title">
          <div className="container problems-grid">
            <div className="problems-head">
              <p className="kicker">{data.eyebrow}</p>
              <h2 id="scenes-title" className="display">Así se ve<br /><em>{data.where}</em></h2>
            </div>
            <ol className="problem-list">
              {data.scenes.map(([title, body], i) => (
                <li key={title}>
                  <span className="problem-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <div><h3>{title}</h3><p>{body}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section dark" aria-labelledby="ind-demo-title">
          <div className="glow glow-a" aria-hidden="true" />
          <div className="container ind-demo">
            <div className="feature-copy">
              <p className="kicker">{t.demo.kicker}</p>
              <h2 id="ind-demo-title" className="display">{t.demo.items[c.id][0]}</h2>
              <p className="lede">{t.demo.items[c.id][1]}</p>
              <ul className="points">
                {data.points.map((p) => <li key={p}><Check size={18} aria-hidden="true" /><span>{p}</span></li>)}
              </ul>
            </div>
            <div>
              <VideoPlayer slug={c.slug} caseId={c.id} title={t.demo.items[c.id][0]} duration={c.duration} labels={t.demo.player} badges={t.demo.badges} location="industry" />
              <div className="demo-notice"><p><Info size={16} aria-hidden="true" />{t.demo.notice}</p></div>
            </div>
          </div>
        </section>

        <section className="section light ind-note" aria-labelledby="ind-note-title">
          <div className="container narrow">
            <h2 id="ind-note-title" className="display display-sm">{data.faqTitle}</h2>
            <p className="note-body"><Info size={20} aria-hidden="true" />{data.note}</p>
            <div className="actions">
              <a className="btn btn-dark btn-lg" href="/#piloto" data-track="cta_click" data-location={`industry-${data.slug}-end`} data-target="piloto">{t.cta}<ArrowUpRight size={18} aria-hidden="true" /></a>
              <Link className="btn-link" href="/#negocios">Ver otros rubros</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter t={t} />
      <Enhancements locale="es" />
    </>
  );
}
