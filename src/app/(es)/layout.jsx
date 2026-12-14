import '../globals.css';
import { sans, serif } from '@/lib/fonts';

export const viewport = { themeColor: '#101827', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`${sans.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
