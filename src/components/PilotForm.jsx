'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Send, Check } from 'lucide-react';
import { track } from '@/lib/analytics';
import { WHATSAPP_URL } from '@/lib/site';

// Valores canónicos en español: el correo llega al equipo, que lee en español.
const INDUSTRY_VALUES = ['Ferretería', 'Tienda / abarrotes', 'Distribuidor o mayorista', 'Farmacia', 'Otro'];

/** Formulario mínimo: nombre, WhatsApp y rubro (+ consentimiento). El resto se pide en el onboarding. */
export default function PilotForm({ t, locale }) {
  const f = t.form;
  const [status, setStatus] = useState('idle'); // idle | sending | success | error | rate
  const [started, setStarted] = useState(false);

  const onStart = () => {
    if (started) return;
    setStarted(true);
    track('form_start', { location: 'pilot', locale });
  };

  async function onSubmit(event) {
    event.preventDefault();
    if (status === 'sending') return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus('sending');
    try {
      const response = await fetch('/api/send-demo-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, consent: data.consent === 'on', locale }),
      });
      if (response.status === 429) { setStatus('rate'); return; }
      if (!response.ok) throw new Error('not sent');
      form.reset();
      setStarted(false);
      setStatus('success');
      track('form_submit', { location: 'pilot', locale });
    } catch {
      setStatus('error');
    }
  }

  const busy = status === 'sending';
  return (
    <form className="pilot-form" onSubmit={onSubmit} onFocus={onStart} aria-busy={busy}>
      <div className="hp" aria-hidden="true">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label>{f.fields.name}<input name="name" required maxLength={100} autoComplete="name" /></label>
      <label>
        {f.fields.whatsapp}
        <input name="whatsapp" type="tel" inputMode="tel" required maxLength={20} autoComplete="tel" pattern="[+0-9 ()\-]{7,20}" placeholder="+591 7XXXXXXX" aria-describedby="wa-hint" />
        <small id="wa-hint">{f.fields.whatsappHint}</small>
      </label>
      <label>
        {f.fields.industry}
        <select name="industry" required defaultValue="">
          <option value="" disabled>{f.fields.industryPlaceholder}</option>
          {INDUSTRY_VALUES.map((value, index) => <option key={value} value={value}>{f.industries[index]}</option>)}
        </select>
      </label>
      <label className="consent">
        <input type="checkbox" name="consent" required />
        <span>{f.consent} {f.privacyLead} <Link href={t.paths.privacy}>{f.privacy}</Link>.</span>
      </label>
      <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
        {busy ? f.sending : f.submit}<Send size={18} aria-hidden="true" />
      </button>
      <div className="form-status" aria-live="polite">
        {status === 'success' && <p className="ok" role="status"><Check size={18} aria-hidden="true" />{f.success}</p>}
        {status === 'error' && <p className="bad" role="alert">{f.error}</p>}
        {status === 'rate' && <p className="bad" role="alert">{f.rate}</p>}
      </div>
      <p className="form-free">{f.free}</p>
      {WHATSAPP_URL && (
        <a className="form-wa" href={WHATSAPP_URL} data-track="contact_click" data-location="form" data-target="whatsapp" rel="noopener">{f.whatsappAlt}</a>
      )}
    </form>
  );
}
