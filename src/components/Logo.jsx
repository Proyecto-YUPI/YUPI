import Link from 'next/link';

/** Búho oficial (SVG existente) + nombre público «yuppi» con los colores de la marca («pp» en teal). */
export default function Logo({ href = '/', className = '' }) {
  return (
    <Link href={href} className={`logo ${className}`}>
      <img src="/yuppi-symbol.svg" alt="" width="40" height="36" />
      <span className="logo-word">
        yu<b>pp</b>i
      </span>
    </Link>
  );
}
