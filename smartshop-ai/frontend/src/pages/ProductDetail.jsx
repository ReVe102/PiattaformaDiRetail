import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import Bottle, { pickVariant } from '../components/Bottle.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { useCart } from '../components/CartContext.jsx';
import { signalActivity } from '../components/NotificationContext.jsx';
import { useDiscounts } from '../components/DiscountContext.jsx';
import { IconRefresh, IconHeart, IconLeaf, IconArrowRight } from '../components/Icons.jsx';

function Accordion({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
      <div className={`accordion ${open ? 'open' : ''}`}>
        <button type="button" className="accordion-header" onClick={() => setOpen(o => !o)}>
          <span>{title}</span>
          <span className="accordion-icon">{open ? '−' : '+'}</span>
        </button>
        {open && <div className="accordion-body">{children}</div>}
      </div>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const { priceFor, welcomeOffer } = useDiscounts();
  const [product, setProduct] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [insights, setInsights] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setActiveImageIndex(0);
    setLoading(true);

    if (id) {
      api.trackView(id)
        .then(res => {
          console.log("[TRACK-VIEW SUCCESS] Click registrato nel backend:", res);
          // Notifica al NotificationContext: e' stato aggiunto un view,
          // il Per Te potrebbe cambiare → rifa fetch in background.
          signalActivity('view', { productId: id });
        })
        .catch(err => console.error("[TRACK-VIEW ERROR] Chiamata fallita:", err));
    }

    Promise.all([
      api.product(id),
      api.similar(id).catch(() => ({ items: [] })),
      api.productInsights(id).catch(() => null),
    ]).then(([p, s, ins]) => {
      setProduct(p);
      setSimilar(s.items || s.recommendations || []);
      setInsights(ins);
    }).catch(() => setProduct(null))
        .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="container"><div className="loading">Caricamento dettagli…</div></div>;
  if (!product) return <div className="container"><div className="empty">Prodotto non trovato.</div></div>;

  const getFullUrl = (path) => {
    if (!path) return '';
    return path.startsWith('http') ? path : `http://localhost:4100${path}`;
  };

  const gallery = (product.images && Array.isArray(product.images))
      ? product.images.filter(img => img && img.trim() !== "")
      : [product.imageUrl];

  const swatches = product.swatches || ['#1a1a1a','#888','#ccc'];
  const variant = pickVariant(product.category, product.subcategory, product.badge);
  const reviews = product.reviews || [];
  const avg = product.avg_rating || product.rating || 0;

  const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

  return (
      <div className="container">
        {/* BREADCRUMB */}
        <div style={{ padding: '1.25rem 0', fontSize: '0.78rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)' }}>
          <span onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>Home</span>
          {' / '}
          <span onClick={() => navigate('/catalog')} style={{ cursor: 'pointer' }}>Shop</span>
          {' / '}
          <span style={{ color: 'var(--ink)' }}>{product.name}</span>
        </div>

        <div className="product-detail">
          <div>
            {/* GALLERY PRINCIPALE - RIPRISTINATO IL LOGO INTERNO ORIGINALE CON I SUOI BORDI NATI */}
            <div className="gallery-main" style={{ position: 'relative', background: 'var(--paper-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '500px', overflow: 'hidden' }}>
              {gallery[activeImageIndex] ? (
                  <img
                      src={getFullUrl(gallery[activeImageIndex])}
                      alt={product.name}
                      key={gallery[activeImageIndex]} 
                      style={{ width: '100%', height: '100%', objectFit: 'contain', mixBlendMode: 'multiply', padding: '2rem' }}
                  />
              ) : (
                  <Bottle swatches={swatches} variant={variant} name={product.name} />
              )}

              {product.badge && (
                  <span className="badge gold" style={{ position: 'absolute', top: '1rem', right: '1rem', padding: '0.45rem 0.9rem', fontSize: '0.68rem', letterSpacing: '0.16em', textTransform: 'uppercase', borderRadius: 'var(--radius-pill)', background: 'var(--accent)', color: 'var(--paper)' }}>
                    {product.badge}
                  </span>
              )}
            </div>

            {/* MINIATURE DINAMICHE */}
            <div className="gallery-thumbs" style={{ display: 'flex', gap: '10px', marginTop: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              {gallery.map((img, i) => (
                  <div
                      key={`${id}-thumb-${i}`}
                      className={`gallery-thumb ${i === activeImageIndex ? 'active' : ''}`}
                      onClick={() => setActiveImageIndex(i)}
                      style={{
                        width: '80px',
                        height: '80px',
                        cursor: 'pointer',
                        border: i === activeImageIndex ? '2px solid var(--ink)' : '1px solid var(--border)',
                        padding: '5px',
                        background: '#fff',
                        transition: 'border 0.2s ease'
                      }}
                  >
                    <img
                        src={getFullUrl(img)}
                        alt={`Thumbnail ${i}`}
                        style={{ width: '100%', height: '100%', objectFit: 'contain', mixBlendMode: 'multiply' }}
                        onError={(e) => { e.target.parentElement.style.display = 'none'; }}
                    />
                  </div>
              ))}
            </div>
          </div>

          {/* INFO PRODOTTO */}
          <div className="detail-info">
            <div className="brand-tag">{product.brand} · {product.family}</div>
            <h1 className="italic">{product.name}</h1>

            <div className="stars">
              <span className="gold">{stars(Number(avg))}</span>
              <span>({reviews.length} recensioni · {Number(avg).toFixed(1)}/5)</span>
            </div>

            {(() => {
              const pp = priceFor(product);
              if (pp.isOnSale) {
                return (
                  <>
                    <div className="price-line price-line-discounted">
                      <span className="pd-original">€ {pp.originalPrice.toFixed(2)}</span>
                      <span className="pd-final">€ {pp.finalPrice.toFixed(2)}</span>
                      <span className="pd-badge">−{pp.discountPct}%</span>
                      <span style={{ fontSize: '0.85rem', color: 'var(--muted)', marginLeft: '0.6rem' }}> · {product.ml}ml</span>
                    </div>
                    <div className="pd-personal-banner">
                      <span className="eyebrow">Sconto personale</span>
                      <p>
                        L'AI ha scelto questo profumo per te in base al tuo profilo.
                        Risparmi <strong>€ {pp.savings.toFixed(2)}</strong> con il codice <strong>WELCOME15</strong>.
                      </p>
                    </div>
                  </>
                );
              }
              return (
                <div className="price-line">
                  € {Number(product.price).toFixed(2)}
                  <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}> · {product.ml}ml</span>
                </div>
              );
            })()}

            {/* === BADGE LIVE VIEWS IN STILE "DI TENDENZA" MINIMALE ED EDITORIALE === */}
            <div style={{ marginBottom: '1.5rem', marginTop: '0.5rem' }}>
              <span style={{ 
                display: 'inline-block',
                background: '#000000', 
                color: '#ffffff',
                fontWeight: 'bold',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                fontSize: '0.65rem',
                padding: '0.35rem 0.75rem',
                borderRadius: '2px'
              }}>
                Visualizzato {product.views || 0} { (product.views === 1) ? 'volta' : 'volte' } nelle ultime ore
              </span>
            </div>

            <p style={{ color: 'var(--ink-soft)', lineHeight: 1.6, marginBottom: '1rem' }}>
              {product.description}
            </p>

            <div className="detail-actions">
              {(() => {
                const pp = priceFor(product);
                const productForCart = pp.isOnSale
                  ? { ...product, price: pp.finalPrice, original_price: pp.originalPrice, on_sale: true, discount_pct: pp.discountPct }
                  : product;
                return (
                  <button className="btn btn-primary btn-lg" onClick={() => add(productForCart)} style={{ flex: 1 }}>
                    Aggiungi al carrello · € {pp.finalPrice.toFixed(2)}
                  </button>
                );
              })()}
              <button className="btn btn-outline btn-lg" aria-label="Wishlist">
                <IconHeart />
              </button>
            </div>

            <div className="refill-banner">
              <IconRefresh width={28} height={28} />
              <div className="copy">
                <strong>Sistema di refill</strong>
                <span>Risparmia il 30% sul ricambio · Riduci la plastica dell'80%</span>
              </div>
            </div>

            <div className="accordions mt-3">
              {product.notes && (
                  <Accordion title="Piramide olfattiva" defaultOpen={true}>
                    <div className="notes-pyramid" style={{ marginTop: 0, padding: '0.5rem 0' }}>
                      {product.notes.top && <div className="notes-row"><span className="label">Note di Testa</span><span>{product.notes.top.join(', ')}</span></div>}
                      {product.notes.heart && <div className="notes-row"><span className="label">Note di Cuore</span><span>{product.notes.heart.join(', ')}</span></div>}
                      {product.notes.base && <div className="notes-row"><span className="label">Note di Fondo</span><span>{product.notes.base.join(', ')}</span></div>}
                    </div>
                  </Accordion>
              )}

              <Accordion title="Come indossarlo">
                <p style={{ color: 'var(--ink-soft)', lineHeight: 1.6, fontSize: '0.92rem' }}>
                  Spruzza 1-2 colpi su polsi, collo e dietro le orecchie. Per una persistenza maggiore, applica su pelle idratata. Evita di sfregare i polsi: comprometterebbe l'evoluzione delle note.
                </p>
              </Accordion>

              <Accordion title="Ingredienti chiave">
                <p style={{ color: 'var(--ink-soft)', lineHeight: 1.6, fontSize: '0.92rem' }}>
                  Alcohol Denat., Parfum (Fragrance), Aqua, Limonene, Linalool, Citral, Geraniol. Materie prime selezionate certificate IFRA.
                </p>
              </Accordion>

              <Accordion title="Spedizione & resi">
                <p style={{ color: 'var(--ink-soft)', lineHeight: 1.6, fontSize: '0.92rem' }}>
                  Spedizioni gratuite oltre € 80 · Consegna 2-4 giorni lavorativi · Reso gratuito entro 30 giorni.
                </p>
              </Accordion>

              {insights && (
              <Accordion title="Sentiment clienti">
                <div style={{ padding: '0.5rem 0' }}>
                  
                  {/* Badge */}
                  {insights.badge && (
                    <div style={{
                      display: 'inline-block',
                      padding: '0.35rem 0.85rem',
                      borderRadius: 'var(--radius-pill)',
                      background: insights.badge.color === 'green' ? 'var(--sage)' : 'var(--accent)',
                      color: 'var(--paper)',
                      fontSize: '0.72rem',
                      letterSpacing: '0.14em',
                      textTransform: 'uppercase',
                      marginBottom: '1rem'
                    }}>
                      {insights.badge.label}
                    </div>
                  )}

                  {/* Barre sentiment */}
                  <div className="sentiment-bar">
                    <span className="lbl">Positivo</span>
                    <div className="track"><div className="fill pos" style={{ width: `${insights.positive_pct || 0}%` }} /></div>
                    <span className="val">{insights.positive_pct || 0}%</span>
                  </div>

                  {/* Pro */}
                  {insights.pros?.length > 0 && (
                    <div className="mt-2">
                      <div className="eyebrow mb-1">Punti di forza</div>
                      {insights.pros.map(p => (
                        <span key={p.keyword} className="tag">{p.keyword} ({p.count})</span>
                      ))}
                    </div>
                  )}

                  {/* Contro */}
                  {insights.cons?.length > 0 && (
                    <div className="mt-2">
                      <div className="eyebrow mb-1">Criticità</div>
                      {insights.cons.map(c => (
                        <span key={c.keyword} className="tag tag-dark">{c.keyword} ({c.count})</span>
                      ))}
                    </div>
                  )}

                </div>
              </Accordion>
            )}
            </div>

            <div className="mt-3">
              <span className="eyebrow">Tags · </span>
              {(product.tags || []).map(t => <span key={t} className="tag">{t}</span>)}
            </div>
          </div>
        </div>

        {/* SEZIONE RECYCLE */}
        <section className="recycle-banner">
          <div className="recycle-content">
            <div>
              <span className="eyebrow">Sentirsi bene riciclando</span>
              <h2 className="italic mt-2 mb-2">Il tuo flacone vive per sempre.</h2>
              <p style={{ color: 'var(--ink-soft)', lineHeight: 1.6, marginBottom: '1.5rem', maxWidth: '32em' }}>
                Riporta il flacone vuoto in boutique: lo puliamo, lo igienizziamo e lo riempiamo. Il refill costa il 30% in meno.
              </p>
              <button className="btn btn-outline">Scopri il programma <IconArrowRight /></button>
            </div>
            <div className="recycle-image">
              <IconLeaf width={64} height={64} />
              <div style={{ marginTop: '1rem', fontFamily: 'var(--font-display)', fontSize: '3rem', fontStyle: 'italic' }}>−80%</div>
              <div className="eyebrow">plastica risparmiata</div>
            </div>
          </div>
        </section>

        {/* RECENSIONI */}
        <div className="reviews">
          <div className="reviews-head">
            <div>
              <span className="eyebrow">La voce dei clienti</span>
              <h2 className="italic mt-1">Recensioni</h2>
            </div>
            {insights && (
              <div 
                onClick={() => navigate(`/sentiment?productId=${product.id}`)} 
                style={{ textAlign: 'right', cursor: 'pointer' }}
                className="group transition-all duration-200 select-none"
              >
                <div 
                  style={{ fontSize: '0.78rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)' }}
                  className="group-hover:text-black group-hover:font-semibold transition-all flex items-center justify-end gap-1"
                >
                  <span>AI Sentiment</span>
                  <svg 
                    xmlns="http://www.w3.org/2000/svg" 
                    fill="none" 
                    viewBox="0 0 24 24" 
                    strokeWidth={2.5} 
                    stroke="currentColor" 
                    className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition-transform"
                    style={{ width: '14px', height: '14px', display: 'inline-block' }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </div>
            <div 
              style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontStyle: 'italic' }}
              className="group-hover:text-black transition-colors"
            >
              {Math.round((insights.positive_pct || 0))}% positivo
            </div>
          </div>
        )}
          </div>

          {reviews.length === 0 && <div className="empty">Nessuna recensione disponibile.</div>}
          {reviews.map(r => (
              <div key={r.id} className="review">
                <div className="review-meta">
                  <span><strong>Cliente verificato</strong> · {r.date}</span>
                  <span className="stars">{stars(r.rating)}</span>
                </div>
                <div className="review-text">{r.text}</div>
              </div>
          ))}
        </div>

        {/* PRODOTTI SIMILI */}
        {similar.length > 0 && (
            <section className="section">
              <div className="divider-deco"><span>Si abbinano perfettamente</span></div>
              <div className="product-grid">
                {similar.slice(0, 4).map(p => (
                    <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
                ))}
              </div>
            </section>
        )}
      </div>
  );
}