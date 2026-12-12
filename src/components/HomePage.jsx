import Link from 'next/link';
import { ArrowUpRight, ArrowRight, Info, Play, Plus } from 'lucide-react';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import HeroStage from './HeroStage';
import DemoShowcase from './DemoShowcase';
import PilotForm from './PilotForm';
import Enhancements from './Enhancements';
import MobileCta from './MobileCta';
import JsonLd from './JsonLd';
import Title from './Title';
import { CASES } from '@/lib/media';
import { faqJsonLd, organizationJsonLd } from '@/lib/seo';

export default function HomePage({ t, otherHref }) {
  const { hero, flow, demo, negocios, pasos, faq } = t;
  const linkIndustries = t.lang === 'es';
  const base = t.paths.home;
  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <JsonLd data={faqJsonLd(faq.items, t.lang)} />
      <a className="skip" href="#contenido">{t.skip}</a>
      <SiteHeader t={t} otherHref={otherHref} />
      <main id="contenido">
        {/* 1. Hero: propuesta de valor, CTA y demostración principal */}
        <section className="hero dark" aria-labelledby="hero-title">
          <div className="hero-glow" aria-hidden="true" />
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow"><span className="pulse" aria-hidden="true" />{hero.eyebrow}</p>
              <Title as="h1" id="hero-title" lines={hero.title} className="hero-title" />
              <p className="lede">{hero.lede}</p>
              <p className="hero-wa">{hero.wa}</p>
              <ul className="pillars">
                {hero.pillars.map((p) => <li key={p}>{p}</li>)}
              </ul>
              <div className="actions">
                <a className="btn btn-primary btn-lg" href="#piloto" data-track="cta_click" data-location="hero" data-target="piloto">{t.cta}<ArrowUpRight size={18} aria-hidden="true" /></a>
                <a className="btn btn-ghost btn-lg" href="#demo" data-demo-case="principal" data-location="hero" data-track="cta_click" data-target="demo">{t.cta2}<Play size={16} fill="currentColor" aria-hidden="true" /></a>
              </div>
              <p className="hero-note">
                <Info size={15} aria-hidden="true" />
                <span>{hero.note} <a href="#demo" data-demo-case="principal" data-location="hero-note">{flow.watch}<ArrowRight size={14} aria-hidden="true" /></a></span>
              </p>
            </div>
            <HeroStage t={hero} flow={flow} />
          </div>
        </section>

        {/* 2. Capacidades del agente con demostraciones seleccionables */}
        <section id="demo" className="section dark demo" aria-labelledby="demo-title">
          <div className="glow glow-a" aria-hidden="true" />
          <div className="container">
            <div className="section-head reveal">
              <p className="kicker">{demo.kicker}</p>
              <Title id="demo-title" lines={demo.title} variant="sans" />
              <p className="lede">{demo.lede}</p>
            </div>
            <DemoShowcase t={t} cases={CASES} locale={t.locale} />
          </div>
        </section>

        {/* 3. Tipos de negocios */}
        <section id="negocios" className="section light industries" aria-labelledby="negocios-title">
          <div className="container industries-grid">
            <div className="section-head reveal">
              <p className="kicker">{negocios.kicker}</p>
              <Title id="negocios-title" lines={negocios.title} />
            </div>
            <ul className="industry-list">
              {negocios.items.map(([name, href, body]) => (
                <li key={name} className="reveal">
                  {linkIndustries ? (
                    <Link href={href} className="industry-row" aria-label={`${name}: ${negocios.more}`}>
                      <span className="industry-name">{name}</span>
                      <span className="industry-body">{body}</span>
                      <ArrowUpRight className="industry-go" size={22} aria-hidden="true" />
                    </Link>
                  ) : (
                    <div className="industry-row">
                      <span className="industry-name">{name}</span>
                      <span className="industry-body">{body}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 4. Cómo empezar */}
        <section id="pasos" className="section mint steps" aria-labelledby="pasos-title">
          <div className="container">
            <div className="section-head reveal">
              <p className="kicker">{pasos.kicker}</p>
              <Title id="pasos-title" lines={pasos.title} variant="sans" />
            </div>
            <ol className="step-list">
              {pasos.items.map(([title, body], i) => (
                <li key={title} className="reveal">
                  <span className="step-num" aria-hidden="true">{i + 1}</span>
                  <div><h3>{title}</h3><p>{body}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 5. Solicitud de acceso al piloto */}
        <section id="piloto" className="section dark pilot" aria-labelledby="piloto-title">
          <div className="glow glow-a" aria-hidden="true" />
          <div className="container pilot-grid">
            <div className="pilot-copy reveal">
              <p className="kicker">{t.form.kicker}</p>
              <Title id="piloto-title" lines={t.form.title} />
              <p className="lede">{t.form.lede}</p>
            </div>
            <div className="pilot-card reveal">
              <PilotForm t={t} locale={t.locale} />
            </div>
          </div>
        </section>

        {/* 6. Preguntas frecuentes */}
        <section id="preguntas" className="section light faq" aria-labelledby="faq-title">
          <div className="container faq-grid">
            <div className="faq-head reveal">
              <p className="kicker">{faq.kicker}</p>
              <Title id="faq-title" lines={faq.title} variant="sans" />
            </div>
            <div className="faq-list">
              {faq.items.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}<Plus size={20} aria-hidden="true" /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter t={t} />
      <MobileCta label={t.stickyCta} base={base === '/' ? '/' : base} />
      <Enhancements locale={t.locale} />
    </>
  );
}
