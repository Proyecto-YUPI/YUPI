/** Título editorial en dos líneas: la segunda en cursiva con el acento de marca. */
export default function Title({ lines, as: Tag = 'h2', id, className = '' }) {
  return (
    <Tag id={id} className={`display ${className}`}>
      {lines[0]}
      <br />
      <em>{lines[1]}</em>
    </Tag>
  );
}
