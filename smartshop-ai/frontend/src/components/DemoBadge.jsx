import { IconSparkle } from './Icons.jsx';

/**
 * DemoBadge
 * --------------------------------------------------------------------
 * Etichetta "DIMOSTRATIVO · VISIONE FUTURA" da apporre sulle pagine
 * dei moduli M5/M6/M7 (Trend, Pricing, Shop Intelligence) che secondo
 * il documento dei requisiti funzionali sono FUORI dal perimetro
 * dell'MVP — alimentate da dati statici, non operative.
 *
 * Coerente col vocabolario del documento: "vetrina della visione".
 */
export default function DemoBadge({ label = 'DIMOSTRATIVO', sub = 'Visione futura · fuori perimetro MVP', variant = 'inline' }) {
  if (variant === 'banner') {
    return (
      <div className="demo-banner" role="note">
        <span className="demo-banner-icon"><IconSparkle width={14} height={14} /></span>
        <div className="demo-banner-body">
          <strong>{label}</strong>
          <span>{sub}</span>
        </div>
      </div>
    );
  }
  return (
    <span className="demo-badge-inline" title={sub}>
      <span className="demo-badge-dot" />
      {label}
    </span>
  );
}

/* ─── Mini visualizzazioni in CSS puro ─────────────────────────────── */

/** Sparkline SVG da un array di numeri (0..N). */
export function Sparkline({ data = [], width = 120, height = 36, color = 'var(--accent-deep)' }) {
  if (data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const step = width / (data.length - 1);
  const points = data.map((v, i) => `${i * step},${height - ((v - min) / range) * (height - 6) - 3}`).join(' ');
  // Riempi un'area sotto la linea
  const areaPoints = `0,${height} ${points} ${width},${height}`;
  return (
    <svg className="sparkline" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <linearGradient id={`sp-grad-${data.join('-').slice(0, 20)}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#sp-grad-${data.join('-').slice(0, 20)})`} />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={(data.length - 1) * step} cy={height - ((data[data.length - 1] - min) / range) * (height - 6) - 3} r="2.5" fill={color} />
    </svg>
  );
}

/** Barra orizzontale percentuale per ranking di valori. */
export function BarRow({ label, value, max, suffix = '', color = 'var(--accent)' }) {
  const pct = Math.max(2, Math.round((value / max) * 100));
  return (
    <div className="bar-row">
      <div className="bar-row-head">
        <span className="bar-row-label">{label}</span>
        <span className="bar-row-value">{value}{suffix}</span>
      </div>
      <div className="bar-row-track">
        <span className="bar-row-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

/** Donut SVG per mix percentuale (es. canali, segmenti). */
export function Donut({ segments = [], size = 160, thickness = 22 }) {
  const cx = size / 2;
  const cy = size / 2;
  const r = (size - thickness) / 2;
  const C = 2 * Math.PI * r;
  let offset = 0;
  const total = segments.reduce((s, v) => s + v.value, 0) || 1;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut" aria-hidden="true">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--paper-warm)" strokeWidth={thickness} />
      {segments.map((s, i) => {
        const portion = (s.value / total);
        const dash = portion * C;
        const seg = (
          <circle
            key={i}
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke={s.color}
            strokeWidth={thickness}
            strokeDasharray={`${dash} ${C - dash}`}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{ transition: 'stroke-dasharray 0.8s ease' }}
          />
        );
        offset += dash;
        return seg;
      })}
    </svg>
  );
}
