import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Bottle from '../components/Bottle.jsx';
import { IconTag } from '../components/Icons.jsx';

export default function Pricing() {
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [optimization, setOptimization] = useState(null);
  const [competitor, setCompetitor] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.products().then(d => {
      const list = d.items || [];
      setProducts(list);
      if (list.length) loadProduct(list[0].id);
    });
  }, []);

  const loadProduct = async (id) => {
    setLoading(true);
    setSelected(id);
    try {
      const [opt, comp] = await Promise.all([api.optimizePrice(id).catch(() => null), api.competitor(id).catch(() => null)]);
      setOptimization(opt);
      setCompetitor(comp);
    } finally {
      setLoading(false);
    }
  };

  const product = products.find(p => p.id === selected);
  const currentPrice = product?.price || 0;
  const optPrice = optimization?.optimal_price || optimization?.suggested_price || currentPrice * 1.05;
  const elasticity = optimization?.elasticity || -1.4;
  const expectedRevLift = optimization?.expected_revenue_lift || optimization?.revenue_lift || 0.08;

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">AI Module · 6</span>
          <h1>Prezzo, dinamico.</h1>
          <p className="meta-line mt-2">Dynamic Pricing</p>
        </div>
        <div>
          <p>Ogni prodotto ha un suo prezzo ottimo, che cambia con domanda, stock, stagione e competitor. L'AI monitora 24/7 e suggerisce aggiustamenti che proteggono margine e brand.</p>
        </div>
      </section>

      <div className="filters">
        <span className="eyebrow" style={{ marginRight: '0.5rem' }}>Seleziona profumo:</span>
        <select value={selected || ''} onChange={e => loadProduct(e.target.value)} style={{ width: 'auto', minWidth: '260px' }}>
          {products.map(p => (<option key={p.id} value={p.id}>{p.name} · €{p.price}</option>))}
        </select>
      </div>

      {loading && <div className="loading">Calcolo l'ottimizzazione…</div>}

      {product && !loading && (
        <div className="grid-2 mt-3">
          <div className="panel" style={{ padding: 0 }}>
            <div style={{ aspectRatio: '4/3', background: 'var(--paper-warm)', position: 'relative', overflow: 'hidden' }}>
              <Bottle swatches={product.swatches} variant="round" name={product.name} />
            </div>
            <div style={{ padding: '1.5rem' }}>
              <div className="brand-tag" style={{ fontSize: '0.78rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--muted)' }}>{product.brand}</div>
              <h3 className="italic mt-1 mb-2">{product.name}</h3>

              <div className="grid-2">
                <div className="kpi card-soft">
                  <div className="num">€ {currentPrice.toFixed(2)}</div>
                  <div className="lbl">Prezzo attuale</div>
                </div>
                <div className="kpi" style={{ background: 'var(--ink)', color: 'var(--paper)', borderRadius: 'var(--radius)' }}>
                  <div className="num" style={{ color: 'var(--paper)' }}>€ {Number(optPrice).toFixed(2)}</div>
                  <div className="lbl" style={{ color: 'var(--muted-soft)' }}>Prezzo AI suggerito</div>
                </div>
              </div>

              <div className="mt-3">
                <div className="sentiment-bar">
                  <span className="lbl">Δ Prezzo</span>
                  <div className="track"><div className="fill pos" style={{ width: `${Math.min(100, Math.abs((optPrice - currentPrice) / currentPrice * 100) * 5)}%` }} /></div>
                  <span className="val">{((optPrice - currentPrice) / currentPrice * 100).toFixed(1)}%</span>
                </div>
                <div className="sentiment-bar">
                  <span className="lbl">Lift atteso</span>
                  <div className="track"><div className="fill" style={{ width: `${Math.min(100, expectedRevLift * 200)}%`, background: 'var(--accent)' }} /></div>
                  <span className="val">+{(expectedRevLift * 100).toFixed(1)}%</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="panel mb-3">
              <span className="eyebrow">Driver del prezzo</span>
              <h3 className="italic mt-1 mb-2">Cosa muove il valore</h3>
              {(optimization?.factors || [
                { name: 'Domanda settimanale', impact: 0.35, value: '+18%' },
                { name: 'Stock disponibile', impact: -0.18, value: `${product.stock}` },
                { name: 'Elasticità prezzo', impact: -0.22, value: elasticity },
                { name: 'Stagionalità', impact: 0.12, value: 'Q2' },
                { name: 'Pressione competitor', impact: -0.08, value: 'media' },
              ]).map((f, i) => (
                <div key={i} className="sentiment-bar">
                  <span className="lbl">{f.name}</span>
                  <div className="track"><div className={`fill ${f.impact > 0 ? 'pos' : 'neg'}`} style={{ width: `${Math.abs(f.impact) * 200}%` }} /></div>
                  <span className="val">{f.value}</span>
                </div>
              ))}
            </div>

            {competitor && (
              <div className="panel">
                <span className="eyebrow"><IconTag width={14} height={14} style={{ verticalAlign: 'middle' }} /> Competitor</span>
                <h3 className="italic mt-1 mb-2">Posizionamento</h3>
                <div className="grid-3">
                  <div className="kpi"><div className="num">€{competitor.avg_market_price || (currentPrice * 1.1).toFixed(0)}</div><div className="lbl">Media mercato</div></div>
                  <div className="kpi"><div className="num">{competitor.position || 'Mid'}</div><div className="lbl">Posizionamento</div></div>
                  <div className="kpi"><div className="num">{competitor.competitor_count || 8}</div><div className="lbl">Competitor</div></div>
                </div>

                {competitor.competitors && (
                  <div className="mt-3">
                    {competitor.competitors.slice(0, 4).map((c, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.6rem 0', borderBottom: '1px solid var(--line)' }}>
                        <span>{c.name || c.brand}</span>
                        <span><strong>€ {c.price}</strong></span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
