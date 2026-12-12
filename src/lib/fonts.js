import localFont from 'next/font/local';

export const sans = localFont({
  src: '../app/fonts/manrope-latin-wght-normal.woff2',
  weight: '200 800',
  variable: '--f-sans',
  display: 'swap',
});

export const serif = localFont({
  src: [
    { path: '../app/fonts/fraunces-latin-wght-normal.woff2', style: 'normal' },
    { path: '../app/fonts/fraunces-latin-wght-italic.woff2', style: 'italic' },
  ],
  weight: '100 900',
  variable: '--f-serif',
  display: 'swap',
});
