/** Título en dos líneas. variant: 'serif' (editorial) | 'sans' (funcional). La segunda línea toma el acento de marca. */
export default function Title({ lines, as: Tag = 'h2', id, className = '', variant = 'serif' }) {
  return (
    <Tag id={id} className={`display ${variant === 'sans' ? 'display-sans' : ''} ${className}`}>
      {lines[0]}
      <br />
      <em>{lines[1]}</em>
    </Tag>
  );
}
