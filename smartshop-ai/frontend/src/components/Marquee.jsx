/**
 * Marquee — banner orizzontale animato.
 */
export default function Marquee({ items = [] }) {
  const repeated = [...items, ...items];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {repeated.map((it, i) => <span key={i}>{it}</span>)}
      </div>
    </div>
  );
}
