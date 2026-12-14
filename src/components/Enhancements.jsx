'use client';
import { useEffect } from 'react';
import { track } from '@/lib/analytics';

/** Revelado al desplazar + medición de clics (solo atributos data-*, sin datos personales). */
export default function Enhancements({ locale }) {
  useEffect(() => {
    const root = document.documentElement;
    const els = [...document.querySelectorAll('.reveal')];
    let io;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px' });
      els.forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('in');
        else io.observe(el);
      });
      root.classList.add('reveal-ready');
    }
    const onClick = (event) => {
      const el = event.target.closest?.('[data-track]');
      if (!el) return;
      track(el.dataset.track, { location: el.dataset.location, target: el.dataset.target, locale });
    };
    document.addEventListener('click', onClick);
    return () => { io?.disconnect(); document.removeEventListener('click', onClick); };
  }, [locale]);
  return null;
}
