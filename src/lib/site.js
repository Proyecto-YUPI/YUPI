// Configuración pública de la landing (valores de compilación, no secretos).
const rawUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');

/** Dominio público definitivo. Vacío hasta que se defina: sin él no se emiten URLs absolutas. */
export const SITE_URL = /^https?:\/\/[^\s/]+/i.test(rawUrl) ? rawUrl : '';

export const absoluteUrl = (path = '/') => (SITE_URL ? `${SITE_URL}${path === '/' ? '' : path}` : '');

const digits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(/\D/g, '');

/** Solo existe cuando hay un número comercial autorizado y verificado. */
export const WHATSAPP_URL = digits.length >= 8 ? `https://wa.me/${digits}` : '';

export const BRAND = 'YUPPI';

export const PATHS = {
  es: { home: '/', privacy: '/privacidad' },
  en: { home: '/en', privacy: '/en/privacy' },
};
