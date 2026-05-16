import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { IconStore, IconChart } from '../components/Icons.jsx';

export default function ShopIntelligence() {
  const [dashboard, setDashboard] = useState(null);
  const [channels, setChannels] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.dashboard().catch(() => null), api.channelComparison().catch(() => null)])
      .then(([d, c]) => { setDashboard(d); setChannels(c); })
      .finally(() => setLoading(false));
  }, []);

  const kpis = dashboard?.kpis || { revenue: 1248000, orders: 8420, aov: 148, conversion: 3.4, repeat_rate: 38, nps: 72 };
  const channelData = channels?.channels || [
    { name: 'E-commerce diretto', revenue: 720000, orders: 4800, aov: 150, margin: 38 },
    { name: 'Boutique fisica', revenue: 380000, orders: 2100, aov: 181, margin: 42 },
    { name: 'Marketplace', revenue: 148000, orders: 1520, aov: 97, margin: 22 },
  ];

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">AI Module · 7</span>
          <h1>La salute del tuo shop.</h1>
          <p className="meta-line mt-2">Shop Intelligence</p>
        </div>
        <div>
          <p>Per i merchant: una dashboard unica che integra vendite, sentiment, magazzino e confronta i canali. L'AI segnala anomalie, previsioni e opportunità di crescita.</p>
        </div>
      </section>

      {loading && <div className="loading">Caricamento dashboard…</div>}

      {!loading && (
        <>
          <section>
            <div className="section-header">
              <div className="title-block">
                <span className="eyebrow"><IconChart width={14} height={14} style={{ verticalAlign: 'middle' }} /> KPI Snapshot</span>
                <h2 className="italic">Ultimi 30 giorni</h2>
              </div>
            </div>

            <div className="grid-3">
              <div className="kpi card-soft"><div className="num">€ {(kpis.revenue / 1000).toFixed(0)}k</div><div className="lbl">Revenue</div></div>
              <div className="kpi card-soft"><div className="num">{kpis.orders.toLocaleString('it-IT')}</div><div className="lbl">Ordini</div></div>
              <div className="kpi card-soft"><div className="num">€ {kpis.aov}</div><div className="lbl">AOV</div></div>
              <div className="kpi card-soft"><div className="num">{kpis.conversion}%</div><div className="lbl">Conversione</div></div>
              <div className="kpi card-soft"><div className="num">{kpis.repeat_rate}%</div><div className="lbl">Repeat rate</div></div>
              <div className="kpi card-soft"><div className="num">{kpis.nps}</div><div className="lbl">NPS</div></div>
            </div>
          </section>

          <div className="divider"></div>

          <section>
            <div className="section-header">
              <div className="title-block">
                <span className="eyebrow"><IconStore width={14} height={14} style={{ verticalAlign: 'middle' }} /> Canali</span>
                <h2 className="italic">Confronto canali</h2>
              </div>
            </div>

            <div className="grid-3">
              {channelData.map((c, i) => (
                <div key={i} className="panel">
                  <span className="eyebrow">Canale</span>
                  <h3 className="italic mt-1 mb-2">{c.name}</h3>

                  <div className="sentiment-bar">
                    <span className="lbl">Revenue</span>
                    <div className="track"><div className="fill" style={{ width: `${c.revenue / 8000}%` }} /></div>
                    <span className="val">€{(c.revenue / 1000).toFixed(0)}k</span>
                  </div>
                  <div className="sentiment-bar">
                    <span className="lbl">Margin</span>
                    <div className="track"><div className="fill pos" style={{ width: `${c.margin * 2}%` }} /></div>
                    <span className="val">{c.margin}%</span>
                  </div>

                  <div className="grid-2 mt-3">
                    <div className="kpi" style={{ padding: '0.5rem' }}><div className="num" style={{ fontSize: '1.4rem' }}>{c.orders.toLocaleString('it-IT')}</div><div className="lbl">Ordini</div></div>
                    <div className="kpi" style={{ padding: '0.5rem' }}><div className="num" style={{ fontSize: '1.4rem' }}>€{c.aov}</div><div className="lbl">AOV</div></div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {dashboard?.alerts && dashboard.alerts.length > 0 && (
            <>
              <div className="divider"></div>
              <section>
                <div className="section-header">
                  <div className="title-block">
                    <span className="eyebrow">Alert AI</span>
                    <h2 className="italic">Anomalie e opportunità</h2>
                  </div>
                </div>
                {dashboard.alerts.map((a, i) => (
                  <div key={i} className="panel mb-2" style={{ borderLeft: `3px solid var(${a.severity === 'critical' ? '--berry' : '--accent'})` }}>
                    <div className="eyebrow">{a.severity || 'Info'} · {a.timestamp || 'oggi'}</div>
                    <div className="italic mt-1" style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>{a.message}</div>
                  </div>
                ))}
              </section>
            </>
          )}

          {dashboard?.forecast && (
            <>
              <div className="divider"></div>
              <section>
                <div className="section-header">
                  <div className="title-block">
                    <span className="eyebrow">Forecast</span>
                    <h2 className="italic">Previsioni AI</h2>
                  </div>
                </div>
                <div className="panel">
                  <p style={{ fontSize: '1.05rem', lineHeight: 1.6, color: 'var(--ink-soft)' }}>
                    {dashboard.forecast.narrative || dashboard.forecast.summary || 'Trend positivo nelle prossime 4 settimane.'}
                  </p>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
