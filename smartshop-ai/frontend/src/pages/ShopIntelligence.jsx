import { useEffect, useState } from 'react';
import { IconStore, IconChart, IconCart, IconTrend, IconSparkle, IconUser, IconArrowRight } from '../components/Icons.jsx';
import DemoBadge, { Sparkline, Donut } from '../components/DemoBadge.jsx';

/**
 * M7 · Shop Intelligence — VETRINA DIMOSTRATIVA
 * --------------------------------------------------------------------
 * Dashboard executive per il personale della boutique: KPI di fatturato,
 * mix canali, performance per famiglia, insight azionabili.
 *
 * Dati STATICI. Fuori perimetro MVP, etichetta DIMOSTRATIVO.
 */

// Fatturato per mese (ultimi 12)
const REVENUE_TREND = [42, 38, 51, 58, 62, 71, 68, 75, 82, 91, 96, 108];
const ORDERS_TREND  = [310, 285, 380, 422, 460, 530, 508, 565, 612, 680, 720, 805];
const AOV_TREND     = [135, 133, 134, 137, 135, 134, 134, 132, 134, 134, 133, 134];
const CONV_TREND    = [2.1, 2.0, 2.3, 2.5, 2.6, 2.8, 2.7, 2.9, 3.1, 3.3, 3.5, 3.8];

const KPI = [
  { value: '€ 108k', label: 'Fatturato Nov',  delta: '+ 12.5%', trend: REVENUE_TREND, color: 'var(--accent-deep)' },
  { value: '805',    label: 'Ordini Nov',     delta: '+ 11.8%', trend: ORDERS_TREND,  color: '#3C3489' },
  { value: '€ 134',  label: 'AOV',            delta: '+ 0.7%',  trend: AOV_TREND,     color: '#0F6E56' },
  { value: '3.8%',   label: 'Conversion rate',delta: '+ 0.3 pp',trend: CONV_TREND,    color: '#993556' },
];

const CHANNELS = [
  { name: 'E-commerce',  value: 58, color: '#0e0e0e' },
  { name: 'Negozio fisico', value: 22, color: '#c8a96a' },
  { name: 'App mobile',  value: 14, color: '#3C3489' },
  { name: 'Marketplace', value: 6,  color: '#993556' },
];

const FAMILY_PERFORMANCE = [
  { family: 'Floreale',  revenue: 42500, orders: 312, growth: +18 },
  { family: 'Orientale', revenue: 38200, orders: 278, growth: +24 },
  { family: 'Fresco',    revenue: 24600, orders: 198, growth: +6  },
  { family: 'Gourmand',  revenue: 18900, orders: 152, growth: +32 },
  { family: 'Legnoso',   revenue: 14800, orders: 110, growth: -4  },
];

const TOP_PRODUCTS = [
  { name: 'Chanel N°5',         revenue: 18650, orders: 128, family: 'Floreale',  trend: [8,10,9,12,14,15,18,22] },
  { name: 'Baccarat Rouge 540', revenue: 14945, orders: 61,  family: 'Orientale', trend: [5,6,6,8,10,9,11,12] },
  { name: 'Sauvage',            revenue: 11270, orders: 98,  family: 'Fresco',    trend: [9,10,11,10,12,11,12,13] },
  { name: 'Black Orchid',       revenue: 9920,  orders: 62,  family: 'Orientale', trend: [3,4,5,6,7,8,9,11] },
  { name: 'La Vie Est Belle',   revenue: 7370,  orders: 67,  family: 'Gourmand',  trend: [4,5,6,7,8,9,10,11] },
];

const INSIGHTS = [
  {
    severity: 'opportunity',
    icon: IconTrend,
    title: 'I Gourmand stanno esplodendo (+32% vs. 8 settimane fa)',
    detail: 'La famiglia Gourmand cresce molto piu\' veloce del resto del catalogo. Considera l\'aggiunta di 2-3 referenze niche e una vetrina dedicata in homepage.',
    action: 'Crea collezione "Inverno Gourmand"',
  },
  {
    severity: 'attention',
    icon: IconUser,
    title: '38% dei clienti registrati non ha mai completato l\'onboarding',
    detail: 'Profili incompleti = raccomandazioni meno precise = conversion piu\' bassa (oggi 2.1% vs. 4.6% degli onboardati). Una campagna email "Completa il tuo profilo" potrebbe recuperare ~120 clienti.',
    action: 'Lancia campagna onboarding',
  },
  {
    severity: 'risk',
    icon: IconChart,
    title: 'I Legnosi calano (−4% vs. mese scorso)',
    detail: 'La famiglia Legnoso e\' l\'unica in negativo. Pricing competitor su Terre d\'Hermes piu\' aggressivo del 6%. Valuta promo mirata o repositioning premium.',
    action: 'Apri Pricing optimizer su Legnosi',
  },
  {
    severity: 'opportunity',
    icon: IconStore,
    title: 'La fascia oraria 19-22 genera il 41% del fatturato',
    detail: 'Solo il 18% delle email marketing parte in quella finestra. Spostare l\'invio in evening time potrebbe alzare l\'open rate del 12-15%.',
    action: 'Riprogramma cron campagne',
  },
];

const ACTIVITY_FEED = [
  { ts: '09:42', who: 'Marco',  what: 'ha aggiornato il prezzo di Aventus a € 305' },
  { ts: '09:15', who: 'Sistema', what: 'ha generato 47 nuove raccomandazioni "Per Te"' },
  { ts: '08:50', who: 'Aria',   what: '12 conversazioni nuove · 4 portate ad acquisto' },
  { ts: '08:30', who: 'Sara',   what: 'ha pubblicato una nuova recensione (Chanel N°5)' },
  { ts: '07:55', who: 'Sistema', what: 'ha rilevato un picco di ricerche "skin scent" (+340%)' },
];

export default function ShopIntelligence() {
  const [reveal, setReveal] = useState(false);
  useEffect(() => { requestAnimationFrame(() => setReveal(true)); }, []);

  const maxRev = Math.max(...FAMILY_PERFORMANCE.map(f => f.revenue));

  return (
    <div className="container demo-page">

      {/* ─── HERO ──────────────────────────────────────────────── */}
      <section className="demo-hero">
        <div className="demo-hero-text">
          <DemoBadge label="MODULO 7 · DIMOSTRATIVO" sub="Vetrina di visione · fuori perimetro MVP" />
          <h1 className="italic demo-h1">
            <span className="demo-h1-word">Il</span>{' '}
            <span className="demo-h1-word">tuo</span>{' '}
            <span className="demo-h1-word demo-h1-accent">negozio,</span>{' '}
            <span className="demo-h1-word">letto</span>{' '}
            <span className="demo-h1-word demo-h1-accent">dall'AI.</span>
          </h1>
          <p className="demo-hero-lead">
            Un cockpit pensato per chi gestisce la boutique. KPI in tempo reale,
            mix dei canali di vendita, performance per famiglia olfattiva e
            <strong> insight azionabili</strong>: non solo cosa e\' successo, ma
            <strong> cosa fare di conseguenza</strong>.
          </p>
        </div>
      </section>

      <DemoBadge variant="banner" sub="Il modulo Shop Intelligence e' fuori dal perimetro MVP. I dati mostrati sono di esempio e non riflettono attivita\' reale del negozio." />

      {/* ─── KPI GRID ──────────────────────────────────────────── */}
      <section className="demo-section">
        <div className="kpi-cockpit-grid">
          {KPI.map((k, i) => (
            <div
              key={i}
              className={`kpi-cockpit ${reveal ? 'reveal' : ''}`}
              style={{ transitionDelay: `${i * 100}ms`, borderTopColor: k.color }}
            >
              <span className="kpi-cockpit-label">{k.label}</span>
              <div className="kpi-cockpit-row">
                <strong className="kpi-cockpit-value italic">{k.value}</strong>
                <span className={`kpi-cockpit-delta ${k.delta.startsWith('+') ? 'pos' : 'neg'}`}>{k.delta}</span>
              </div>
              <Sparkline data={k.trend} width={180} height={40} color={k.color} />
              <em className="kpi-cockpit-period">ultimi 12 mesi</em>
            </div>
          ))}
        </div>
      </section>

      {/* ─── MIX CANALI ─────────────────────────────────────────── */}
      <section className="demo-section demo-section-split">
        <div>
          <span className="eyebrow"><IconStore width={12} height={12} /> Mix canali</span>
          <h2 className="italic">Da dove arriva il fatturato</h2>
          <p className="text-muted">Distribuzione percentuale degli ordini per canale di acquisto.</p>

          <div className="channel-donut-row mt-3">
            <Donut segments={CHANNELS} size={200} thickness={28} />
            <ul className="channel-legend">
              {CHANNELS.map(c => (
                <li key={c.name}>
                  <span className="channel-dot" style={{ background: c.color }} />
                  <span className="channel-name">{c.name}</span>
                  <strong className="channel-val italic">{c.value}%</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <span className="eyebrow">Performance per famiglia</span>
          <h2 className="italic">Quali profumi stanno vendendo</h2>
          <p className="text-muted">Fatturato e crescita rispetto alle 8 settimane precedenti.</p>

          <div className="family-perf-list mt-3">
            {FAMILY_PERFORMANCE.map(f => (
              <div key={f.family} className="family-perf-row">
                <div className="family-perf-head">
                  <span className="family-perf-name italic">{f.family}</span>
                  <span className={`family-perf-growth ${f.growth >= 0 ? 'pos' : 'neg'}`}>
                    {f.growth >= 0 ? '↗' : '↘'} {f.growth >= 0 ? '+' : ''}{f.growth}%
                  </span>
                </div>
                <div className="family-perf-track">
                  <span className="family-perf-fill" style={{ width: `${(f.revenue / maxRev) * 100}%` }} />
                </div>
                <div className="family-perf-foot">
                  <span>€ {(f.revenue / 1000).toFixed(1)}k fatturato</span>
                  <em>{f.orders} ordini</em>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TOP PRODUCTS ───────────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow">Top 5 prodotti</span>
          <h2 className="italic">I best seller del mese</h2>
        </div>
        <div className="top-products-grid">
          {TOP_PRODUCTS.map((p, i) => (
            <div key={i} className="top-product-card">
              <span className="top-product-rank">#{i + 1}</span>
              <div className="top-product-info">
                <span className="eyebrow">{p.family}</span>
                <div className="top-product-name italic">{p.name}</div>
                <div className="top-product-stats">
                  <strong>€ {(p.revenue / 1000).toFixed(1)}k</strong>
                  <em>{p.orders} ordini</em>
                </div>
              </div>
              <Sparkline data={p.trend} width={90} height={36} color="var(--accent-deep)" />
            </div>
          ))}
        </div>
      </section>

      {/* ─── INSIGHT AZIONABILI ─────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow"><IconSparkle width={12} height={12} /> AI insights</span>
          <h2 className="italic">Cosa fare adesso</h2>
          <p className="text-muted">Quattro azioni concrete che l'AI suggerisce sulla base dei dati di questo mese.</p>
        </div>
        <div className="insights-grid">
          {INSIGHTS.map((ins, i) => {
            const Icon = ins.icon;
            return (
              <div key={i} className={`insight-card insight-${ins.severity}`}>
                <span className="insight-icon"><Icon width={18} height={18} /></span>
                <div className="insight-body">
                  <span className="insight-severity-label">{ins.severity}</span>
                  <h3 className="italic insight-title">{ins.title}</h3>
                  <p className="insight-detail">{ins.detail}</p>
                  <button className="insight-action">
                    {ins.action} <IconArrowRight width={11} height={11} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── ACTIVITY FEED ──────────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow">Live feed</span>
          <h2 className="italic">Attivita\' di oggi</h2>
        </div>
        <ul className="activity-feed">
          {ACTIVITY_FEED.map((a, i) => (
            <li key={i} className="activity-row">
              <span className="activity-ts">{a.ts}</span>
              <span className="activity-who">{a.who}</span>
              <span className="activity-what">{a.what}</span>
            </li>
          ))}
        </ul>
      </section>

    </div>
  );
}
