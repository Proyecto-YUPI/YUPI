'use client';
import { useState } from 'react';
import { Play } from 'lucide-react';
import { track } from '@/lib/analytics';
import { mediaFor } from '@/lib/media';

/** Reproductor bajo demanda: no descarga el video hasta que la persona lo pide. */
export default function InlinePlayer({ slug, caseId, title, playLabel, locale = 'es' }) {
  const media = mediaFor(slug);
  const [orient, setOrient] = useState(null);
  const start = () => {
    const vertical = window.matchMedia('(max-width: 767px)').matches;
    setOrient(vertical ? 'v' : 'h');
    track('demo_play', { case: caseId, orientation: vertical ? 'vertical' : 'horizontal', location: 'industry', locale });
  };
  return (
    <div className={`player ${orient === 'v' ? 'is-vertical' : ''}`}>
      {orient ? (
        <video
          className="player-video"
          src={orient === 'v' ? media.videoVertical : media.video}
          poster={orient === 'v' ? media.posterVertical : media.poster}
          controls autoPlay playsInline preload="auto" aria-label={title}
        />
      ) : (
        <>
          <picture>
            <source media="(max-width: 767px)" srcSet={media.posterVertical} />
            <img className="player-poster" src={media.poster} alt="" width="1280" height="720" loading="lazy" decoding="async" />
          </picture>
          <button type="button" className="player-play" onClick={start}>
            <span className="play-disc"><Play size={26} fill="currentColor" aria-hidden="true" /></span>
            <span className="sr-only">{playLabel}: {title}</span>
          </button>
        </>
      )}
    </div>
  );
}
