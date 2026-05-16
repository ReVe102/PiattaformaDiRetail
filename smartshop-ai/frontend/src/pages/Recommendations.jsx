import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import ProductCard from '../components/ProductCard.jsx';
import { IconSparkle } from '../components/Icons.jsx';

const DEMO_USERS = [
  { id: 'u001', name: 'Sofia', segment: 'Niche Collector' },
  { id: 'u002', name: 'Matteo', segment: 'Fresh Lover' },
  { id: 'u003', name: 'Giulia', segment: 'Signature Seeker' },
  { id: 'u004', name: 'Davide', segment: 'Oriental Aficionado' },
];

export default function Recommendations() {
  const [userId, setUserId] = useState('u001');
  const [recs, setRecs] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const load = (id) => {
    setLoading(true);
    setUserId(id);
    api.recommendForUser(id)
      .then(setRecs)
      .catch(() => setRecs(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load('u001'); }, []);

  const currentUser = DEMO_USERS.find(u => u.id === userId);

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">AI Module · 1</span>
          <h1>Per te, scelti.</h1>
          <p className="meta-line mt-2">Raccomandazione personalizzata</p>
        </div>
        <div>
          <p>Il nostro motore analizza la tua piramide olfattiva preferita, le tue ultime visite e gli acquisti del tuo segmento per consigliarti le prossime fragranze. Più lo usi, meglio ti conosce.</p>
        </div>
      </section>

      <div className="filters">
        <span className="eyebrow" style={{ marginRight: '0.5rem' }}>Profilo demo:</span>
        {DEMO_USERS.map(u => (
          <button key={u.id} className={`chip ${userId === u.id ? 'active' : ''}`} onClick={() => load(u.id)}>
            {u.name} · {u.segment}
          </button>
        ))}
      </div>

      {currentUser && (
        <div className="card-soft" style={{ padding: '1.5rem', borderRadius: 'var(--radius)', marginBottom: '2rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <IconSparkle width={32} height={32} />
          <div style={{ flex: 1, minWidth: '240px' }}>
            <div className="eyebrow mb-1">Bentornato/a</div>
            <h3 className="italic">Ciao {currentUser.name}, ecco i profumi pensati per te.</h3>
            <p className="text-muted" style={{ fontSize: '0.9rem' }}>Segmento olfattivo: <strong>{currentUser.segment}</strong></p>
          </div>
        </div>
      )}

      {loading && <div className="loading">Calcolo le tue raccomandazioni…</div>}

      {recs?.recommendations?.length > 0 && (
        <>
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow">Match AI · primo livello</span>
              <h2 className="italic">Top per te</h2>
            </div>
          </div>
          <div className="product-grid">
            {recs.recommendations.map(p => (
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>
        </>
      )}

      {recs?.because_you_viewed?.length > 0 && (
        <section className="section">
          <div className="divider-deco"><span>Hai sbirciato di recente</span></div>
          <div className="carousel">
            {recs.because_you_viewed.map(p => (
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>
        </section>
      )}

      {recs?.trending_in_segment?.length > 0 && (
        <section className="section">
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow">Le scelte del tuo segmento</span>
              <h2 className="italic">Trending tra i {currentUser?.segment || ''}</h2>
            </div>
          </div>
          <div className="product-grid">
            {recs.trending_in_segment.map(p => (
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>
        </section>
      )}

      {recs && (recs.explanation || recs.reason) && (
        <div className="panel mt-4">
          <span className="eyebrow">Come funziona</span>
          <h3 className="italic mt-1 mb-2">L'AI ha ragionato così</h3>
          <p style={{ color: 'var(--ink-soft)', lineHeight: 1.65 }}>{recs.explanation || recs.reason}</p>
        </div>
      )}
    </div>
  );
}
