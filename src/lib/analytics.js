// Medición respetuosa de la privacidad.
// - No instala servicios externos ni cookies.
// - Solo emite eventos agregados con propiedades de una lista cerrada.
// - Nunca incluye contenido de conversaciones, teléfonos, correos ni nombres.
// Para conectar una herramienta (con aprobación), escuchar el evento `yupi:analytics` en window
// o definir `window.__yupiAnalytics = (nombre, propiedades) => {...}`.
const EVENTS = new Set([
  'cta_click',
  'demo_select',
  'demo_play',
  'form_start',
  'form_submit',
  'contact_click',
]);
const PROPS = new Set(['location', 'target', 'case', 'locale', 'orientation']);

export function track(name, props = {}) {
  if (typeof window === 'undefined' || !EVENTS.has(name)) return;
  const safe = {};
  for (const [key, value] of Object.entries(props)) {
    if (PROPS.has(key) && typeof value === 'string' && value.length <= 40) safe[key] = value;
  }
  const detail = { name, props: safe };
  window.dispatchEvent(new CustomEvent('yupi:analytics', { detail }));
  try {
    window.__yupiAnalytics?.(name, safe);
  } catch {
    /* la medición nunca debe romper la página */
  }
}
