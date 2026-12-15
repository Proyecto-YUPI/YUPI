import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import es from '@/content/es';

export default function BusinessPage({ business }) {
  return <>
    <a className="skip" href="#contenido">Ir al contenido</a>
    <SiteHeader t={es} />
    <main id="contenido">
      <section className="section dark" aria-labelledby="business-title">
        <div className="container business-hero">
          <p className="kicker">Página comercial · {business.country}</p>
          {business.logo && <img className="business-logo" src={business.logo.src} alt={business.logo.alt} />}
          <h1 id="business-title" className="display hero-title-sm">{business.name}</h1>
          {business.category && <p className="business-category">{business.category}</p>}
          <p className="lede">{business.description}</p>
          <div className="actions"><a className="btn btn-primary btn-lg" href={`https://wa.me/${business.whatsapp}`} rel="noopener">Contactar por WhatsApp <span aria-hidden="true">↗</span></a></div>
        </div>
      </section>
      <section className="section light" aria-labelledby="contact-title">
        <div className="container business-details">
          <p className="kicker">Contacto</p>
          <h2 id="contact-title" className="display display-sm">Conversemos</h2>
          <p>WhatsApp: <a href={`https://wa.me/${business.whatsapp}`}>+{business.whatsapp}</a></p>
          <p>País: {business.country}</p>
          {business.address && <p>Dirección: {business.address}</p>}
          {business.hours && <p>Horarios: {business.hours}</p>}
          {business.catalog && <p><a href={business.catalog}>Ver catálogo</a></p>}
          {business.socialLinks.map((link) => <p key={link.url}><a href={link.url}>{link.label}</a></p>)}
          {business.images.length > 0 && <div className="business-images">{business.images.map((image) => <img key={image.src} src={image.src} alt={image.alt} loading="lazy" />)}</div>}
          <p className="business-provider">Página proporcionada por YUPPI como proveedor tecnológico. <a href="/privacidad">Política de privacidad de YUPPI</a>.</p>
        </div>
      </section>
    </main>
    <SiteFooter t={es} />
  </>;
}
