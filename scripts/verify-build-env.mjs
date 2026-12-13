// Falla si la configuración pública de compilación no es válida. En Docker se ejecuta antes de `next build`
// (REQUIRE_PUBLIC_CONFIG=1) para que una imagen nunca se compile sin el dominio definitivo.
const site = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.yuppi.tecnologia.bo').trim(); // mismo valor por defecto que next.config.mjs
const wa = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').trim();
const strict = process.env.REQUIRE_PUBLIC_CONFIG === '1';
const errors = [];
if (strict && !site) errors.push('NEXT_PUBLIC_SITE_URL es obligatorio en compilaciones de producción.');
if (site && !/^https:\/\/[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d+)?$/i.test(site)) errors.push('NEXT_PUBLIC_SITE_URL debe ser https://dominio, sin barra final ni ruta.');
if (wa && !/^\d{8,15}$/.test(wa)) errors.push('NEXT_PUBLIC_WHATSAPP_NUMBER debe contener solo dígitos con código de país (8 a 15).');
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Configuración pública OK: sitio=${site || '(sin definir)'} whatsapp=${wa ? 'configurado' : 'sin configurar'}`);
