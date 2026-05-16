import { useEffect, useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../components/AuthContext.jsx';
import { api } from '../api.js';
import ProductCard from '../components/ProductCard.jsx';

export default function Account() {
  const navigate = useNavigate();
  const { user, logout, isAuthenticated } = useAuth();
  const [recs, setRecs] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    api.recommendForUser(user._id).then(setRecs).catch(() => setRecs(null)).finally(() => setLoading(false));
  }, [user, isAuthenticated]);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">Il tuo profilo</span>
          <h1>Ciao {user.name}.</h1>
        </div>
        <div>
          <p className="text-muted">{user.email}</p>
          <button className="btn btn-outline btn-sm mt-2" onClick={() => { logout(); navigate('/'); }}>
            Esci
          </button>
        </div>
      </section>

      <div className="grid-2">
        <div className="panel card-soft">
          <span className="eyebrow">Le tue preferenze</span>
          <h3 className="italic mt-1 mb-2">Profilo olfattivo</h3>
          {user.preferences ? (
            <ul style={{ listStyle: 'none', fontSize: '0.92rem', lineHeight: 1.8 }}>
              <li><strong>Famiglia preferita:</strong> {user.preferences.favorite_family || '—'}</li>
              <li><strong>Genere:</strong> {user.preferences.gender || '—'}</li>
              <li><strong>Budget:</strong> {user.preferences.budget ? `€ ${user.preferences.budget}` : '—'}</li>
              <li><strong>Note preferite:</strong> {(user.preferences.favorite_notes || []).join(', ') || '—'}</li>
            </ul>
          ) : <p className="text-muted">Completa l'onboarding per personalizzare le raccomandazioni.</p>}
          <button className="btn btn-outline btn-sm mt-2" onClick={() => navigate('/onboarding')}>
            Aggiorna preferenze
          </button>
        </div>

        <div className="panel">
          <span className="eyebrow">Statistiche</span>
          <h3 className="italic mt-1 mb-2">La tua attività</h3>
          <div className="grid-3">
            <div className="kpi"><div className="num">{(user.purchases || []).length}</div><div className="lbl">Acquisti</div></div>
            <div className="kpi"><div className="num">{(user.viewed || []).length}</div><div className="lbl">Visti</div></div>
            <div className="kpi"><div className="num">{(user.cart || []).length}</div><div className="lbl">Carrello</div></div>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="section-header">
          <div className="title-block">
            <span className="eyebrow">Solo per te</span>
            <h2 className="italic">Le raccomandazioni della nostra AI</h2>
          </div>
        </div>

        {loading && <div className="loading">Calcolo le tue raccomandazioni…</div>}

        {recs?.recommendations?.length > 0 && (
          <div className="product-grid">
            {recs.recommendations.map(p => (
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>
        )}

        {recs?.explanation && (
          <div className="panel mt-3">
            <span className="eyebrow">Perché questi profumi</span>
            <p className="mt-2" style={{ color: 'var(--ink-soft)', lineHeight: 1.65 }}>{recs.explanation}</p>
          </div>
        )}
      </section>
    </div>
  );
}
