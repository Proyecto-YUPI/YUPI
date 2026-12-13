/** @type {import('next').NextConfig} */
// Dominio público por defecto del build (se puede sobrescribir con NEXT_PUBLIC_SITE_URL).
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.yuppi.tecnologia.bo').trim();

const nextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: SITE_URL },
  // ExportaciÃ³n estÃ¡tica: el servidor Node existente sirve ./out y gestiona /api/send-demo-request.
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: false,
  reactStrictMode: true,
  experimental: { globalNotFound: true },
};

export default nextConfig;
