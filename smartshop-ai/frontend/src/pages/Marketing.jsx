import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import ProductCard from '../components/ProductCard.jsx';

const USERS = [
  { id: 'u001', name: 'Sofia', segment: 'Niche Collector' },
  { id: 'u002', name: 'Matteo', segment: 'Fresh Lover' },
  { id: 'u003', name: 'Giulia', segment: 'Signature Seeker' },
  { id: 'u004', name: 'Davide', segment: 'Oriental Aficionado' },
];

export default function Marketing() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState('u001');
  const [campaign, setCampaign] = useState(null);
  const [segments, setSegments] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { api.segments().then(setSegments).catch(() => setSegments(null)); }, []);

  useEffect(() => {
    setLoading(true);
    api.campaign(userId).then(setCampaign).catch(() => setCampaign(null)).finally(() => setLoading(false));
  }, [userId]);

  const user = USERS.find(u => u.id === userId);
  const offer = campaign?.offer || campaign?.promo || {};

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">AI Module · 4</span>
          <h1>Una campagna per uno.</h1>
          <p className="meta-line mt-2">Marketing 1:1</p>
        </div>
        <div>
          <p>Ogni cliente riceve un'esperienza unica: subject line, headline, sconto e selezione prodotti generati dall'AI in base ai suoi gusti olfattivi reali.</p>
        </div>
      </section>

      <div className="filters">
        <span className="eyebrow" style={{ marginRight: '0.5rem' }}>Genera campagna per:</span>
        {USERS.map(u => (<button key={u.id} className={`chip ${userId === u.id ? 'active' : ''}`} onClick={() => setUserId(u.id)}>{u.name} · {u.segment}</button>))}
      </div>

      {loading && <div className="loading">L'AI sta generando l'email…</div>}

      {campaign && !loading && (
        <div className="grid-2 mt-3">
          <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.72rem', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Anteprima Email</span>
              <span className="script" style={{ color: 'var(--paper)', fontSize: '1.4rem' }}>smartshop</span>
            </div>
            <div style={{ padding: '2rem' }}>
              <div className="eyebrow">Da: smartshop &lt;hello@smartshop.ai&gt;</div>
              <div className="eyebrow mb-3">A: {user?.name?.toLowerCase()}@example.com</div>
              <h2 className="italic mb-2">{campaign.subject || `${user?.name}, una fragranza scelta per te.`}</h2>
              <p style={{ color: 'var(--ink-soft)', lineHeight: 1.7, marginBottom: '1.25rem' }}>
                {campaign.body || campaign.message || `Ciao ${user?.name}, abbiamo selezionato tre profumi pensati per il tuo gusto olfattivo. Solo per te, sconto del ${offer.discount_pct || 15}% valido 48 ore.`}
              </p>

              {(offer.discount_pct || campaign.promo_code) && (
                <div className="card-soft mb-3" style={{ padding: '1.25rem', textAlign: 'center', borderRadius: 'var(--radius)' }}>
                  <span className="eyebrow">Codice esclusivo</span>
                  <div className="italic mt-1" style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', letterSpacing: '0.05em' }}>
                    {campaign.promo_code || `${user?.name?.toUpperCase()}${offer.discount_pct || 15}`}
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.85rem' }}>{offer.discount_pct || 15}% sconto · scadenza 48 ore</div>
                </div>
              )}

              {campaign.products && campaign.products.length > 0 && (
                <div className="product-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  {campaign.products.slice(0, 2).map(p => (<ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />))}
                </div>
              )}

              <div className="text-center mt-3">
                <button className="btn btn-primary">Scopri la selezione</button>
              </div>
            </div>
          </div>

          <div>
            <div className="panel card-soft mb-3">
              <span className="eyebrow">Profilo cliente</span>
              <h3 className="italic mt-1">{user?.name} · {user?.segment}</h3>
              <div className="mt-2" style={{ fontSize: '0.92rem', color: 'var(--ink-soft)' }}>
                {campaign.profile_summary || campaign.user_summary || `${user?.name} è una persona che cerca fragranze ${user?.segment.toLowerCase()}. Ultime visite e acquisti ci suggeriscono un'inclinazione verso note specifiche.`}
              </div>
            </div>

            <div className="panel">
              <span className="eyebrow">Segmentazione AI</span>
              <h3 className="italic mt-1 mb-2">Predicted KPI</h3>
              <div className="grid-2">
                <div className="kpi"><div className="num">{campaign.predicted_open_rate || '42'}%</div><div className="lbl">Open rate</div></div>
                <div className="kpi"><div className="num">{campaign.predicted_ctr || '8.7'}%</div><div className="lbl">CTR atteso</div></div>
                <div className="kpi"><div className="num">{campaign.predicted_conversion || '3.2'}%</div><div className="lbl">Conversione</div></div>
                <div className="kpi"><div className="num">€ {campaign.predicted_aov || '128'}</div><div className="lbl">AOV atteso</div></div>
              </div>
            </div>

            {segments && (
              <div className="panel mt-3">
                <span className="eyebrow">Tutti i segmenti olfattivi</span>
                <h3 className="italic mt-1 mb-2">Audience identificate</h3>
                {(segments.segments || segments).slice && (segments.segments || segments).map(s => (
                  <div key={s.id || s.name} style={{ padding: '0.75rem 0', borderBottom: '1px solid var(--line)' }}>
                    <div className="italic" style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>{s.name || s.id}</div>
                    <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                      {s.size || s.users || '—'} clienti · ARPU € {s.arpu || '—'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
