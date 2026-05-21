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

/**
 * CircularCountdown
 * --------------------------------------------------------------------
 * Anello SVG che si svuota progressivamente per tutta la finestra welcome.
 */
function CircularCountdown({ startedAt, expiresAt, size = 130 }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!expiresAt) return null;
  const exp = new Date(expiresAt).getTime();
  const start = startedAt ? new Date(startedAt).getTime() : (exp - 24 * 3600 * 1000);
  const total = exp - start;
  const remaining = Math.max(0, exp - now);
  const progress = total > 0 ? remaining / total : 0;

  const c = fmtCountdown(remaining);
  const r = (size - 12) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - progress);

  return (
    <div className="circle-countdown" style={{ width: size, height: size }}>
      <svg className="circle-countdown-svg" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id="cc-grad-rec" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%"  stopColor="#c8a96a" />
            <stop offset="100%" stopColor="#8c6f3f" />
          </linearGradient>
        </defs>
        <circle cx={size/2} cy={size/2} r={r}
                stroke="rgba(255,255,255,0.12)" strokeWidth="6" fill="none" />
        <circle cx={size/2} cy={size/2} r={r}
                stroke="url(#cc-grad-rec)" strokeWidth="6" fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                transform={`rotate(-90 ${size/2} ${size/2})`}
                style={{ transition: 'stroke-dashoffset 1s linear' }} />
      </svg>
      <div className="circle-countdown-text">
        {c.expired ? (
          <span className="cc-expired">Scaduto</span>
        ) : (
          <>
            <span className="cc-time"><strong>{c.h}</strong>:<strong>{c.m}</strong>:<strong className="cc-sec">{c.s}</strong></span>
            <span className="cc-label">restano</span>
          </>
        )}
      </div>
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

      {typeof product.match_pct === 'number' && (
        <MatchRing pct={product.match_pct} />
      )}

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

  // AI picks PERSISTITI lato backend: stabili tra le visite, cambiano solo
  // quando l'AI rileva un vero cambio di gusto (taste shift detection).
  const aiPicks = data.ai_picks || [];
  const aiMeta = data.ai_picks_meta || {};
  const aiExplanation = extras?.explanation;
  const affinityNotes = extras?.affinity_notes || {};

  return (
    <div className="container">
      {/* ─── BANNER TICKET ──────────────────────────────────────── */}
      {welcome.active && (
        <div className="promo-ticket">
          <span className="promo-ticket-perf left" aria-hidden="true" />
          <span className="promo-ticket-perf right" aria-hidden="true" />
          <span className="promo-ticket-shine" aria-hidden="true" />

          <div className="promo-ticket-stub">
            <span className="promo-ticket-eyebrow">
              <IconTag width={12} height={12} /> Sconto di benvenuto
            </span>
            <div className="promo-ticket-pct">
              <span className="pt-minus">−</span>
              <span className="pt-num">{welcome.discount_pct}</span>
              <span className="pt-sign">%</span>
            </div>
            <p className="promo-ticket-desc">sui profumi scelti dall'AI per te</p>
          </div>

          <div className="promo-ticket-body">
            <div className="promo-ticket-code">
              <span className="eyebrow">Codice promo · usalo al checkout</span>
              <div className="promo-ticket-code-value">{data.promo_code}</div>
              <p className="promo-ticket-meta">
                Valido per {data.products?.length || 4} fragranze personalizzate · 24 ore dalla registrazione
              </p>
            </div>
          </div>

          <div className="promo-ticket-timer">
            <CircularCountdown
              startedAt={welcome.started_at}
              expiresAt={welcome.expires_at}
              size={130}
            />
          </div>
        </div>
      )}

      {/* ─── HEADER ────────────────────────────────────────────── */}
      <section className="rec-hero rec-hero-clean">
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
      </section>

      {/* ─── PROFILO OLFATTIVO IN CARD VISIVE ──────────────────── */}
      <section className="rec-profile-cards">
        <div className="rec-profile-card rec-profile-card-families">
          <span className="eyebrow"><IconSparkle width={11} height={11} /> Famiglie che ami</span>
          <div className="rec-profile-card-content">
            {data.top_families?.length > 0
              ? data.top_families.map((f, i) => (
                  <span key={f} className="rec-profile-pill" style={{ animationDelay: `${i * 80}ms` }}>{f}</span>
                ))
              : <span className="text-muted">In raccolta…</span>}
          </div>
        </div>

        <div className="rec-profile-card rec-profile-card-notes">
          <span className="eyebrow"><IconSparkle width={11} height={11} /> Note ricorrenti</span>
          <div className="rec-profile-card-content">
            {data.top_notes?.length > 0
              ? data.top_notes.map((n, i) => (
                  <span key={n} className="rec-profile-pill" style={{ animationDelay: `${i * 80}ms` }}>{n}</span>
                ))
              : <span className="text-muted">In raccolta…</span>}
          </div>
        </div>

        <div className="rec-profile-card rec-profile-card-live">
          <span className="eyebrow">Stato</span>
          <div className="rec-profile-card-content">
            <span className="rec-profile-pill rec-profile-pill-live">
              <span className="rec-live-dot" /> Aggiornamento in tempo reale
            </span>
            <p className="rec-profile-sub">
              Riconosciamo {(data.based_on || []).length} fonti del tuo profilo
            </p>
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

      {/* ─── ALTRE RACCOMANDAZIONI AI (storico utente, persistite) ─── */}
      {aiPicks.length > 0 && (
        <section className="rec-section rec-ai-picks">
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow">
                <IconSparkle width={11} height={11} /> Motore di raccomandazione
                {aiMeta.refreshed_now && (
                  <span className="rec-fresh-badge">aggiornato ora</span>
                )}
              </span>
              <h2 className="italic">Altri profumi scelti dall'AI per te</h2>
              <p className="text-muted mt-1">
                Selezione stabile basata sul tuo profilo. {aiMeta.refreshed_now
                  ? <strong>Abbiamo appena rilevato un cambio di gusto e aggiornato i suggerimenti.</strong>
                  : <>Cambiera' solo quando l'AI noterà che i tuoi gusti si stanno spostando — chat con Aria, viste ripetute di una nuova famiglia o nuove preferenze esplicite.</>}
              </p>
            </div>
          </div>

          <div className="rec-ai-picks-grid">
            {aiPicks.slice(0, 6).map(p => (
              <AiPickCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>

          {/* Pillola "stato selezione" */}
          <div className="rec-stability-hint">
            <span className="rec-stability-dot" />
            <span>
              {aiMeta.last_refreshed_at
                ? <>Selezione bloccata · ultima rigenerazione {new Date(aiMeta.last_refreshed_at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</>
                : 'Selezione bloccata sul tuo profilo attuale'}
            </span>
          </div>

          {/* Spiegazione AI + affinity readout */}
          {(aiExplanation || Object.keys(affinityNotes).length > 0) && (
            <div className="rec-ai-explain">
              <div className="rec-ai-explain-text">
                <span className="eyebrow">Come ha ragionato il motore</span>
                {aiExplanation && (
                  <p className="rec-ai-explain-body">{aiExplanation}</p>
                )}
              </div>

              {Object.keys(affinityNotes).length > 0 && (
                <div className="rec-ai-affinity">
                  <span className="eyebrow">Note dello storico</span>
                  <div className="rec-ai-affinity-bars">
                    {Object.entries(affinityNotes)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 5)
                      .map(([note, count], _i, arr) => {
                        const max = arr[0][1];
                        const pct = Math.round((count / max) * 100);
                        return (
                          <div key={note} className="rec-affinity-bar">
                            <div className="rec-affinity-bar-head">
                              <span>{note}</span>
                              <em>×{count}</em>
                            </div>
                            <div className="rec-affinity-bar-track">
                              <span className="rec-affinity-bar-fill" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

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

/**
 * AiPickCard
 * --------------------------------------------------------------------
 * Card per le raccomandazioni "storiche" dell'AI (sezione "Altri profumi
 * scelti dall'AI per te"). Non hanno lo sconto welcome ma mostrano il
 * match score, la famiglia e una piccola riga "perche'" se disponibile.
 */
function AiPickCard({ product, onClick }) {
  const img = fullImageUrl(product.imageUrl);
  // Prendi la match_pct gia' calcolata dal backend; fallback su score legacy
  const pct = typeof product.match_pct === 'number'
    ? product.match_pct
    : (product._score || product.match_score
        ? Math.round(Math.min(99, (product._score || product.match_score) * 10))
        : null);
  const reasons = product.match_reasons || [];

  return (
    <div className="ai-pick-card" onClick={onClick} role="button">
      <span className="ai-pick-badge">
        <IconSparkle width={11} height={11} /> AI pick
      </span>

      {pct !== null && (
        <MatchRing pct={pct} />
      )}

      <div className="ai-pick-img">
        {img ? <img src={img} alt={product.name} /> : <div className="ai-pick-placeholder" />}
      </div>

      <div className="ai-pick-body">
        <div className="ai-pick-meta">
          {product.brand} · {product.category || product.family || 'fragranza'}
        </div>
        <div className="ai-pick-name italic">{product.name}</div>

        {reasons.length > 0 && (
          <p className="ai-pick-reason">
            <IconSparkle width={10} height={10} /> {reasons[0]}
          </p>
        )}

        <div className="ai-pick-row">
          <span className="ai-pick-price">€ {Number(product.price).toFixed(2)}</span>
          {pct !== null && (
            <span className="ai-pick-score">
              <span className="ai-pick-score-dot" /> {pct}% match
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * MatchRing
 * --------------------------------------------------------------------
 * Anello SVG che mostra la percentuale di match in alto a destra della card.
 * Riempimento gradient oro proporzionale al valore.
 */
function MatchRing({ pct, size = 52 }) {
  const r = (size - 6) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - pct / 100);
  return (
    <div className="match-ring" style={{ width: size, height: size }} title={`Match ${pct}%`}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={`mr-grad-${pct}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c8a96a" />
            <stop offset="100%" stopColor="#8c6f3f" />
          </linearGradient>
        </defs>
        <circle cx={size/2} cy={size/2} r={r}
                stroke="rgba(14,14,14,0.08)" strokeWidth="3" fill="var(--paper)" />
        <circle cx={size/2} cy={size/2} r={r}
                stroke={`url(#mr-grad-${pct})`} strokeWidth="3" fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                transform={`rotate(-90 ${size/2} ${size/2})`}
                style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
      </svg>
      <span className="match-ring-text">{pct}%</span>
    </div>
  );
}