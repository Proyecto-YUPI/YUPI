'use client';
import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

/**
 * CTA inferior persistente solo en móvil. Aparece al pasar el hero y se oculta cuando están a la vista
 * el formulario, el reproductor de video (para no tapar sus controles) o el pie de página.
 */
export default function MobileCta({ label, base = '/' }) {
  const [pastHero, setPastHero] = useState(false);
  const [blocked, setBlocked] = useState(0);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const hero = document.querySelector('.hero');
    const watch = [...document.querySelectorAll('#piloto, .vp, .site-footer')];
    const heroIo = new IntersectionObserver(([e]) => setPastHero(!e.isIntersecting), { threshold: 0.05 });
    if (hero) heroIo.observe(hero); else setPastHero(true);
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      setBlocked(seen.size);
    }, { threshold: 0.15 });
    watch.forEach((el) => io.observe(el));
    return () => { heroIo.disconnect(); io.disconnect(); };
  }, []);

  const show = pastHero && blocked === 0;
  return (
    <div className={`mobile-cta ${show ? 'is-on' : ''}`} aria-hidden={!show}>
      <a className="btn btn-primary btn-lg" href={`${base}#piloto`} tabIndex={show ? 0 : -1} data-track="cta_click" data-location="sticky" data-target="piloto">
        {label}<ArrowUpRight size={18} aria-hidden="true" />
      </a>
    </div>
  );
}
