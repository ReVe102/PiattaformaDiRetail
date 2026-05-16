/**
 * Bottle.jsx — Illustrazione SVG fotorealistica di flacone profumo.
 * Vetro con riflessi, etichetta serif, ombre morbide. Generata da swatches.
 *
 * variants:
 *  - classic: rettangolare con cap squadrato (Eau de Parfum)
 *  - tall:    alto, slim (Extrait de Parfum)
 *  - round:   arrotondato pancia (Eau de Toilette / Cologne)
 *  - ornate:  sfera rilievo (Edizione Limitata, Oud)
 *
 * scenes:
 *  - solo:   flacone su sfondo neutro
 *  - vanity: flacone su superficie con ombra
 *  - duo:    due flaconi (per cross-sell)
 */

let _idCounter = 0;
const uniqueId = (prefix = 'g') => `${prefix}-${++_idCounter}-${Math.random().toString(36).slice(2, 7)}`;

function defineGradients(c1, c2, c3) {
  const liquidId = uniqueId('liquid');
  const glossId = uniqueId('gloss');
  const reflectId = uniqueId('reflect');
  const shadowId = uniqueId('shadow');
  const labelId = uniqueId('label');

  return {
    liquidId, glossId, reflectId, shadowId, labelId,
    defs: (
      <defs>
        <linearGradient id={liquidId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor={c2} stopOpacity="0.55" />
          <stop offset="35%" stopColor={c2} stopOpacity="0.85" />
          <stop offset="100%" stopColor={c1} stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id={glossId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="15%" stopColor="#ffffff" stopOpacity="0.18" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.02" />
          <stop offset="85%" stopColor="#000000" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id={reflectId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="40%" stopColor="#ffffff" stopOpacity="0.0" />
        </linearGradient>
        <linearGradient id={shadowId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={c1} stopOpacity="1" />
          <stop offset="50%" stopColor={c1} stopOpacity="0.9" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={labelId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fafaf6" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#ede8d6" stopOpacity="0.95" />
        </linearGradient>
      </defs>
    ),
  };
}

function FloorShadow({ cx = 100, cy = 250, rx = 75, ry = 8 }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="rgba(0,0,0,0.18)" filter="blur(4px)" />;
}

function Label({ x, y, w, h, name, subtext = 'EAU DE PARFUM', accentColor = '#0e0e0e', labelId }) {
  const initial = (name || 'parfum').split(' ')[0];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={`url(#${labelId})`} stroke="#cdc9bb" strokeWidth="0.4" />
      <text x={x + w / 2} y={y + h * 0.4} textAnchor="middle" fontFamily="'Cormorant Garamond', serif" fontSize={Math.min(13, w * 0.18)} fontStyle="italic" fill={accentColor} fontWeight="500">{initial}</text>
      <line x1={x + w * 0.2} y1={y + h * 0.55} x2={x + w * 0.8} y2={y + h * 0.55} stroke={accentColor} strokeWidth="0.3" />
      <text x={x + w / 2} y={y + h * 0.75} textAnchor="middle" fontFamily="'Inter', sans-serif" fontSize={Math.min(5, w * 0.07)} letterSpacing="2" fill="#6e6a62">{subtext}</text>
    </g>
  );
}

function ClassicBottle({ swatches, name, subtext }) {
  const [c1, c2, c3] = swatches;
  const { liquidId, glossId, reflectId, shadowId, labelId, defs } = defineGradients(c1, c2, c3);
  return (
    <g>
      {defs}
      <FloorShadow cx={100} cy={252} rx={68} ry={6} />
      <rect x="76" y="14" width="48" height="40" rx="2" fill={`url(#${shadowId})`} />
      <rect x="76" y="14" width="48" height="6" fill={c3} opacity="0.55" />
      <rect x="76" y="14" width="6" height="40" fill="#ffffff" opacity="0.18" />
      <rect x="86" y="54" width="28" height="12" fill={c1} opacity="0.85" />
      <rect x="86" y="54" width="28" height="3" fill="#000000" opacity="0.25" />
      <rect x="38" y="66" width="124" height="180" rx="3" fill={`url(#${liquidId})`} />
      <rect x="38" y="66" width="124" height="180" rx="3" fill={`url(#${glossId})`} />
      <rect x="46" y="74" width="14" height="160" fill={`url(#${reflectId})`} rx="2" />
      <rect x="156" y="70" width="3" height="170" fill="#000000" opacity="0.18" rx="1.5" />
      <Label x={56} y={130} w={88} h={68} name={name} subtext={subtext} labelId={labelId} />
    </g>
  );
}

function TallBottle({ swatches, name, subtext = 'EXTRAIT' }) {
  const [c1, c2, c3] = swatches;
  const { liquidId, glossId, reflectId, shadowId, labelId, defs } = defineGradients(c1, c2, c3);
  return (
    <g>
      {defs}
      <FloorShadow cx={100} cy={272} rx={56} ry={6} />
      <rect x="82" y="10" width="36" height="48" rx="2" fill={`url(#${shadowId})`} />
      <rect x="82" y="10" width="36" height="5" fill={c3} opacity="0.6" />
      <rect x="82" y="10" width="5" height="48" fill="#ffffff" opacity="0.18" />
      <rect x="91" y="58" width="18" height="10" fill={c1} opacity="0.85" />
      <path d="M 50 68 Q 50 72 54 76 L 54 252 Q 54 268 70 268 L 130 268 Q 146 268 146 252 L 146 76 Q 150 72 150 68 L 50 68 Z" fill={`url(#${liquidId})`} />
      <path d="M 50 68 Q 50 72 54 76 L 54 252 Q 54 268 70 268 L 130 268 Q 146 268 146 252 L 146 76 Q 150 72 150 68 L 50 68 Z" fill={`url(#${glossId})`} />
      <rect x="60" y="80" width="12" height="160" fill={`url(#${reflectId})`} rx="2" />
      <Label x={66} y={150} w={68} h={52} name={name} subtext={subtext} labelId={labelId} />
    </g>
  );
}

function RoundBottle({ swatches, name, subtext = 'EAU DE PARFUM' }) {
  const [c1, c2, c3] = swatches;
  const { liquidId, glossId, reflectId, shadowId, labelId, defs } = defineGradients(c1, c2, c3);
  return (
    <g>
      {defs}
      <FloorShadow cx={100} cy={258} rx={86} ry={7} />
      <rect x="86" y="10" width="36" height="32" rx="2" fill={`url(#${shadowId})`} />
      <rect x="86" y="10" width="36" height="5" fill={c3} opacity="0.55" />
      <rect x="93" y="42" width="22" height="14" fill={c1} opacity="0.85" />
      <ellipse cx="100" cy="160" rx="78" ry="100" fill={`url(#${liquidId})`} />
      <ellipse cx="100" cy="160" rx="78" ry="100" fill={`url(#${glossId})`} />
      <ellipse cx="78" cy="100" rx="20" ry="40" fill="#ffffff" opacity="0.25" />
      <ellipse cx="76" cy="90" rx="10" ry="18" fill="#ffffff" opacity="0.45" />
      <Label x={62} y={140} w={76} h={50} name={name} subtext={subtext} labelId={labelId} />
    </g>
  );
}

function OrnateBottle({ swatches, name, subtext = 'PARFUM RARE' }) {
  const [c1, c2, c3] = swatches;
  const { liquidId, glossId, reflectId, shadowId, labelId, defs } = defineGradients(c1, c2, c3);
  return (
    <g>
      {defs}
      <FloorShadow cx={100} cy={262} rx={78} ry={7} />
      <circle cx="100" cy="22" r="14" fill={`url(#${shadowId})`} />
      <circle cx="96" cy="18" r="4" fill="#ffffff" opacity="0.4" />
      <rect x="84" y="32" width="32" height="24" rx="1" fill={c1} opacity="0.92" />
      <rect x="84" y="32" width="32" height="3" fill={c3} opacity="0.5" />
      <rect x="92" y="56" width="16" height="10" fill={c1} opacity="0.85" />
      <path d="M 50 76 L 60 68 L 140 68 L 150 76 L 162 86 L 162 240 L 150 254 L 140 262 L 60 262 L 50 254 L 38 240 L 38 86 Z" fill={`url(#${liquidId})`} />
      <path d="M 50 76 L 60 68 L 140 68 L 150 76 L 162 86 L 162 240 L 150 254 L 140 262 L 60 262 L 50 254 L 38 240 L 38 86 Z" fill={`url(#${glossId})`} />
      <rect x="46" y="84" width="10" height="160" fill={`url(#${reflectId})`} rx="2" />
      <ellipse cx="100" cy="160" rx="48" ry="32" fill="#ffffff" opacity="0.12" />
      <Label x={64} y={140} w={72} h={48} name={name} subtext={subtext} labelId={labelId} accentColor="#1a1a1a" />
      <rect x="38" y="218" width="124" height="6" fill={c3} opacity="0.4" />
    </g>
  );
}

const VARIANTS = { classic: ClassicBottle, tall: TallBottle, round: RoundBottle, ornate: OrnateBottle };

export default function Bottle({ swatches = ['#1a1a1a','#8b6f47','#d4a574'], variant = 'classic', name = '', subtext, scene = 'solo' }) {
  const Variant = VARIANTS[variant] || VARIANTS.classic;
  const subLabel = subtext || (variant === 'tall' ? 'EXTRAIT' : variant === 'round' ? 'EAU DE TOILETTE' : 'EAU DE PARFUM');

  if (scene === 'vanity') {
    return (
      <svg viewBox="0 0 220 280" xmlns="http://www.w3.org/2000/svg" className="bottle-svg">
        <rect x="0" y="220" width="220" height="60" fill="#ede5d3" />
        <line x1="0" y1="222" x2="220" y2="222" stroke="#c8c0a8" strokeWidth="0.5" />
        <path d="M 30 250 Q 60 240 90 250 T 160 248 T 220 252" stroke="#c8c0a8" strokeWidth="0.4" fill="none" opacity="0.5" />
        <g transform="translate(10, 0)">
          <Variant swatches={swatches} name={name} subtext={subLabel} />
        </g>
      </svg>
    );
  }

  if (scene === 'duo') {
    return (
      <svg viewBox="0 0 320 280" xmlns="http://www.w3.org/2000/svg" className="bottle-svg">
        <g transform="translate(0, 25) scale(0.8)">
          <Variant swatches={swatches} name={name} subtext={subLabel} />
        </g>
        <g transform="translate(135, 0) scale(0.95)">
          <Variant swatches={[swatches[1], swatches[0], swatches[2]]} name={name} subtext={subLabel} />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg" className="bottle-svg" preserveAspectRatio="xMidYMid meet">
      <Variant swatches={swatches} name={name} subtext={subLabel} />
    </svg>
  );
}

export function pickVariant(category, subcategory, badge) {
  if (badge && (badge.includes('LIMIT') || badge.includes('RAR'))) return 'ornate';
  if (subcategory === 'extrait de parfum') return 'tall';
  if (category === 'orientale' || category === 'gourmand') return 'round';
  if (subcategory === 'cologne') return 'tall';
  return 'classic';
}
