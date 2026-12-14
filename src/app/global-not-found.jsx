import './globals.css';
import { sans, serif } from '@/lib/fonts';
import Link from 'next/link';
import Logo from '@/components/Logo';

export const metadata = { title: 'Página no encontrada — YUPPI', robots: { index: false } };

export default function GlobalNotFound() {
  return (
    <html lang="es" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <main className="notfound dark">
          <Logo />
          <h1 className="display">Página no encontrada</h1>
          <p className="lede">Esta página no existe o cambió de lugar.</p>
          <Link className="btn btn-primary btn-lg" href="/">Volver al inicio</Link>
        </main>
      </body>
    </html>
  );
}
