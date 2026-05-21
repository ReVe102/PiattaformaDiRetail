import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from './AuthContext.jsx';
import { useNotifications } from './NotificationContext.jsx';
import { useCart } from './CartContext.jsx';
import { IconSparkle, IconArrowRight, IconClock, IconTag } from './Icons.jsx';

const fullImageUrl = (path) =>
  !path ? null : path.startsWith('http') ? path : `http://localhost:4100${path}`;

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
 * Countdown circolare: anello SVG che si svuota progressivamente in 24h.
 * Al centro mostra "HH:MM:SS". Aggiornamento ogni secondo lato client.
 */
function CircularCountdown({ startedAt, expiresAt, size = 120 }) {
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
  const progress = total > 0 ? remaining / total : 0; // 1 = pieno, 0 = vuoto

  const c = fmtCountdown(remaining);

  const r = (size - 12) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - progress);

  return (
    <div className="circle-countdown" style={{ width: size, height: size }}>
      <svg className="circle-countdown-svg" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id="cc-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%"  stopColor="#c8a96a" />
            <stop offset="100%" stopColor="#8c6f3f" />
          </linearGradient>
        </defs>
        {/* sfondo anello */}
        <circle cx={size/2} cy={size/2} r={r}
                stroke="rgba(255,255,255,0.12)" strokeWidth="6" fill="none" />
        {/* anello progress */}
        <circle cx={size/2} cy={size/2} r={r}
                stroke="url(#cc-grad)" strokeWidth="6" fill="none"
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

/**
 * ForYouProductCard
 * --------------------------------------------------------------------
 * Card prodotto in versione "promo": prezzo barrato + prezzo finale,
 * badge -15%, motivazione del match, CTA "aggiungi".
 */
function ForYouProductCard({ product, onClick, reveal, delayMs = 0 }) {
  const { add } = useCart();
  const img = fullImageUrl(product.imageUrl);
  const onSale = product.on_sale && product.original_price !== product.discounted_price;

  const handleAdd = (e) => {
    e.stopPropagation();
    add({ ...product, price: product.discounted_price || product.price });
  };

  return (
    <div
      className={`for-you-card ${reveal ? 'reveal' : ''}`}
      style={{ transitionDelay: `${delayMs}ms` }}
      onClick={onClick}
      role="button"
    >
      {onSale && (
        <span className="for-you-discount-badge">
          −{product.discount_pct}%
        </span>
      )}

      <div className="for-you-card-img">
        {img ? (
          <img src={img} alt={product.name} />
        ) : (
          <div className="for-you-card-placeholder" />
        )}
      </div>

      <div className="for-you-card-body">
        <div className="for-you-card-meta">
          {product.brand} · {product.ml}ml
        </div>
        <div className="for-you-card-name">{product.name}</div>

        {product.match_reasons?.length > 0 && (
          <p className="for-you-card-reason">
            <IconSparkle width={11} height={11} /> {product.match_reasons[0]}
          </p>
        )}

        <div className="for-you-price-row">
          {onSale ? (
            <>
              <span className="for-you-old-price">€ {Number(product.original_price).toFixed(2)}</span>
              <span className="for-you-new-price">€ {Number(product.discounted_price).toFixed(2)}</span>
            </>
          ) : (
            <span className="for-you-new-price">€ {Number(product.price).toFixed(2)}</span>
          )}
        </div>

        {onSale && (
          <div className="for-you-savings">Risparmi € {Number(product.savings).toFixed(2)}</div>
        )}

        <button className="for-you-add-btn" onClick={handleAdd} type="button">
          Aggiungi al carrello
        </button>
      </div>
    </div>
  );
}

/**
 * ForYouSection
 * --------------------------------------------------------------------
 * Vetrina personalizzata in homepage. Visibile solo se l'utente e' loggato.
 * Si aggiorna automaticamente al cambio di utente e si rinfresca quando il
 * NotificationContext segnala un pulse su 'per-te' (es. nuova ricerca o
 * conversazione con Aria che cambia il profilo).
 */
export default function ForYouSection({ focusOnMount = false }) {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { pulses, activityTick } = useNotifications();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [reveal, setReveal] = useState(false);
  const sectionRef = useRef(null);

  const userId = user?._id || user?.id;
  const perTePulse = pulses?.['per-te'] || 0;

  // Si aggiorna a: cambio utente, pulse "per-te" (nuove notifiche),
  // activityTick (ogni azione utente riconosciuta dal NotificationContext).
  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    let cancelled = false;
    setLoading(true);
    setReveal(false);
    api.forYou(userId)
      .then(d => {
        if (cancelled) return;
        setData(d);
        // Innesca la transizione di reveal al frame successivo
        requestAnimationFrame(() => setReveal(true));
      })
      .catch(() => !cancelled && setData(null))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [isAuthenticated, userId, perTePulse, activityTick]);

  // Scroll automatico alla sezione se richiesto (es. da /?focus=for-you)
  useEffect(() => {
    if (!focusOnMount || !data || !sectionRef.current) return;
    const t = setTimeout(() => {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 250);
    return () => clearTimeout(t);
  }, [focusOnMount, data]);

  if (!isAuthenticated) return null;
  if (loading && !data) {
    return (
      <section className="container section" ref={sectionRef}>
        <div className="for-you-skeleton">L'AI sta selezionando i tuoi profumi…</div>
      </section>
    );
  }
  if (!data || !data.products?.length) return null;

  const welcome = data.welcome_offer || {};

  return (
    <section
      className={`container section for-you-section ${perTePulse ? 'highlight' : ''}`}
      ref={sectionRef}
      id="for-you"
    >
      {/* PROMO TICKET: biglietto strappabile con anello countdown */}
      {welcome.active && (
        <div className="promo-ticket">
          {/* perforazioni laterali */}
          <span className="promo-ticket-perf left" aria-hidden="true" />
          <span className="promo-ticket-perf right" aria-hidden="true" />
          {/* riflesso che scorre */}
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
            <p className="promo-ticket-desc">
              sui profumi scelti dall'AI per te
            </p>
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

      <div className="for-you-head fy-head-clean">
        <div className="for-you-head-text">
          <span className="eyebrow"><IconSparkle width={12} height={12} /> Modulo AI · Marketing 1:1</span>
          {/* Il titolo viene rimontato ad ogni pulse: l'animazione CSS riparte */}
          <h2
            key={`fy-title-${perTePulse}`}
            className="italic for-you-title animate"
          >
            <span className="fy-word">Per</span>{' '}
            <span className="fy-word">te,</span>{' '}
            <span className="fy-word fy-word-name">{data.user_name?.split(' ')[0] || 'cliente'}.</span>
          </h2>
          <p className="text-muted for-you-sub">
            Selezione personale basata su: {(data.based_on || []).join(' · ') || 'le tue preferenze'}.
          </p>
        </div>
      </div>

      <div className="for-you-grid">
        {data.products.map((p, i) => (
          <ForYouProductCard
            key={p.id}
            product={p}
            onClick={() => navigate(`/product/${p.id}`)}
            reveal={reveal}
            delayMs={i * 90}
          />
        ))}
      </div>

      <div className="for-you-foot">
        <p className="text-muted">
          Questa selezione cambia nel tempo in base alle tue ricerche, ai messaggi con Aria e
          ai prodotti che esplori. Continua a navigare e diventera' sempre piu' precisa.
        </p>
        <button className="btn btn-outline btn-sm" onClick={() => navigate('/recommendations')}>
          Vedi tutto il Per Te <IconArrowRight width={14} height={14} />
        </button>
      </div>
    </section>
  );
}
