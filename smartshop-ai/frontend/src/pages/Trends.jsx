import { useEffect, useState } from 'react';
import {
  IconTrend, IconSparkle, IconStore, IconChart, IconArrowRight,
  IconInstagram, IconTikTok, IconPinterest, IconSearch,
} from '../components/Icons.jsx';
import DemoBadge, { Sparkline, BarRow } from '../components/DemoBadge.jsx';

/**
 * M5 · Trend Intelligence — VETRINA DIMOSTRATIVA
 * --------------------------------------------------------------------
 * Pagina di visione: cosa potrebbe fare la piattaforma se le aree
 * Trend/Pricing/Shop fossero attivate. Dati STATICI, nessuna chiamata
 * API. Visualizzazioni in CSS/SVG puro per rendere il concetto.
 *
 * Conforme al documento dei Requisiti Funzionali: questa area e' fuori
 * dal perimetro MVP, etichettata "DIMOSTRATIVO".
 */

// ─── DATI MOCK ───────────────────────────────────────────────────────

const TRENDS = [
  {
    id: 't1', rank: 1, name: 'Iso E Super × Ambra', family: 'Legnoso ambrato',
    description: 'La combinazione "skin scent" piu' + ' cercata su TikTok. Profumi che sembrano "pelle pulita" ma con un\'aura ambrata.',
    growth: 142, confidence: 0.94,
    trajectory: [12, 18, 25, 32, 48, 68, 95, 142],
    drivers: ['#cleangirl', 'recensioni Fragrantica', 'launch niche'],
  },
  {
    id: 't2', rank: 2, name: 'Vaniglia gourmand boozy', family: 'Gourmand',
    description: 'Vaniglia "bourbon" calda con rum o whisky. Esplosione su Reels invernali.',
    growth: 87, confidence: 0.91,
    trajectory: [22, 28, 30, 38, 51, 64, 78, 87],
    drivers: ['stagionalita\'', 'TikTok #boozyperfume', 'Tom Ford effect'],
  },
  {
    id: 't3', rank: 3, name: 'Te\' Matcha & Yuzu', family: 'Fresco verde',
    description: 'Note green orientali. Trend dalla profumeria giapponese di nicchia.',
    growth: 64, confidence: 0.82,
    trajectory: [8, 12, 18, 24, 32, 42, 56, 64],
    drivers: ['niche japan', 'wellness narrative', 'spring 2026'],
  },
  {
    id: 't4', rank: 4, name: 'Cuoio dolce / suede', family: 'Cuoio',
    description: 'Pelle scamosciata addolcita da miele o ambra. Comeback dei 90s nei niche brand.',
    growth: 48, confidence: 0.78,
    trajectory: [10, 11, 14, 18, 22, 30, 38, 48],
    drivers: ['archive revival', 'celebrity', 'editoriali Vogue'],
  },
  {
    id: 't5', rank: 5, name: 'Petricore / pioggia su pietra', family: 'Acquatico minerale',
    description: 'Note acquatiche minerali tipo "asfalto bagnato". Estetica gen Z.',
    growth: 36, confidence: 0.71,
    trajectory: [5, 6, 9, 14, 18, 24, 30, 36],
    drivers: ['#petrichor', 'indie perfumery', 'mood "rainy"'],
  },
  {
    id: 't6', rank: 6, name: 'Cardamomo & caffe\'', family: 'Speziato gourmand',
    description: 'Twist mediorientale del caffe\'. Cresce nelle ricerche italiane dopo Ramadan.',
    growth: 29, confidence: 0.69,
    trajectory: [6, 8, 10, 12, 16, 20, 26, 29],
    drivers: ['middle east effect', 'oud lovers', 'maison niche'],
  },
];

const GAPS = [
  {
    name: 'Profumi "vegani certificati" per uomo',
    description: 'Domanda raddoppiata in 6 mesi. Solo 2 SKU nel catalogo, nessuno per uomo.',
    value: '€ 185k',
    demand: 84,
    competition: 'Bassa',
  },
  {
    name: 'Eau de Cologne premium sopra €100',
    description: 'Riscoperta della colonia "old school" in versione luxury. Nicchia fertile.',
    value: '€ 142k',
    demand: 71,
    competition: 'Media',
  },
  {
    name: 'Bambino/famiglia (under €60)',
    description: 'Crescita ricerche "primo profumo per bambino". Mercato non presidiato.',
    value: '€ 96k',
    demand: 68,
    competition: 'Bassa',
  },
  {
    name: 'Refill collection per bestseller',
    description: 'Il 38% degli utenti chiede formato refill. Solo 4 prodotti lo offrono.',
    value: '€ 220k',
    demand: 91,
    competition: 'Media-alta',
  },
];

const SOCIAL_HEAT = [
  { platform: 'TikTok',    icon: IconTikTok,    mentions: 12840, growth: 184, color: '#0e0e0e' },
  { platform: 'Instagram', icon: IconInstagram, mentions: 8730,  growth: 67,  color: '#993556' },
  { platform: 'Pinterest', icon: IconPinterest, mentions: 4210,  growth: 41,  color: '#7a3a3a' },
  { platform: 'Google',    icon: IconSearch,    mentions: 27450, growth: 28,  color: '#3C3489' },
];

const TOP_NOTES = [
  { name: 'Ambra grigia', count: 312 },
  { name: 'Iris pallida', count: 267 },
  { name: 'Vaniglia Madagascar', count: 245 },
  { name: 'Bergamotto Calabria', count: 198 },
  { name: 'Cedro Virginia', count: 176 },
  { name: 'Oud cambogiano', count: 142 },
];

const FORECASTS = [
  { window: '30 giorni', leader: 'Iso E Super × Ambra', confidence: 92, action: 'Stockare 3 SKU della famiglia' },
  { window: '60 giorni', leader: 'Vaniglia boozy', confidence: 84, action: 'Negoziare con Tom Ford & Killian' },
  { window: '90 giorni', leader: 'Matcha Yuzu', confidence: 71, action: 'Pre-order niche giapponese' },
];

const ALERTS = [
  { severity: 'Hot',  ts: '2 min fa',   message: 'Picco improvviso: ricerche "profumo unisex caffè" +340% nelle ultime 6 ore.' },
  { severity: 'Watch', ts: '14 min fa', message: 'TikTok: video virale di @perfumeryguide su Baccarat Rouge raggiunge 1.2M views.' },
  { severity: 'Info', ts: '1 ora fa',   message: 'Lancio competitor: Sephora ha listato 4 nuove referenze di "skin scent" oggi.' },
  { severity: 'Hot',  ts: '3 ore fa',   message: 'Domanda gourmand su Pinterest +89% rispetto a settembre. Stagionalita\' confermata.' },
];

// ─── COMPONENTE ──────────────────────────────────────────────────────

export default function Trends() {
  const [reveal, setReveal] = useState(false);
  useEffect(() => { requestAnimationFrame(() => setReveal(true)); }, []);

  return (
    <div className="container demo-page">

      {/* ─── HERO ──────────────────────────────────────────────── */}
      <section className="demo-hero">
        <div className="demo-hero-text">
          <DemoBadge label="MODULO 5 · DIMOSTRATIVO" sub="Vetrina di visione · fuori perimetro MVP" />
          <h1 className="italic demo-h1">
            <span className="demo-h1-word">Cosa</span>{' '}
            <span className="demo-h1-word">sta</span>{' '}
            <span className="demo-h1-word demo-h1-accent">nascendo.</span>
          </h1>
          <p className="demo-hero-lead">
            Mentre i tuoi competitor scoprono i trend olfattivi leggendo Vogue, la nostra AI
            li intercetta su <strong>TikTok, Pinterest, Google e nelle vendite reali</strong> con
            6-8 settimane di anticipo. Qui sotto un esempio dei segnali che la piattaforma
            potra' restituire in futuro.
          </p>
        </div>
        <div className="demo-hero-stats">
          <BigKpi value="6" label="Trend in salita" reveal={reveal} delay={0} />
          <BigKpi value="4" label="Gap di mercato" reveal={reveal} delay={120} />
          <BigKpi value="4" label="Alert live" reveal={reveal} delay={240} highlight />
        </div>
      </section>

      <DemoBadge variant="banner" sub="Le aree Trend Intelligence, Dynamic Pricing e Shop Intelligence sono ESCLUSE dal perimetro MVP: i dati mostrati sono di esempio per illustrare la visione di piattaforma." />

      {/* ─── TREND IN SALITA ──────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow"><IconTrend width={12} height={12} /> Emerging signals</span>
          <h2 className="italic">Top 6 fragranze in salita</h2>
          <p className="text-muted">Crescita media weekly delle menzioni social + ricerche organiche.</p>
        </div>

        <div className="trends-grid">
          {TRENDS.map((t, i) => (
            <article
              key={t.id}
              className={`trend-card ${reveal ? 'reveal' : ''}`}
              style={{ transitionDelay: `${i * 80}ms` }}
            >
              <div className="trend-card-head">
                <span className="trend-rank">#{t.rank}</span>
                <span className="trend-family">{t.family}</span>
              </div>
              <h3 className="italic trend-name">{t.name}</h3>
              <p className="trend-desc">{t.description}</p>

              <div className="trend-spark-row">
                <Sparkline data={t.trajectory} width={140} height={36} />
                <div className="trend-growth">
                  <span className="trend-growth-arrow">↗</span>
                  <strong>+{t.growth}%</strong>
                  <em>8 settimane</em>
                </div>
              </div>

              <div className="trend-drivers">
                {t.drivers.map(d => <span key={d} className="trend-driver-chip">{d}</span>)}
              </div>

              <div className="trend-confidence">
                <span>Confidence AI</span>
                <div className="trend-conf-bar">
                  <span style={{ width: `${t.confidence * 100}%` }} />
                </div>
                <em>{Math.round(t.confidence * 100)}%</em>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ─── HEAT MAP SOCIAL ───────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow">Social listening</span>
          <h2 className="italic">Dove cresce la conversazione</h2>
          <p className="text-muted">Menzioni dei top 6 trend nelle ultime 7 giorni, per piattaforma.</p>
        </div>
        <div className="social-heat-grid">
          {SOCIAL_HEAT.map(s => {
            const Icon = s.icon;
            return (
              <div key={s.platform} className="social-heat-card">
                <span className="social-heat-icon" style={{ background: s.color, color: 'var(--paper)' }}>
                  <Icon width={20} height={20} />
                </span>
                <div className="social-heat-body">
                  <div className="social-heat-name">{s.platform}</div>
                  <div className="social-heat-num">{s.mentions.toLocaleString('it-IT')}</div>
                  <div className="social-heat-growth">+{s.growth}% wow</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── NOTE OLFATTIVE TOP ─────────────────────────────────── */}
      <section className="demo-section demo-section-split">
        <div>
          <span className="eyebrow">Top note olfattive</span>
          <h2 className="italic">Cosa cresce nelle ricerche</h2>
          <p className="text-muted">Note che appaiono piu' spesso nelle query degli ultimi 30 giorni.</p>
          <div className="bar-list mt-3">
            {TOP_NOTES.map((n, _, arr) => (
              <BarRow
                key={n.name}
                label={n.name}
                value={n.count}
                max={arr[0].count}
                suffix=" menzioni"
                color="linear-gradient(90deg, var(--accent) 0%, var(--accent-deep) 100%)"
              />
            ))}
          </div>
        </div>

        <div>
          <span className="eyebrow">Predizioni AI</span>
          <h2 className="italic">Cosa esplodera' nei prossimi mesi</h2>
          <p className="text-muted">Forecast a 30/60/90 giorni con azione consigliata al buyer.</p>
          <div className="forecast-list mt-3">
            {FORECASTS.map((f, i) => (
              <div key={i} className="forecast-card">
                <div className="forecast-card-head">
                  <span className="forecast-window">{f.window}</span>
                  <span className="forecast-conf">Confidence {f.confidence}%</span>
                </div>
                <div className="forecast-leader italic">{f.leader}</div>
                <div className="forecast-action">
                  <IconArrowRight width={11} height={11} /> {f.action}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── GAP DI MERCATO ─────────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow">Market gaps</span>
          <h2 className="italic">Opportunita' di catalogo</h2>
          <p className="text-muted">Categorie con domanda alta e offerta limitata nel tuo assortimento.</p>
        </div>
        <div className="gap-grid">
          {GAPS.map((g, i) => (
            <article key={i} className="gap-card">
              <h3 className="italic">{g.name}</h3>
              <p>{g.description}</p>
              <div className="gap-meta">
                <div><strong>{g.value}</strong><em>valore stimato/anno</em></div>
                <div><strong>{g.demand}<span>/100</span></strong><em>demand score</em></div>
                <div><strong>{g.competition}</strong><em>competizione</em></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ─── ALERT REAL-TIME ────────────────────────────────────── */}
      <section className="demo-section">
        <div className="demo-section-head">
          <span className="eyebrow">Live feed</span>
          <h2 className="italic">Alert in tempo reale</h2>
        </div>
        <div className="alert-feed">
          {ALERTS.map((a, i) => (
            <div key={i} className={`alert-row sev-${a.severity.toLowerCase()}`}>
              <span className="alert-severity">{a.severity}</span>
              <span className="alert-message italic">{a.message}</span>
              <span className="alert-ts">{a.ts}</span>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
}

function BigKpi({ value, label, reveal, delay = 0, highlight }) {
  return (
    <div
      className={`big-kpi ${reveal ? 'reveal' : ''} ${highlight ? 'highlight' : ''}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      <div className="big-kpi-num italic">{value}</div>
      <div className="big-kpi-label">{label}</div>
    </div>
  );
}
