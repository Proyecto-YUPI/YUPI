/** Marco de teléfono con una captura real de la grabación (recorte de la interfaz). */
export default function Phone({ name, alt, className = '', priority = false, width = 586, height = 988 }) {
  return (
    <figure className={`phone ${className}`}>
      <img
        src={`/media/ui/${name}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    </figure>
  );
}

export function Window({ name, alt, title, className = '', priority = false }) {
  return (
    <figure className={`win ${className}`}>
      <figcaption className="win-bar">
        <i /><i /><i />
        <span>{title}</span>
      </figcaption>
      <img
        src={`/media/ui/${name}.webp`}
        alt={alt}
        width="1164"
        height="986"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    </figure>
  );
}
