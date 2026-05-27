import { useEffect, useState } from 'react';
import {
  IconTag, IconSparkle, IconTrend, IconChart, IconArrowRight,
} from '../components/Icons.jsx';
import DemoBadge, { Sparkline } from '../components/DemoBadge.jsx';

/**
 * M6 · Dynamic Pricing — VETRINA DIMOSTRATIVA
 * --------------------------------------------------------------------
 * Visione: l'AI ottimizza il prezzo di ogni profumo in base a domanda
 * elastica, scorte, competitor e segmento utente. Qui mostriamo un
 * esempio su un prodotto di riferimento con tutti i grafici.
 *
 * Dati statici. Conforme al documento dei requisiti funzionali:
 * fuori perimetro MVP, etichetta DIMOSTRATIVO.
 */

const HERO_PRODUCT = {
  id: 'p001',
  name: 'Chanel N°5',
  brand: 'Chanel',
  family: 'Floreale Aldeidico',
  current: 145.00,
  cost: 45.00,
  suggested: 152.50,
  range: { min: 138.00, max: 168.00 },
  margin: 0.69,
  elasticity: -1.4,
  scoreUplift: '+ 8.2% revenue stimato',
};

const ELASTICITY_CURVE = [
  { price: 125, units: 248 },
  { price: 135, units: 220 },
  { price: 145, units: 195 },
  { price: 150, units: 184 },
  { price: 152, units: 178 },
  { price: 160, units: 152 },
  { price: 170, units: 118 },
  { price: 180, units: 84 },
];

const COMPETITORS = [
  { name: 'Sephora.it',           price: 142.00, stock: 'in stock', delta: -3.00 },
  { name: 'Notino.it',            price: 149.50, stock: 'in stock', delta: +4.50 },
  { name: 'Marionnaud.it',        price: 145.00, stock: 'low',      delta: 0.00 },
  { name: 'Douglas.it',           price: 148.00, stock: 'in stock', delta: +3.00 },
  { name: 'Profumeria Mazzolari', price: 155.00, stock: 'in stock', delta: +10.00 },
];

const SCENARIOS = [
  { title: 'Conservativa', price: 142.00, deltaRevenue: '+2.1%', deltaMargin: '−1.4%', deltaShare: '+3.8%', tone: 'safe',
    note: 'Allinea al miglior prezzo competitor. Massimizza quota di mercato.' },
  { title: 'Ottimale AI',  price: 152.50, deltaRevenue: '+8.2%', deltaMargin: '+5.1%', deltaShare: '−1.2%', tone: 'best',
    note: 'Sfrutta inelasticita\' del segmento "regalo importante". Saldo win-win.' },
  { title: 'Premium',      price: 165.00, deltaRevenue: '+5.4%', deltaMargin: '+12.3%', deltaShare: '−6.8%', tone: 'risk',
    note: 'Riposiziona verso il segmento luxury. Rischio sui clienti price-sensitive.' },
];

const TOP_10 = [
  { name: 'Black Orchid',       family: 'Orientale', current: 160, suggested: 168, delta: '+5.0%',  reason: 'Trend gourmand boozy in salita' },
  { name: 'Baccarat Rouge 540', family: 'Orientale', current: 245, suggested: 245, delta: 'stabile', reason: 'Domanda anelastica · prezzo ottimale' },
  { name: 'Sauvage',            family: 'Fresco',    current: 115, suggested: 109, delta: '−5.2%',  reason: 'Pressione competitor + stock alto' },
  { name: 'Tobacco Vanille',    family: 'Orientale', current: 220, suggested: 232, delta: '+5.5%',  reason: 'Stagionalita\' inverno + scorta limitata' },
  { name: 'Chanel N°5',         family: 'Floreale',  current: 145, suggested: 152, delta: '+4.8%',  reason: 'Festivita\' + segmento regalo' },
  { name: 'Aventus',            family: 'Fresco',    current: 295, suggested: 305, delta: '+3.4%',  reason: 'Esclusivita\' + sold-out brevi' },
  { name: 'Light Blue',         family: 'Fresco',    current: 89,  suggested: 84,  delta: '−5.6%',  reason: 'Off-season + ridotta domanda' },
  { name: 'Oud Wood',           family: 'Orientale', current: 235, suggested: 242, delta: '+3.0%',  reason: 'Trend oud cambogiano TikTok' },
  { name: 'La Vie Est Belle',   family: 'Gourmand',  current: 110, suggested: 115, delta: '+4.5%',  reason: 'Pic vendita festivita\'' },
  { name: 'Acqua di Gio',      family: 'Fresco',    current: 95,  suggested: 92,  delta: '−3.2%',  reason: 'Margine ok ma quota da difendere' },
];

export default function Pricing() {
  const [reveal, setReveal] = useState(false);
  useEffect(() => { requestAnimationFrame(() => setReveal(true)); }, []);

  const p = HERO_PRODUCT;

  return (
    <div className="container demo-page">

      {/* ─── HERO ──────────────────────────────────────────────── */}
      <section className="demo-hero">
        <div className="demo-hero-text">
          <DemoBadge label="MODULO 6 · DIMOSTRATIVO" sub="Vetrina di visione · fuori perimetro MVP" />
          <h1 className="italic demo-h1">
            <span className="demo-h1-word">Il</span>{' '}
            <span className="demo-h1-word">prezzo</span>{' '}
            <span className="demo-h1-word demo-h1-accent">giusto.</span>
          </h1>
          <p className="demo-hero-lead">
            Ogni profumo ha un prezzo ottimale che cambia ogni giorno: stagionalita\',
            scorte, competitor, segmento utente. L'AI lo calcola di continuo e ti
            suggerisce <strong>quando alzare</strong>, quando abbassare e
            <strong> quando lasciar stare</strong>. Qui un esempio applicato a un prodotto reale.
          </p>
        </div>
        <div className="demo-hero-stats">
          <BigKpi value="+8.2%" label="Revenue stimato" reveal={reveal} delay={0} highlight />
          <BigKpi value="+5.1%" label="Margine" reveal={reveal} delay={120} />
          <BigKpi value="10/20" label="SKU da ricalibrare" reveal={reveal} delay={240} />
        </div>
      </section>

      <DemoBadge variant="banner" sub="Il modulo Dynamic Pricing e' fuori dal perimetro MVP. I dati mostrati sono di esempio: nessun prezzo del catalogo viene effettivamente modificato dall'AI." />

      {/* ─── PRICING OPTIMIZER ──────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow"><IconTag width={12} height={12} /> Pricing optimizer</span>
          <h2 className="italic">Caso studio: {p.brand} {p.name}</h2>
          <p className="text-muted">{p.family} · Costo € {p.cost.toFixed(2)} · Elasticita\' {p.elasticity}</p>
        </div>

        <div className="optimizer-grid">
          <div className="optimizer-panel">
            <span className="eyebrow">Diagnosi prezzo</span>
            <div className="optimizer-prices">
              <div className="opt-price-block opt-current">
                <span className="opt-price-label">Prezzo attuale</span>
                <strong className="opt-price-value italic">€ {p.current.toFixed(2)}</strong>
                <em>impostato 3 settimane fa</em>
              </div>
              <span className="opt-arrow">→</span>
              <div className="opt-price-block opt-suggested">
                <span className="opt-price-label">Prezzo suggerito</span>
                <strong className="opt-price-value italic">€ {p.suggested.toFixed(2)}</strong>
                <em>{p.scoreUplift}</em>
              </div>
            </div>

            <div className="opt-range">
              <span className="opt-range-label">Range AI consigliato</span>
              <div className="opt-range-track">
                <span className="opt-range-min">€ {p.range.min.toFixed(0)}</span>
                <span className="opt-range-fill" />
                <span className="opt-range-marker" style={{ left: `${((p.current - p.range.min) / (p.range.max - p.range.min)) * 100}%` }} title="Prezzo attuale" />
                <span className="opt-range-marker opt-range-suggested" style={{ left: `${((p.suggested - p.range.min) / (p.range.max - p.range.min)) * 100}%` }} title="Prezzo suggerito" />
                <span className="opt-range-max">€ {p.range.max.toFixed(0)}</span>
              </div>
              <div className="opt-range-legend">
                <span><span className="dot dot-ink" /> attuale</span>
                <span><span className="dot dot-accent" /> suggerito</span>
              </div>
            </div>

            <div className="opt-margin">
              <span className="eyebrow">Margine attuale</span>
              <div className="opt-margin-ring">
                <svg viewBox="0 0 100 100" width="80" height="80">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="var(--line)" strokeWidth="8" />
                  <circle cx="50" cy="50" r="42" fill="none"
                    stroke="var(--accent)" strokeWidth="8" strokeLinecap="round"
                    strokeDasharray={`${p.margin * 264} 264`}
                    transform="rotate(-90 50 50)" />
                  <text x="50" y="55" textAnchor="middle" fontFamily="Cormorant Garamond" fontStyle="italic" fontSize="22" fill="var(--ink)">
                    {Math.round(p.margin * 100)}%
                  </text>
                </svg>
              </div>
            </div>
          </div>

          <div className="optimizer-panel">
            <span className="eyebrow">Curva domanda × prezzo</span>
            <h3 className="italic mt-1">Quante unita\' vendi a quale prezzo</h3>
            <ElasticityChart data={ELASTICITY_CURVE} current={p.current} suggested={p.suggested} />
            <p className="text-muted opt-curve-note">
              Punto ottimale calcolato: prezzo € {p.suggested.toFixed(2)} → ~178 unita\'/mese,
              revenue ≈ € {Math.round(p.suggested * 178).toLocaleString('it-IT')}.
            </p>
          </div>
        </div>
      </section>

      {/* ─── COMPETITOR BENCHMARK ────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow">Competitor benchmark</span>
          <h2 className="italic">Dove sta il mercato</h2>
          <p className="text-muted">Prezzi rilevati nelle ultime 24h sui principali rivenditori italiani.</p>
        </div>
        <div className="competitor-table-wrap">
          <table className="competitor-table">
            <thead>
              <tr>
                <th>Rivenditore</th><th>Prezzo</th><th>Stock</th><th>Δ vs te</th><th>Posizione</th>
              </tr>
            </thead>
            <tbody>
              {COMPETITORS.map(c => (
                <tr key={c.name}>
                  <td className="comp-name">{c.name}</td>
                  <td className="comp-price italic">€ {c.price.toFixed(2)}</td>
                  <td><span className={`stock-pill stock-${c.stock.replace(' ', '-')}`}>{c.stock}</span></td>
                  <td className={`comp-delta ${c.delta > 0 ? 'pos' : c.delta < 0 ? 'neg' : 'zero'}`}>
                    {c.delta > 0 ? '+' : ''}{c.delta.toFixed(2)} €
                  </td>
                  <td>
                    {c.price < p.current && <em className="comp-pos comp-pos-cheaper">piu\' economico</em>}
                    {c.price === p.current && <em className="comp-pos comp-pos-equal">allineato</em>}
                    {c.price > p.current && <em className="comp-pos comp-pos-pricier">piu\' caro</em>}
                  </td>
                </tr>
              ))}
              <tr className="comp-row-you">
                <td className="comp-name"><strong>Tu (Essential AI)</strong></td>
                <td className="comp-price italic">€ {p.current.toFixed(2)}</td>
                <td><span className="stock-pill stock-in-stock">in stock</span></td>
                <td className="comp-delta zero">—</td>
                <td><em>Posizione attuale</em></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ─── SCENARI ─────────────────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow">Strategia</span>
          <h2 className="italic">Tre scenari, una decisione</h2>
          <p className="text-muted">Lo stesso prodotto in tre strategie. Il sistema raccomanda l'ottimale.</p>
        </div>
        <div className="scenarios-grid">
          {SCENARIOS.map((s, i) => (
            <div key={i} className={`scenario-card scenario-${s.tone} ${s.tone === 'best' ? 'recommended' : ''}`}>
              {s.tone === 'best' && <span className="scenario-pin">consigliato</span>}
              <span className="eyebrow">{s.title}</span>
              <div className="scenario-price italic">€ {s.price.toFixed(2)}</div>
              <div className="scenario-metrics">
                <div><strong className={String(s.deltaRevenue).startsWith('+') ? 'pos' : 'neg'}>{s.deltaRevenue}</strong><em>revenue</em></div>
                <div><strong className={String(s.deltaMargin).startsWith('+') ? 'pos' : 'neg'}>{s.deltaMargin}</strong><em>margine</em></div>
                <div><strong className={String(s.deltaShare).startsWith('+') ? 'pos' : 'neg'}>{s.deltaShare}</strong><em>quota</em></div>
              </div>
              <p className="scenario-note">{s.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── BULK ───────────────────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow"><IconTrend width={12} height={12} /> Bulk recommendations</span>
          <h2 className="italic">Top 10 profumi del catalogo</h2>
          <p className="text-muted">Suggerimenti AI per la prossima revisione listino.</p>
        </div>
        <div className="bulk-table-wrap">
          <table className="bulk-table">
            <thead>
              <tr>
                <th>#</th><th>Prodotto</th><th>Famiglia</th><th>Attuale</th><th>Suggerito</th><th>Δ</th><th>Motivo</th>
              </tr>
            </thead>
            <tbody>
              {TOP_10.map((row, i) => {
                const cls = row.delta.startsWith('+') ? 'up' : row.delta.startsWith('−') ? 'down' : 'flat';
                return (
                  <tr key={i}>
                    <td><span className="bulk-rank">{i + 1}</span></td>
                    <td className="bulk-name italic">{row.name}</td>
                    <td className="bulk-family">{row.family}</td>
                    <td>€ {row.current}</td>
                    <td className="bulk-suggested italic">€ {row.suggested}</td>
                    <td className={`bulk-delta bulk-delta-${cls}`}>{row.delta}</td>
                    <td className="bulk-reason">{row.reason}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

    </div>
  );
}

/* ─── grafico elasticita\' SVG ───────────────────────────────────────── */
function ElasticityChart({ data, current, suggested }) {
  const w = 460, h = 200, padL = 36, padB = 28, padR = 12, padT = 18;
  const minP = Math.min(...data.map(d => d.price));
  const maxP = Math.max(...data.map(d => d.price));
  const maxU = Math.max(...data.map(d => d.units));
  const xScale = p => padL + ((p - minP) / (maxP - minP)) * (w - padL - padR);
  const yScale = u => h - padB - (u / maxU) * (h - padT - padB);

  const linePoints = data.map(d => `${xScale(d.price)},${yScale(d.units)}`).join(' ');
  const areaPoints = `${xScale(data[0].price)},${h - padB} ${linePoints} ${xScale(data[data.length - 1].price)},${h - padB}`;

  const currentPoint = data.reduce((best, d) => Math.abs(d.price - current) < Math.abs(best.price - current) ? d : best, data[0]);
  const suggestedPoint = data.reduce((best, d) => Math.abs(d.price - suggested) < Math.abs(best.price - suggested) ? d : best, data[0]);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="elasticity-chart" aria-hidden="true">
      <defs>
        <linearGradient id="el-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--line)" />
      <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--line)" />
      {[0, 0.5, 1].map((t, i) => {
        const y = padT + (1 - t) * (h - padT - padB);
        const v = Math.round(t * maxU);
        return (
          <g key={i}>
            <line x1={padL - 4} y1={y} x2={padL} y2={y} stroke="var(--line)" />
            <text x={padL - 8} y={y + 3} textAnchor="end" fontSize="9" fill="var(--muted)">{v}</text>
          </g>
        );
      })}
      {data.map((d, i) => i % 2 === 0 && (
        <text key={i} x={xScale(d.price)} y={h - padB + 14} textAnchor="middle" fontSize="9" fill="var(--muted)">€{d.price}</text>
      ))}
      <polygon points={areaPoints} fill="url(#el-grad)" />
      <polyline points={linePoints} fill="none" stroke="var(--accent-deep)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <g>
        <line x1={xScale(currentPoint.price)} y1={padT} x2={xScale(currentPoint.price)} y2={h - padB} stroke="var(--ink)" strokeDasharray="3 3" opacity="0.4" />
        <circle cx={xScale(currentPoint.price)} cy={yScale(currentPoint.units)} r="4" fill="var(--ink)" />
        <text x={xScale(currentPoint.price)} y={yScale(currentPoint.units) - 10} textAnchor="middle" fontSize="10" fontFamily="Cormorant Garamond" fontStyle="italic" fill="var(--ink)">attuale</text>
      </g>
      <g>
        <circle cx={xScale(suggestedPoint.price)} cy={yScale(suggestedPoint.units)} r="6" fill="var(--accent)" stroke="var(--paper)" strokeWidth="2" />
        <text x={xScale(suggestedPoint.price)} y={yScale(suggestedPoint.units) + 20} textAnchor="middle" fontSize="10" fontFamily="Cormorant Garamond" fontStyle="italic" fill="var(--accent-deep)" fontWeight="600">ottimo</text>
      </g>
    </svg>
  );
}

function BigKpi({ value, label, reveal, delay = 0, highlight }) {
  return (
    <div className={`big-kpi ${reveal ? 'reveal' : ''} ${highlight ? 'highlight' : ''}`} style={{ transitionDelay: `${delay}ms` }}>
      <div className="big-kpi-num italic">{value}</div>
      <div className="big-kpi-label">{label}</div>
    </div>
  );
}
