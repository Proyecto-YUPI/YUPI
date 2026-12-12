/** @type {import('next').NextConfig} */
const nextConfig = {
  // ExportaciÃ³n estÃ¡tica: el servidor Node existente sirve ./out y gestiona /api/send-demo-request.
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: false,
  reactStrictMode: true,
  experimental: { globalNotFound: true },
};

export default nextConfig;
