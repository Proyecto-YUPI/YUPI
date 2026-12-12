import Link from 'next/link';
import { ArrowUpRight, Check, Info, Play, ArrowRight, Plus } from 'lucide-react';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import HeroStage from './HeroStage';
import DemoShowcase from './DemoShowcase';
import PilotForm from './PilotForm';
import Enhancements from './Enhancements';
import JsonLd from './JsonLd';
import Title from './Title';
import Phone, { Window } from './Phone';
import { CASES } from '@/lib/media';
import { faqJsonLd, organizationJsonLd } from '@/lib/seo';

const Points = ({ items }) => (
  <ul className="points">
    {items.map((p) => <li key={p}><Check size={18} aria-hidden="true" /><span>{p}</span></li>)}
  </ul>
);

const DemoLink = ({ id, children, className = 'btn btn-dark', location }) => (
  <a className={className} href="#demo" data-demo-case={id} data-location={location}>
    {children}<Play size={16} fill="currentColor" aria-hidden="true" />
  </a>
);

export default function HomePage({ t, otherHref }) {
  const { hero, problems, demo, ventas, fiados, clientes, consola, negocios, pasos, faq } = t;
  const showIndustryLinks = t.lang === 'es';
  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <JsonLd data={faqJsonLd(faq.items, t.lang)} />
      <a className="skip" href="#contenido">{t.skip}</a>
      <SiteHeader t={t} otherHref={otherHref} />
      <main id="contenido">
        {/* 2. Hero */}
        <section className="hero dark" aria-labelledby="hero-title">
          <div className="hero-glow" aria-hidden="true" />
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow"><span className="pulse" aria-hidden="true" />{hero.eyebrow}</p>
              <Title as="h1" id="hero-title" lines={hero.title} className="hero-title" />
              <p className="lede">{hero.lede}</p>
              <p className="support">{hero.support}</p>
              <div className="actions">
                <a className="btn btn-primary btn-lg" href="#piloto" data-track="cta_click" data-location="hero" data-target="piloto">{t.cta}<ArrowUpRight size={18} aria-hidden="true" /></a>
                <a className="btn btn-ghost btn-lg" href="#demo" data-track="cta_click" data-location="hero" data-target="demo">{t.cta2}<Play size={16} fill="currentColor" aria-hidden="true" /></a>
              </div>
              <p className="hero-note"><Info size={16} aria-hidden="true" />{hero.note}</p>
            </div>
            <HeroStage t={hero} />
          </div>
          <ul className="container strip" aria-label={t.hero.eyebrow}>
            {t.strip.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </section>

        {/* 3. Problemas */}
        <section className="section light problems" aria-labelledby="problemas-title">
          <div className="container problems-grid">
            <div className="problems-head reveal">
              <p className="kicker">{problems.kicker}</p>
              <Title id="problemas-title" lines={problems.title} />
            </div>
            <ol className="problem-list">
              {problems.items.map(([title, body], i) => (
                <li key={title} className="reveal">
                  <span className="problem-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <div><h3>{title}</h3><p>{body}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 4. Demostración principal */}
        <section id="demo" className="section dark demo" aria-labelledby="demo-title">
          <div className="glow glow-a" aria-hidden="true" />
          <div className="container">
            <div className="section-head reveal">
              <p className="kicker">{demo.kicker}</p>
              <Title id="demo-title" lines={demo.title} />
              <p className="lede">{demo.lede}</p>
            </div>
            <DemoShowcase t={t} cases={CASES} locale={t.locale} />
          </div>
        </section>

        {/* 5. Ventas e inventario por voz */}
        <section id="ventas" className="section light feature" aria-labelledby="ventas-title">
          <div className="container feature-grid">
            <div className="feature-copy reveal">
              <p className="kicker">{ventas.kicker}</p>
              <Title id="ventas-title" lines={ventas.title} />
              <p className="lede">{ventas.body}</p>
              <Points items={ventas.points} />
              <div className="actions">
                <DemoLink id="ventas" location="ventas">{ventas.cta}</DemoLink>
                <a className="btn-link" href="#demo" data-demo-case="voz" data-location="ventas">{ventas.cta2}<ArrowRight size={16} aria-hidden="true" /></a>
              </div>
            </div>
            <div className="feature-art art-ventas reveal">
              <div className="blob" aria-hidden="true" />
              <Phone name="chat-ventas" alt={ventas.alts[0]} className="phone-lg" />
              <Phone name="chat-voz" alt={ventas.alts[1]} className="phone-md parallax" />
              <span className="chip chip-1">{ventas.chipOne}</span>
              <span className="chip chip-2">{ventas.chipTwo}</span>
            </div>
          </div>
        </section>

        {/* 6. Fiados */}
        <section id="fiados" className="section mint feature feature-rev" aria-labelledby="fiados-title">
          <div className="container feature-grid">
            <div className="feature-art art-fiados reveal">
              <Phone name="chat-fiados" alt={fiados.alt} className="phone-lg" />
              <blockquote className="pull">
                <p>{fiados.quote}</p>
                <footer>{fiados.quoteNote}</footer>
              </blockquote>
            </div>
            <div className="feature-copy reveal">
              <p className="kicker">{fiados.kicker}</p>
              <Title id="fiados-title" lines={fiados.title} />
              <p className="lede">{fiados.body}</p>
              <Points items={fiados.points} />
              <div className="actions"><DemoLink id="fiados" location="fiados">{fiados.cta}</DemoLink></div>
            </div>
          </div>
        </section>

        {/* 7. Atención al comprador */}
        <section id="clientes" className="section dark clients" aria-labelledby="clientes-title">
          <div className="glow glow-b" aria-hidden="true" />
          <div className="container feature-grid">
            <div className="feature-copy reveal">
              <p className="kicker">{clientes.kicker}</p>
              <Title id="clientes-title" lines={clientes.title} />
              <p className="lede">{clientes.body}</p>
              <Points items={clientes.points} />
              <div className="actions">
                <DemoLink id="comprador" className="btn btn-primary" location="clientes">{clientes.cta}</DemoLink>
                <a className="btn-link" href="#demo" data-demo-case="humano" data-location="clientes">{clientes.cta2}<ArrowRight size={16} aria-hidden="true" /></a>
              </div>
            </div>
            <div className="feature-art art-clients reveal">
              <Phone name="chat-comprador" alt={clientes.buyerAlt} className="phone-lg" />
              <figure className="handoff">
                <img src="/media/posters/07-atencion-humana.webp" alt={clientes.handoffAlt} width="1280" height="720" loading="lazy" decoding="async" />
                <figcaption>{clientes.handoffCaption}</figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* 8. Consola y control humano */}
        <section id="consola" className="section light console" aria-labelledby="consola-title">
          <div className="container console-grid">
            <div className="feature-copy reveal">
              <p className="kicker">{consola.kicker}</p>
              <Title id="consola-title" lines={consola.title} />
              <p className="lede">{consola.body}</p>
              <dl className="control-list">
                {consola.points.map(([term, def]) => (
                  <div key={term}><dt>{term}</dt><dd>{def}</dd></div>
                ))}
              </dl>
              <div className="actions"><DemoLink id="consola" location="consola">{consola.cta}</DemoLink></div>
            </div>
            <div className="console-art reveal">
              <Window name="consola" alt={consola.alt} title={consola.windowTitle} className="win-lg" />
            </div>
          </div>
        </section>

        {/* 9. Soluciones por negocio */}
        <section id="negocios" className="section dark industries" aria-labelledby="negocios-title">
          <div className="glow glow-c" aria-hidden="true" />
          <div className="container">
            <div className="section-head reveal">
              <p className="kicker">{negocios.kicker}</p>
              <Title id="negocios-title" lines={negocios.title} />
              <p className="lede">{negocios.lede}</p>
            </div>
            <ul className="industry-list">
              {negocios.items.map(([name, href, body]) => (
                <li key={name} className="reveal">
                  {showIndustryLinks ? (
                    <Link href={href} className="industry-row">
                      <span className="industry-name">{name}</span>
                      <span className="industry-body">{body}</span>
                      <span className="industry-go">{negocios.more}<ArrowUpRight size={18} aria-hidden="true" /></span>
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

        {/* 10. Onboarding */}
        <section className="section light steps" aria-labelledby="pasos-title">
          <div className="container">
            <div className="section-head reveal">
              <p className="kicker">{pasos.kicker}</p>
              <Title id="pasos-title" lines={pasos.title} />
            </div>
            <ol className="step-list">
              {pasos.items.map(([title, body], i) => (
                <li key={title} className="reveal">
                  <span className="step-num" aria-hidden="true">{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
            <p className="steps-note">{pasos.note}</p>
          </div>
        </section>

        {/* 11. FAQ */}
        <section id="preguntas" className="section light faq" aria-labelledby="faq-title">
          <div className="container faq-grid">
            <div className="faq-head reveal">
              <p className="kicker">{faq.kicker}</p>
              <Title id="faq-title" lines={faq.title} />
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

        {/* 12. Solicitud */}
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
      </main>
      <SiteFooter t={t} />
      <Enhancements locale={t.locale} />
    </>
  );
}
