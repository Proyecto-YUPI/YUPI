'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Mic, Play } from 'lucide-react';

// Alturas fijas de las barras de la onda (deterministas: sin diferencias entre servidor y cliente).
const BARS = Array.from({ length: 26 }, (_, i) => Math.round(30 + 55 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.55))));
// Duración (ms) de cada paso de la escena antes de pasar al siguiente.
const TIMELINE = [2600, 2200, 1000, 3200, 1700, 4200];
const START_QTY = 37;
const END_QTY = 35;

/**
 * Escena ilustrativa: nota de voz → confirmación → venta registrada → inventario actualizado → un comprador pregunta.
 * Los textos y cifras están rotulados como ejemplo ilustrativo; las grabaciones reales están en la sección de demostración.
 * Motion (carga diferida) anima el contador y el toque del botón; el resto es CSS.
 */
export default function HeroFlow({ t }) {
  const root = useRef(null);
  const confirmRef = useRef(null);
  const motion = useRef(null);
  const [step, setStep] = useState(0);
  const [qty, setQty] = useState(START_QTY);
  const [inView, setInView] = useState(true);

  // Movimiento reducido: se muestra el estado final y no hay bucle.
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => { setReduce(mq.matches); if (mq.matches) { setStep(5); setQty(END_QTY); } };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // Carga diferida de Motion (solo para el contador y el toque del botón).
  useEffect(() => {
    let alive = true;
    const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 800));
    const handle = idle(() => import('motion').then((m) => { if (alive) motion.current = m; }));
    return () => { alive = false; (window.cancelIdleCallback ?? clearTimeout)(handle); };
  }, []);

  // La escena solo corre cuando está a la vista.
  useEffect(() => {
    const el = root.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduce || !inView) return undefined;
    const timer = setTimeout(() => {
      if (step === 5) { setStep(0); setQty(START_QTY); } else setStep(step + 1);
    }, TIMELINE[step]);
    return () => clearTimeout(timer);
  }, [step, reduce, inView]);

  // Microanimaciones con Motion en los pasos clave.
  useEffect(() => {
    const m = motion.current;
    if (step === 2 && m && confirmRef.current) m.animate(confirmRef.current, { scale: [1, 0.9, 1] }, { duration: 0.4 });
    if (step === 3) {
      if (m) m.animate(START_QTY, END_QTY, { duration: 0.9, ease: 'easeOut', onUpdate: (v) => setQty(Math.round(v)) });
      else setQty(END_QTY);
    }
  }, [step]);

  const done = step >= 3;
  return (
    <div className="flow" ref={root} data-step={step} role="img" aria-label={t.alt}>
      <div className="flow-phone" aria-hidden="true">
        <div className="flow-head">
          <span className="flow-avatar"><img src="/yuppi-symbol.svg" alt="" width="22" height="20" /></span>
          <div>
            <strong>{t.title}</strong>
            <small>{t.sub}</small>
          </div>
        </div>

        <div className="flow-chat">
          <div className="msg msg-in msg-hello on"><p>{t.hello}</p></div>

          <div className="msg msg-out msg-voice on">
            <button type="button" tabIndex={-1} className="voice-play"><Play size={14} fill="currentColor" /></button>
            <span className={`wave ${step === 0 ? 'live' : ''}`}>
              {BARS.map((h, i) => <i key={i} style={{ height: `${h}%`, animationDelay: `${(i % 9) * 70}ms` }} />)}
            </span>
            <span className="voice-time">0:04</span>
            <p className="voice-meta"><Mic size={11} />{t.voice} · {t.synthetic}</p>
            <p className="voice-text">«{t.transcript}»</p>
          </div>

          <div className={`msg msg-in msg-ask ${step >= 1 ? 'on' : ''}`}>
            <p>{t.ask}</p>
            <div className="ask-actions">
              <span ref={confirmRef} className={`pill pill-ok ${step === 2 ? 'is-tap' : ''} ${done ? 'is-done' : ''}`}>{done && <Check size={13} />}{t.confirm}</span>
              <span className="pill">{t.cancel}</span>
            </div>
          </div>

          <div className={`msg msg-in msg-done ${done ? 'on' : ''}`}>
            <p><Check size={14} />{t.done}</p>
          </div>

        </div>
      </div>

      <div className={`flow-toast ${done ? 'on' : ''}`} aria-hidden="true">
        <span><Check size={14} /></span>{t.registered} · Bs 170
      </div>

      <div className="flow-side" aria-hidden="true">
        <div className={`flow-stock ${done ? 'is-updated' : ''}`} aria-hidden="true">
          <p className="stock-label">{t.inventory}</p>
          <p className="stock-item">{t.item}</p>
          <div className="stock-row">
            <span>{t.stock}</span>
            <b>{qty}</b>
            <em className={done ? 'on' : ''}>−2</em>
          </div>
          <div className="stock-bar"><i style={{ width: `${(qty / 60) * 100}%` }} /></div>
        </div>
  
        <div className={`flow-buyer ${step >= 4 ? 'on' : ''}`}>
          <small>{t.buyer}</small>
          <p className="b-q">{t.buyerQ}</p>
          <p className={`b-a ${step >= 5 ? 'on' : ''}`}>{t.buyerA}</p>
        </div>
      </div>

      <p className="flow-tag" aria-hidden="true">{t.illustrative}</p>
    </div>
  );
}
