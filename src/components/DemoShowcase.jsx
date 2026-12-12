'use client';
import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { track } from '@/lib/analytics';
import { mediaFor } from '@/lib/media';

export default function DemoShowcase({ t, cases, locale }) {
  const [active, setActive] = useState(cases[0].id);
  const [playing, setPlaying] = useState(false);
  const [orient, setOrient] = useState('h');
  const tabs = useRef([]);
  const current = cases.find((c) => c.id === active);
  const media = mediaFor(current.slug);
  const [title, desc] = t.demo.items[current.id];

  useEffect(() => {
    const pick = (id) => {
      if (cases.some((c) => c.id === id)) { setActive(id); setPlaying(false); }
    };
    const onClick = (event) => {
      const el = event.target.closest?.('[data-demo-case]');
      if (!el) return;
      pick(el.dataset.demoCase);
      track('demo_select', { case: el.dataset.demoCase, location: el.dataset.location || 'section', locale });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [cases, locale]);

  const select = (id) => {
    setActive(id);
    setPlaying(false);
    track('demo_select', { case: id, location: 'tabs', locale });
  };
  const start = () => {
    const vertical = window.matchMedia('(max-width: 767px)').matches;
    setOrient(vertical ? 'v' : 'h');
    setPlaying(true);
    track('demo_play', { case: current.id, orientation: vertical ? 'vertical' : 'horizontal', locale });
  };
  const onKey = (event, index) => {
    const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : cases.length - 1;
      select(cases[next].id); tabs.current[next]?.focus();
    } else if (keys[event.key]) {
      event.preventDefault();
      const next = (index + keys[event.key] + cases.length) % cases.length;
      select(cases[next].id); tabs.current[next]?.focus();
    }
  };

  const vertical = playing && orient === 'v';
  return (
    <div className="demo-grid">
      <div className="demo-tabs" role="tablist" aria-label={t.demo.cases} aria-orientation="vertical">
        {cases.map((c, index) => (
          <button
            key={c.id}
            ref={(el) => { tabs.current[index] = el; }}
            id={`tab-${c.id}`}
            role="tab"
            type="button"
            aria-selected={c.id === active}
            aria-controls="demo-panel"
            tabIndex={c.id === active ? 0 : -1}
            className="demo-tab"
            onClick={() => select(c.id)}
            onKeyDown={(event) => onKey(event, index)}
          >
            <span className="demo-num">{String(index + 1).padStart(2, '0')}</span>
            <span className="demo-tab-title">{t.demo.items[c.id][0]}</span>
            <span className="demo-time">{c.duration}</span>
          </button>
        ))}
      </div>
      <div id="demo-panel" role="tabpanel" aria-labelledby={`tab-${current.id}`} className="demo-panel">
        <div className={`player ${vertical ? 'is-vertical' : ''} ${playing ? 'is-playing' : ''}`}>
          {playing ? (
            <video
              key={`${current.id}-${orient}`}
              className="player-video"
              src={orient === 'v' ? media.videoVertical : media.video}
              poster={orient === 'v' ? media.posterVertical : media.poster}
              controls
              autoPlay
              playsInline
              preload="auto"
              aria-label={`${t.demo.labelPrefix}: ${title}`}
              onEnded={() => setPlaying(false)}
            />
          ) : (
            <>
              <picture>
                <source media="(max-width: 767px)" srcSet={media.posterVertical} />
                <img className="player-poster" src={media.poster} alt="" width="1280" height="720" decoding="async" />
              </picture>
              <button type="button" className="player-play" onClick={start}>
                <span className="play-disc"><Play size={26} fill="currentColor" aria-hidden="true" /></span>
                <span className="sr-only">{t.demo.play}: {title}</span>
              </button>
            </>
          )}
        </div>
        <div className="demo-caption">
          <h3>{title}</h3>
          <p>{desc}</p>
          <p className="demo-notice">{t.demo.notice}</p>
        </div>
      </div>
    </div>
  );
}
