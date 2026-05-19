import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../components/AuthContext.jsx';
import { useCart } from '../components/CartContext.jsx';
import { useNotifications } from '../components/NotificationContext.jsx';
import {
  IconSparkle, IconArrowRight, IconClock, IconTag,
  IconUser, IconHeart, IconChat, IconSearch,
} from '../components/Icons.jsx';

const fullImageUrl = (path) =>
  !path ? null : path.startsWith('http') ? path : `http://localhost:4100${path}`;

/* ─── Countdown 24h ──────────────────────────────────────────────── */

function fmtCountdown(ms) {
  if (ms <= 0) return { h: '00', m: '00', s: '00', expired: true };
  const total = Math.floor(ms / 1000);
  const h = String(Math.floor(total / 3600)).padStart(2, '0');
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return { h, m, s, expired: false };
}

function Countdown({ expiresAt }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const remaining = expiresAt ? new Date(expiresAt).getTime() - now : 0;
  const c = fmtCountdown(remaining);
  if (c.expired) return <div className="rec-countdown expired">Offerta terminata</div>;
  return (
    <div className="rec-countdown">
      <IconClock width={14} height={14} />
      <span className="cd-label">Scade tra</span>
      <span className="cd-cell"><strong>{c.h}</strong><em>h</em></span>
      <span className="cd-sep">:</span>
      <span className="cd-cell"><strong>{c.m}</strong><em>m</em></span>
      <span className="cd-sep">:</span>
      <span className="cd-cell pulse"><strong>{c.s}</strong><em>s</em></span>
    </div>
  );
}

/* ─── Card prodotto con sconto ──────────────────────────────────── */

function DiscountCard({ product, reveal, delayMs, onClick }) {
  const { add } = useCart();
  const img = fullImageUrl(product.imageUrl);
  const onSale = product.on_sale && product.original_price !== product.discounted_price;

  const handleAdd = (e) => {
    e.stopPropagation();
    add({ ...product, price: product.discounted_price || product.price });
  };

  return (
    <div
      className={`rec-card ${reveal ? 'reveal' : ''}`}
      style={{ transitionDelay: `${delayMs}ms` }}
      onClick={onClick}
      role="button"
    >
      {onSale && <span className="rec-discount-badge">−{product.discount_pct}%</span>}

      <div className="rec-card-img">
        {img ? <img src={img} alt={product.name} /> : <div className="rec-card-placeholder" />}
      </div>

      <div className="rec-card-body">
        <div className="rec-card-meta">{product.brand} · {product.ml}ml</div>
        <div className="rec-card-name">{product.name}</div>

        {product.match_reasons?.length > 0 && (
          <ul className="rec-reasons">
            {product.match_reasons.slice(0, 2).map((r, i) => (
              <li key={i}><IconSparkle width={11} height={11} /> {r}</li>
            ))}
          </ul>
        )}

        <div className="rec-price-row">
          {onSale ? (
            <>
              <span className="rec-old-price">€ {Number(product.original_price).toFixed(2)}</span>
              <span className="rec-new-price">€ {Number(product.discounted_price).toFixed(2)}</span>
            </>
          ) : (
            <span className="rec-new-price">€ {Number(product.price).toFixed(2)}</span>
          )}
        </div>
        {onSale && (
          <div className="rec-savings">Risparmi € {Number(product.savings).toFixed(2)}</div>
        )}

        <button className="rec-add-btn" onClick={handleAdd} type="button">
          Aggiungi al carrello
        </button>
      </div>
    </div>
  );
}

/* ─── Pagina principale ─────────────────────────────────────────── */

export default function Recommendations() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { pulses, activityTick } = useNotifications();

  const [data, setData] = useState(null);
  const [extras, setExtras] = useState(null); // because_you_viewed + family insights
  const [loading, setLoading] = useState(false);
  const [reveal, setReveal] = useState(false);

  const userId = user?._id || user?.id;
  const perTePulse = pulses?.['per-te'] || 0;

  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    let cancelled = false;
    setLoading(true);
    setReveal(false);

    Promise.all([
      api.forYou(userId).catch(() => null),
      api.recommendForUser(userId).catch(() => null),
    ]).then(([forYou, recs]) => {
      if (cancelled) return;
      setData(forYou);
      setExtras(recs);
      requestAnimationFrame(() => setReveal(true));
    }).finally(() => !cancelled && setLoading(false));

    return () => { cancelled = true; };
  }, [isAuthenticated, userId, perTePulse, activityTick]);

  /* ─── Stati di gating ───────────────────────────────────────── */

  if (!isAuthenticated) {
    return (
      <div className="container">
        <section className="rec-gate">
          <span className="eyebrow"><IconSparkle width={12} height={12} /> Modulo AI · 1-to-1</span>
          <h1 className="italic">Per Te, scelti dall'AI.</h1>
          <p className="text-muted mt-2" style={{ maxWidth: '36em' }}>
            Crea un profilo in 30 secondi: l'AI selezionera' fragranze davvero su misura
            sulle tue preferenze, sui profumi che esplori e sulle chat con Aria. Per i nuovi
            iscritti c'e' uno sconto di benvenuto del 15% valido 24 ore.
          </p>
          <div className="rec-gate-actions">
            <button className="btn btn-primary" onClick={() => navigate('/register')}>
              Crea il tuo profilo <IconArrowRight />
            </button>
            <button className="btn btn-outline" onClick={() => navigate('/login')}>
              Ho gia' un account
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="container">
        <div className="rec-loading">L'AI sta leggendo il tuo profilo olfattivo…</div>
      </div>
    );
  }

  if (!data || !data.products?.length) {
    return (
      <div className="container">
        <section className="rec-empty">
          <span className="eyebrow">Per Te</span>
          <h2 className="italic mt-1">Stiamo ancora imparando i tuoi gusti.</h2>
          <p className="text-muted mt-2">
            Esplora il catalogo, parla con Aria o completa l'onboarding e torna qui:
            ti aspetteranno fragranze scelte solo per te.
          </p>
          <div className="rec-gate-actions mt-3">
            <button className="btn btn-primary" onClick={() => navigate('/catalog')}>
              Esplora il catalogo
            </button>
            <button className="btn btn-outline" onClick={() => navigate('/onboarding')}>
              Completa l'onboarding
            </button>
          </div>
        </section>
      </div>
    );
  }

  const welcome = data.welcome_offer || {};
  const becauseViewed = extras?.because_you_viewed || [];
  const trendingSeg = extras?.trending_in_segment || [];

  return (
    <div className="container">
      {/* ─── HEADER ────────────────────────────────────────────── */}
      <section className="rec-hero">
        <div className="rec-hero-text">
          <span className="eyebrow"><IconSparkle width={12} height={12} /> Modulo AI · 1-to-1</span>
          <h1
            key={`rec-title-${perTePulse}`}
            className="italic rec-title animate"
          >
            <span className="fy-word">Per</span>{' '}
            <span className="fy-word">te,</span>{' '}
            <span className="fy-word fy-word-name">{data.user_name?.split(' ')[0] || 'cliente'}.</span>
          </h1>
          <p className="rec-hero-lead">
            L'AI ha combinato {(data.based_on || []).length} fonti diverse del tuo profilo
            per scegliere questi profumi: <strong>{(data.based_on || []).join(', ') || 'le tue preferenze'}</strong>.
            Continua a navigare e questa selezione si aggiornera' nel tempo.
          </p>
        </div>

        {welcome.active && (
          <div className="rec-promo-box">
            <div className="rec-promo-top">
              <IconTag width={14} height={14} />
              <span>Sconto di benvenuto</span>
            </div>
            <div className="rec-promo-pct">−{welcome.discount_pct}%</div>
            <div className="rec-promo-code">Codice <strong>{data.promo_code}</strong></div>
            <Countdown expiresAt={welcome.expires_at} />
          </div>
        )}
      </section>

      {/* ─── PROFILO IN UNA RIGA ───────────────────────────────── */}
      <section className="rec-profile-strip">
        {data.top_families?.length > 0 && (
          <div className="rec-chip-group">
            <span className="eyebrow">Famiglie che ami</span>
            <div className="rec-chip-row">
              {data.top_families.map(f => <span key={f} className="rec-chip">{f}</span>)}
            </div>
          </div>
        )}
        {data.top_notes?.length > 0 && (
          <div className="rec-chip-group">
            <span className="eyebrow">Note olfattive ricorrenti</span>
            <div className="rec-chip-row">
              {data.top_notes.map(n => <span key={n} className="rec-chip">{n}</span>)}
            </div>
          </div>
        )}
        <div className="rec-chip-group">
          <span className="eyebrow">Aggiornato</span>
          <div className="rec-chip-row">
            <span className="rec-chip rec-chip-live">
              <span className="rec-live-dot" /> in tempo reale
            </span>
          </div>
        </div>
      </section>

      {/* ─── GRIGLIA PROFUMI SCONTATI ──────────────────────────── */}
      <section className="rec-section">
        <div className="section-header">
          <div className="title-block">
            <span className="eyebrow">Top match · selezione AI</span>
            <h2 className="italic">{welcome.active ? 'I tuoi profumi a -15%' : 'I tuoi profumi'}</h2>
          </div>
        </div>
        <div className="rec-grid">
          {data.products.map((p, i) => (
            <DiscountCard
              key={p.id}
              product={p}
              reveal={reveal}
              delayMs={i * 90}
              onClick={() => navigate(`/product/${p.id}`)}
            />
          ))}
        </div>
      </section>

      {/* ─── PERCHE' QUESTI ────────────────────────────────────── */}
      <section className="rec-section">
        <div className="section-header">
          <div className="title-block">
            <span className="eyebrow">Trasparenza AI</span>
            <h2 className="italic">Perche' proprio questi profumi</h2>
            <p className="text-muted mt-1">
              Niente raccomandazioni casuali: ogni profumo qui sotto e' collegato a un dato reale del tuo profilo.
            </p>
          </div>
        </div>
        <ul className="rec-why-list">
          {data.products.map((p, i) => (
            <li key={p.id} className="rec-why-item">
              <span className="rec-why-num">{i + 1}</span>
              <div className="rec-why-body">
                <div className="rec-why-name">
                  <strong className="italic">{p.name}</strong>
                  <span className="text-muted"> · {p.brand}</span>
                </div>
                {p.match_reasons?.length > 0 ? (
                  <p className="rec-why-reasons">
                    {p.match_reasons.join(' · ')}
                  </p>
                ) : (
                  <p className="rec-why-reasons text-muted">selezionato fra i piu' amati della boutique</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* ─── PERCHE' TI ABBIAMO RICONOSCIUTO ──────────────────── */}
      <section className="rec-section rec-signals">
        <div className="section-header">
          <div className="title-block">
            <span className="eyebrow">I segnali letti dall'AI</span>
            <h2 className="italic">Cosa abbiamo usato di te</h2>
          </div>
        </div>
        <div className="rec-signals-grid">
          <SignalCard
            icon={IconUser}
            label="Preferenze onboarding"
            value={Object.keys(user?.preferences || {}).filter(k => user?.preferences?.[k]).length}
            unit="campi compilati"
            present={(data.based_on || []).includes('preferenze onboarding')}
          />
          <SignalCard
            icon={IconSearch}
            label="Profumi esplorati"
            value={(user?.viewed || []).length}
            unit="visti di recente"
            present={(data.based_on || []).some(s => s.includes('esplorati'))}
          />
          <SignalCard
            icon={IconChat}
            label="Conversazioni con Aria"
            value={(data.based_on || []).find(s => s.includes('messaggi'))?.match(/\d+/)?.[0] || 0}
            unit="messaggi letti"
            present={(data.based_on || []).some(s => s.includes('messaggi'))}
          />
          <SignalCard
            icon={IconHeart}
            label="Acquisti precedenti"
            value={(user?.purchases || []).length}
            unit="profumi gia' tuoi"
            present={(data.based_on || []).some(s => s.includes('acquisti'))}
          />
        </div>
      </section>

      {/* ─── BECAUSE YOU VIEWED ────────────────────────────────── */}
      {becauseViewed.length > 0 && (
        <section className="rec-section">
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow">Hai sbirciato di recente</span>
              <h2 className="italic">Ritorna su quello che ti ha colpito</h2>
            </div>
          </div>
          <div className="rec-mini-grid">
            {becauseViewed.slice(0, 4).map(p => (
              <MiniCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>
        </section>
      )}

      {/* ─── TRENDING IN SEGMENT ───────────────────────────────── */}
      {trendingSeg.length > 0 && (
        <section className="rec-section">
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow">Chi assomiglia a te sta amando</span>
              <h2 className="italic">Trend nel tuo gusto olfattivo</h2>
            </div>
          </div>
          <div className="rec-mini-grid">
            {trendingSeg.slice(0, 4).map(p => (
              <MiniCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>
        </section>
      )}

      {/* ─── FOOTER ESPLICATIVO ────────────────────────────────── */}
      <section className="rec-foot">
        <span className="eyebrow">Il Per Te non sta mai fermo</span>
        <p>
          Ogni volta che apri una scheda prodotto, chatti con Aria o fai una ricerca,
          l'AI riapre questa pagina e affina la scelta. Quando cambia qualcosa di rilevante
          ricevi una notifica nella campanella in alto.
        </p>
        <button className="btn btn-outline btn-sm" onClick={() => navigate('/catalog')}>
          Continua a esplorare <IconArrowRight width={14} height={14} />
        </button>
      </section>
    </div>
  );
}

/* ─── Componenti di supporto ──────────────────────────────────── */

function SignalCard({ icon: Icon, label, value, unit, present }) {
  return (
    <div className={`rec-signal-card ${present ? 'active' : 'inactive'}`}>
      <span className="rec-signal-icon"><Icon width={18} height={18} /></span>
      <div className="rec-signal-body">
        <div className="rec-signal-label">{label}</div>
        <div className="rec-signal-value">
          <strong>{value || 0}</strong> <em>{unit}</em>
        </div>
        {!present && <div className="rec-signal-hint">Non ancora disponibile</div>}
      </div>
    </div>
  );
}

function MiniCard({ product, onClick }) {
  const img = fullImageUrl(product.imageUrl);
  return (
    <div className="rec-mini" onClick={onClick} role="button">
      <div className="rec-mini-img">
        {img ? <img src={img} alt={product.name} /> : <div className="rec-mini-placeholder" />}
      </div>
      <div className="rec-mini-meta">{product.brand}</div>
      <div className="rec-mini-name italic">{product.name}</div>
      <div className="rec-mini-price">€ {Number(product.price).toFixed(2)}</div>
    </div>
  );
}