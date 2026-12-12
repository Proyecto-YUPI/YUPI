'use client';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export default function MobileMenu({ label, navLabel, items, cta, base, otherHref, otherLabel, otherName }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="menu-btn" type="button" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        <span className="sr-only">{label}</span>
      </button>
      <div id="mobile-nav" className="mobile-nav" hidden={!open}>
        <nav aria-label={navLabel}>
          {items.map(([text, hash]) => (
            <a key={hash} href={`${base}${hash}`} onClick={() => setOpen(false)}>{text}</a>
          ))}
        </nav>
        <div className="mobile-nav-foot">
          <a className="btn btn-primary" href={`${base}#piloto`} data-track="cta_click" data-location="menu" data-target="piloto" onClick={() => setOpen(false)}>{cta}</a>
          {otherHref && <a className="lang" href={otherHref} hrefLang={otherLabel.toLowerCase()} lang={otherLabel.toLowerCase()}>{otherName}</a>}
        </div>
      </div>
    </>
  );
}
