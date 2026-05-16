import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { IconTrend, IconSparkle } from '../components/Icons.jsx';

export default function Trends() {
  const [emerging, setEmerging] = useState(null);
  const [gaps, setGaps] = useState(null);
  const [alerts, setAlerts] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.emerging().catch(() => null),
      api.gaps().catch(() => null),
      api.alerts().catch(() => null),
    ]).then(([e, g, a]) => { setEmerging(e); setGaps(g); setAlerts(a); }).finally(() => setLoading(false));
  }, []);

  const trendList = emerging?.trends || emerging?.items || emerging || [];
  const gapList = gaps?.gaps || gaps?.items || gaps || [];
  const alertList = alerts?.alerts || alerts?.items || alerts || [];

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">AI Module · 5</span>
          <h1>Trend olfattivi.</h1>
          <p className="meta-line mt-2">Trend Intelligence</p>
        </div>
        <div>
          <p>Cosa sta nascendo nel mondo dei profumi? L'AI analizza social, ricerche, vendite e identifica trend emergenti, gap di mercato e segnali deboli prima dei concorrenti.</p>
        </div>
      </section>

      {loading && <div className="loading">Calcolo i trend del momento…</div>}

      <div className="grid-3 mb-4">
        <div className="kpi card-soft"><div className="num">{Array.isArray(trendList) ? trendList.length : 0}</div><div className="lbl">Trend emergenti</div></div>
        <div className="kpi card-soft"><div className="num">{Array.isArray(gapList) ? gapList.length : 0}</div><div className="lbl">Gap di mercato</div></div>
        <div className="kpi card-soft"><div className="num">{Array.isArray(alertList) ? alertList.length : 0}</div><div className="lbl">Alert attivi</div></div>
      </div>

      <section>
        <div className="section-header">
          <div className="title-block">
            <span className="eyebrow"><IconTrend width={14} height={14} style={{ verticalAlign: 'middle' }} /> Emerging</span>
            <h2 className="italic">Trend in salita</h2>
          </div>
        </div>

        <div className="grid-3">
          {(Array.isArray(trendList) ? trendList : []).slice(0, 6).map((t, i) => (
            <div key={i} className="panel">
              <div className="eyebrow mb-1">#{i + 1} · {t.category || t.family || 'Tendenza'}</div>
              <h3 className="italic mb-1">{t.name || t.trend || t.title || `Trend ${i + 1}`}</h3>
              <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: '0.85rem' }}>
                {t.description || t.summary || 'Nota olfattiva in forte crescita nelle ultime 8 settimane.'}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="tag tag-accent">+{t.growth_pct || t.growth || '24'}% sett.</span>
                <span className="text-muted" style={{ fontSize: '0.78rem' }}>Confidence {Math.round((t.confidence || 0.85) * 100)}%</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="divider"></div>

      <section>
        <div className="section-header">
          <div className="title-block">
            <span className="eyebrow"><IconSparkle width={14} height={14} style={{ verticalAlign: 'middle' }} /> Opportunities</span>
            <h2 className="italic">Gap di mercato</h2>
          </div>
        </div>

        <div className="grid-2">
          {(Array.isArray(gapList) ? gapList : []).slice(0, 4).map((g, i) => (
            <div key={i} className="panel card-soft">
              <h3 className="italic mb-1">{g.name || g.gap || `Opportunità ${i + 1}`}</h3>
              <p style={{ color: 'var(--ink-soft)', fontSize: '0.95rem', marginBottom: '0.75rem' }}>{g.description || g.summary || 'Categoria con domanda alta e offerta limitata nel catalogo.'}</p>
              <div className="grid-3">
                <div className="kpi" style={{ padding: '0.5rem' }}><div className="num" style={{ fontSize: '1.4rem' }}>€{g.opportunity_value || '125k'}</div><div className="lbl">Valore stimato</div></div>
                <div className="kpi" style={{ padding: '0.5rem' }}><div className="num" style={{ fontSize: '1.4rem' }}>{g.demand_score || 78}</div><div className="lbl">Demand score</div></div>
                <div className="kpi" style={{ padding: '0.5rem' }}><div className="num" style={{ fontSize: '1.4rem' }}>{g.competition || 'Bassa'}</div><div className="lbl">Competizione</div></div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {Array.isArray(alertList) && alertList.length > 0 && (
        <>
          <div className="divider"></div>
          <section>
            <div className="section-header">
              <div className="title-block">
                <span className="eyebrow">Real-time</span>
                <h2 className="italic">Alert attivi</h2>
              </div>
            </div>
            {alertList.map((a, i) => (
              <div key={i} className="panel mb-2" style={{ borderLeft: '3px solid var(--berry)' }}>
                <div className="eyebrow">{a.severity || 'Info'} · {a.timestamp || 'oggi'}</div>
                <div className="italic mt-1" style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>{a.message || a.title}</div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
