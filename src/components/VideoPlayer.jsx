'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play, RotateCcw, Volume2, VolumeX, Captions } from 'lucide-react';
import { track } from '@/lib/analytics';
import { mediaFor } from '@/lib/media';

const fmt = (s) => {
  if (!Number.isFinite(s)) return '0:00';
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

/**
 * Reproductor bajo demanda: no descarga el video hasta que la persona lo pide.
 * Controles propios accesibles (botones reales, barra de progreso con teclado, pantalla completa,
 * silencio y subtítulos cuando existan pistas WebVTT).
 */
export default function VideoPlayer({ slug, caseId, title, duration, labels, badges = [], locale = 'es', location = 'demo' }) {
  const media = mediaFor(slug);
  const box = useRef(null);
  const video = useRef(null);
  const hideTimer = useRef(null);
  const [orient, setOrient] = useState(null); // null = aún no se pidió; 'h' | 'v'
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [total, setTotal] = useState(0);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [awake, setAwake] = useState(true);

  const started = orient !== null;
  const vertical = orient === 'v';

  const wake = useCallback(() => {
    setAwake(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setAwake(false), 2600);
  }, []);

  useEffect(() => () => clearTimeout(hideTimer.current), []);
  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const start = () => {
    const isVertical = window.matchMedia('(max-width: 767px)').matches;
    setOrient(isVertical ? 'v' : 'h');
    setEnded(false);
    track('demo_play', { case: caseId, orientation: isVertical ? 'vertical' : 'horizontal', location, locale });
    wake();
  };

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
    wake();
  };

  const seek = (event) => {
    const el = video.current;
    if (el) el.currentTime = Number(event.target.value);
    setTime(Number(event.target.value));
  };

  const toggleFull = () => {
    const el = box.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else video.current?.webkitEnterFullscreen?.(); // iOS Safari
  };

  const toggleCaps = () => {
    const track0 = video.current?.textTracks?.[0];
    if (!track0) return;
    const next = !capsOn;
    track0.mode = next ? 'showing' : 'hidden';
    setCapsOn(next);
  };

  const controlsVisible = !playing || awake;

  return (
    <div
      ref={box}
      className={`vp ${vertical ? 'is-vertical' : ''} ${started && !ended ? 'is-live' : ''} ${full ? 'is-full' : ''}`}
      onPointerMove={started ? wake : undefined}
      onFocus={started ? wake : undefined}
    >
      {!started || ended ? (
        <>
          <picture>
            <source media="(max-width: 767px)" srcSet={media.posterVertical} />
            <img className="vp-poster" src={media.poster} alt="" width="1280" height="720" loading="lazy" decoding="async" />
          </picture>
          <div className="vp-shade" aria-hidden="true" />
          <div className="vp-info">
            <ul className="vp-badges" aria-hidden="true">{badges.map((b) => <li key={b}>{b}</li>)}</ul>
          </div>
          <button type="button" className="vp-play" onClick={start}>
            <span className="vp-disc">{ended ? <RotateCcw size={24} aria-hidden="true" /> : <Play size={26} fill="currentColor" aria-hidden="true" />}</span>
            <span className="vp-play-label">{ended ? labels.replay : `${labels.play} · ${duration}`}</span>
            <span className="sr-only">{title}</span>
          </button>
        </>
      ) : (
        <>
          <video
            ref={video}
            className="vp-video"
            src={vertical ? media.videoVertical : media.video}
            poster={vertical ? media.posterVertical : media.poster}
            autoPlay
            playsInline
            preload="auto"
            aria-label={title}
            onClick={toggle}
            onPlay={() => setPlaying(true)}
            onPause={() => { setPlaying(false); setAwake(true); }}
            onEnded={() => { setPlaying(false); setEnded(true); setAwake(true); }}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setTotal(e.currentTarget.duration)}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          >
            {media.subs.map((s) => <track key={s.src} kind="captions" srcLang={s.lang} label={s.label} src={s.src} />)}
          </video>
          <div className={`vp-bar ${controlsVisible ? 'is-visible' : ''}`}>
            <button type="button" className="vp-btn" onClick={toggle} aria-label={playing ? labels.pause : labels.play}>
              {playing ? <Pause size={20} fill="currentColor" aria-hidden="true" /> : <Play size={20} fill="currentColor" aria-hidden="true" />}
            </button>
            <span className="vp-time" aria-hidden="true">{fmt(time)}</span>
            <input
              className="vp-range"
              type="range"
              min="0"
              max={total || 0}
              step="0.1"
              value={Math.min(time, total || 0)}
              onChange={seek}
              aria-label={labels.progress}
              aria-valuetext={`${fmt(time)} / ${fmt(total)}`}
              style={{ '--p': total ? `${(time / total) * 100}%` : '0%' }}
            />
            <span className="vp-time" aria-hidden="true">{fmt(total)}</span>
            {media.subs.length > 0 && (
              <button type="button" className="vp-btn" onClick={toggleCaps} aria-pressed={capsOn} aria-label={labels.captions}>
                <Captions size={20} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="vp-btn" onClick={() => { const el = video.current; if (el) el.muted = !el.muted; }} aria-label={muted ? labels.unmute : labels.mute}>
              {muted ? <VolumeX size={20} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />}
            </button>
            <button type="button" className="vp-btn" onClick={toggleFull} aria-label={full ? labels.exitFullscreen : labels.fullscreen}>
              {full ? <Minimize2 size={20} aria-hidden="true" /> : <Maximize2 size={20} aria-hidden="true" />}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
