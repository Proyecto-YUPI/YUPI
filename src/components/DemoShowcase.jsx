'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { track } from '@/lib/analytics';
import { GROUPS } from '@/lib/media';
import VideoPlayer from './VideoPlayer';

export default function DemoShowcase({ t, cases, locale }) {
  const [active, setActive] = useState(cases[0].id);
  const scroller = useRef(null);
  const index = cases.findIndex((c) => c.id === active);
  const current = cases[index];
  const [title, desc] = t.demo.items[current.id];

  useEffect(() => {
    const onClick = (event) => {
      const el = event.target.closest?.('[data-demo-case]');
      if (!el || !cases.some((c) => c.id === el.dataset.demoCase)) return;
      setActive(el.dataset.demoCase);
      track('demo_select', { case: el.dataset.demoCase, location: el.dataset.location || 'hero', locale });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [cases, locale]);

  // En móvil, la lista es un carrusel horizontal: mantiene visible el caso activo.
  useEffect(() => {
    const box = scroller.current;
    const btn = box?.querySelector('[aria-pressed="true"]');
    if (!box || !btn || box.scrollWidth <= box.clientWidth) return;
    box.scrollTo({ left: btn.offsetLeft - (box.clientWidth - btn.offsetWidth) / 2, behavior: 'smooth' });
  }, [active]);

  const select = (id, where) => {
    setActive(id);
    track('demo_select', { case: id, location: where, locale });
  };
  const step = (delta) => select(cases[(index + delta + cases.length) % cases.length].id, 'arrows');

  return (
    <div className="demo-grid">
      <div className="demo-nav">
        <div className="demo-list" ref={scroller} role="group" aria-label={t.demo.list}>
          {GROUPS.map((group) => (
            <div className={`demo-group demo-group-${group}`} key={group}>
              <p className="demo-group-label">{t.demo.groups[group]}</p>
              <div className="demo-items">
                {cases.filter((c) => c.group === group).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="demo-item"
                    aria-pressed={c.id === active}
                    onClick={() => select(c.id, 'list')}
                  >
                    <span className="demo-item-title">{t.demo.items[c.id][0]}</span>
                    <span className="demo-time">{c.duration}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="demo-stepper">
          <button type="button" className="step-btn" onClick={() => step(-1)} aria-label={t.demo.prev}><ChevronLeft size={20} aria-hidden="true" /></button>
          <p className="step-count" aria-live="polite"><b>{index + 1}</b> / {cases.length}<span>{title}</span></p>
          <button type="button" className="step-btn" onClick={() => step(1)} aria-label={t.demo.next}><ChevronRight size={20} aria-hidden="true" /></button>
        </div>
      </div>

      <div className="demo-stage">
        <VideoPlayer
          key={current.id}
          slug={current.slug}
          caseId={current.id}
          title={title}
          duration={current.duration}
          labels={t.demo.player}
          badges={t.demo.badges}
          locale={locale}
        />
        <div className="demo-caption">
          <h3>{title}</h3>
          <p>{desc}</p>
        </div>
        <div className="demo-notice">
          <p><Info size={16} aria-hidden="true" />{t.demo.notice}</p>
          <details>
            <summary>{t.demo.noticeMore}</summary>
            <p>{t.demo.noticeLong}</p>
          </details>
        </div>
      </div>
    </div>
  );
}
