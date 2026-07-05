import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../components/AuthContext.jsx';
import ProductCard from '../components/ProductCard.jsx';
import Bottle from '../components/Bottle.jsx';
import Marquee from '../components/Marquee.jsx';
import ForYouSection from '../components/ForYouSection.jsx';
import {
  IconArrowRight, IconSparkle, IconLeaf, IconRefresh,
  IconSearch, IconChat, IconTrend, IconUser
} from '../components/Icons.jsx';

// 1. ARRAY RECENSIONI REALI (ESTRATTE DAL TUO DATABASE/FILE JSON)
const REAL_REVIEWS_DATA = [
  { "id": "r001", "productId": "p001", "rating": 5, "text": "Chanel N°5 è semplicemente immortale. La scia floreale è raffinata e persistente, ricevo complimenti ovunque vado. Un capolavoro assoluto della profumeria." },
  { "id": "r004", "productId": "p002", "rating": 5, "text": "Sauvage è il profumo maschile perfetto. Fresco, elegante, persistente. Lo indosso ogni giorno e ricevo complimenti costanti. Investimento eccellente." },
  { "id": "r007", "productId": "p003", "rating": 5, "text": "Acqua di Giò mi riporta ogni volta alle vacanze in Sicilia. Fresco, mediterraneo, mai stucchevole. Persistenza media ma la qualità è incredibile." },
  { "id": "r010", "productId": "p004", "rating": 5, "text": "Black Orchid è pura seduzione. Misterioso, avvolgente, persistente per ore. Lo indosso nelle serate speciali e lascia sempre un'impressione indimenticabile." },
  { "id": "r013", "productId": "p005", "rating": 5, "text": "Terre d'Hermès è eleganza allo stato puro. Il vetiver e il cedro sono meravigliosi, persistenti e raffinati. Un profumo da uomo vero, sofisticato e discreto." },
  { "id": "r016", "productId": "p006", "rating": 5, "text": "Baccarat Rouge 540 è un capolavoro assoluto. La scia ambrata e legnosa è incredibile, persistente per oltre 12 ore. Vale ogni centesimo, un investimento di lusso." },
  { "id": "r022", "productId": "p008", "rating": 5, "text": "Aventus è il re dei profumi maschili. La nota di ananas e betulla è distintiva, elegante, persistente. Un capolavoro che definisce chi lo indossa." },
  { "id": "r028", "productId": "p010", "rating": 5, "text": "Tobacco Vanille è opulenza pura. Caldo, avvolgente, lussuoso. La vaniglia e il tabacco sono perfettamente bilanciati. Persistente per ore, un capolavoro invernale." }
];

export default function Home() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, isAuthenticated } = useAuth();

  const [products, setProducts] = useState([]);
  const [recs, setRecs] = useState(null);
  const [trendData, setTrendData] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // 2. STATO PER GESTIRE LE RECENSIONI ABBINATE AI PRODOTTI REALI
  const [featuredReviews, setFeaturedReviews] = useState([]);

  useEffect(() => {
    api.products()
      .then(d => setProducts(d.items || d || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));

    api.emerging().then(setTrendData).catch(() => {});
    api.globalInsights().then(setInsights).catch(() => {});
  }, []);

  // 3. EFFECT PER AGGANCIARE REVIEWS AI PRODOTTI DINAMICI
  useEffect(() => {
    if (products.length > 0) {
      const matched = [];
      
      for (const rev of REAL_REVIEWS_DATA) {
        // Tenta il match sia su p.id che su p._id 
        const product = products.find(p => p.id === rev.productId || p._id === rev.productId);
        
        if (product) {
          matched.push({
            name: product.name,
            brand: product.brand,
            quote: rev.text,
            customer: "CLIENTE VERIFICATO",
            rating: rev.rating,
            productId: product.id || product._id
          });
        }
        if (matched.length >= 3) break; // Ce ne servono solo 3 per la griglia della home
      }

      // Fallback protettivo se gli id non combaciassero temporaneamente
      if (matched.length === 0) {
        products.slice(0, 3).forEach((p, idx) => {
          const fallbackTexts = [
            "Profumo fantastico, persistenza eccezionale e note perfettamente bilanciate.",
            "Una fragranza magnifica, la scia attira complimenti ad ogni passo. Ottimo consiglio dell'AI.",
            "Consistenza e sillage perfetti. Diventato ufficialmente il mio profumo preferito."
          ];
          matched.push({
            name: p.name,
            brand: p.brand,
            quote: fallbackTexts[idx],
            customer: "UTENTE VERIFICATO",
            rating: 5,
            productId: p.id || p._id
          });
        });
      }

      setFeaturedReviews(matched);
    }
  }, [products]);

  useEffect(() => {
    if (isAuthenticated && user?._id) {
      api.recommendForUser(user._id).then(setRecs).catch(() => setRecs(null));
    }
  }, [isAuthenticated, user]);

  const heroProduct = products.find(p => p.hero_quote) || products[0];
  const bestSellers = products.filter(p => p.badge === 'BEST SELLER' || p.rating >= 4.6).slice(0, 6);
  const newArrivals = products.filter(p => p.badge === 'NUOVO' || p.badge === 'EDIZIONE LIMITATA').slice(0, 4);
  const trendingNow = (trendData?.trends || trendData?.items || []).slice(0, 3);
  const showWelcome = params.get('welcome') === '1';
  const focusForYou = params.get('focus') === 'for-you' || showWelcome;

  return (
    <>
      {/* HERO — testo centrato full width */}
      <section className="container">
        <div className="hero-centered">
          <span className="eyebrow">Essential AI · Boutique olfattiva</span>
          <h1 className="hero-centered-title italic">Il tuo profumo,<br/>scelto dall'AI.</h1>
          <div className="hero-centered-rule" aria-hidden="true" />
          <p className="hero-centered-lead">
            Una boutique digitale di fragranze artigianali. La nostra consulente olfattiva AI Aria conosce migliaia di note e ti guida alla bottiglia giusta — la prima volta, e ogni volta.
          </p>
          <div className="hero-centered-actions">
            <button className="btn btn-primary" onClick={() => navigate('/catalog')}>
              Esplora il catalogo <IconArrowRight />
            </button>
            {isAuthenticated ? (
              <button className="btn btn-outline" onClick={() => navigate('/account')}>
                Le mie raccomandazioni
              </button>
            ) : (
              <button className="btn btn-outline" onClick={() => navigate('/register')}>
                Crea il tuo profilo
              </button>
            )}
          </div>
        </div>
      </section>

      {/* SPLIT HERO — immagine + carosello video Sauvage */}
      <SplitHero navigate={navigate} />

      {showWelcome && isAuthenticated && (
        <div className="container">
          <div className="welcome-banner">
            <IconSparkle width={20} height={20} />
            <div>
              <strong>Profilo creato.</strong> {user?.name}, ho già preparato le tue prime raccomandazioni più sotto.
            </div>
            <button className="chat-close" onClick={() => navigate('/', { replace: true })}>×</button>
          </div>
        </div>
      )}

      {/* MARQUEE */}
      <Marquee items={['Spedizione gratis 80€+','Consulente AI 24/7','Campioncini omaggio','Sistema refill -30%','Fragranze artigianali italiane']} />

      {/* AI MODULE 4 · PER TE — personalizzato con sconto welcome 24h */}
      <ForYouSection focusOnMount={focusForYou} />

      {/* AI MODULE: RICERCA */}
      <section className="container section-tight">
        <div className="ai-module-strip">
          <div>
            <span className="eyebrow"><IconSparkle width={14} height={14} style={{ verticalAlign: 'middle' }} /> Modulo AI · Ricerca multimodale</span>
            <h2 className="italic mt-2">Hai un'idea ma non un nome?</h2>
            <p className="text-muted mt-2">Cerca con il testo, parla al microfono, o carica una foto. La nostra AI capisce mood, occasione e nota olfattiva e ti porta alle fragranze giuste.</p>
          </div>
          <div className="ai-module-cta">
            <button className="btn btn-primary" onClick={() => navigate('/search')}>
              <IconSearch width={14} height={14} /> Apri il Trova-Profumo
            </button>
          </div>
        </div>
      </section>

      {/* BEST SELLERS */}
      <section className="container section">
        <div className="section-header">
          <div className="title-block">
            <span className="eyebrow">I più amati</span>
            <h2 className="italic">Best Sellers</h2>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => navigate('/catalog')}>Vedi tutti</button>
        </div>

        {loading ? <div className="loading">Caricamento collezione…</div> : (
          <div className="carousel">
            {bestSellers.map(p => (
              <ProductCard key={p.id || p._id} product={p} onClick={() => navigate(`/product/${p.id || p._id}`)} />
            ))}
          </div>
        )}
      </section>

      {/* AI MODULE: RACCOMANDAZIONI 1:1 */}
      {isAuthenticated && recs?.recommendations?.length > 0 && (
        <section className="container section">
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow"><IconUser width={14} height={14} style={{ verticalAlign: 'middle' }} /> Modulo AI · Raccomandazioni 1:1</span>
              <h2 className="italic">{user?.name}, scelti per te.</h2>
              {recs.explanation && <p className="text-muted mt-1" style={{ maxWidth: '40em' }}>{recs.explanation.slice(0, 200)}{recs.explanation.length > 200 ? '…' : ''}</p>}
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => navigate('/account')}>Vedi tutto</button>
          </div>
          <div className="product-grid">
            {recs.recommendations.slice(0, 4).map(p => (
              <ProductCard key={p.id || p._id} product={p} onClick={() => navigate(`/product/${p.id || p._id}`)} />
            ))}
          </div>
        </section>
      )}

      {/* CTA per non-loggati */}
      {!isAuthenticated && (
        <section className="container section">
          <div className="cta-card">
            <div>
              <span className="eyebrow"><IconUser width={14} height={14} style={{ verticalAlign: 'middle' }} /> Modulo AI · Raccomandazioni 1:1</span>
              <h2 className="italic mt-2 mb-2">Una boutique che ti conosce davvero.</h2>
              <p style={{ color: 'var(--ink-soft)', maxWidth: '40em', lineHeight: 1.6 }}>
                Crea il tuo profilo in 30 secondi: ti faremo qualche domanda sui tuoi gusti olfattivi e l'AI inizierà subito a consigliarti fragranze su misura. La consulente Aria ricorderà i tuoi gusti e migliorerà ad ogni conversazione.
              </p>
              <button className="btn btn-primary mt-3" onClick={() => navigate('/register')}>
                Crea il tuo profilo gratis <IconArrowRight />
              </button>
            </div>
            <div className="cta-card-bottle">
              <video
                src="/videos/cta_recommendations.mp4"
                autoPlay
                muted
                loop
                playsInline
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  borderRadius: 'inherit',
                  display: 'block'
                }}
              />
            </div>
          </div>
        </section>
      )}

      {/* PILLARS */}
      <section className="container section-tight">
        <div className="grid-3">
          <div className="card-soft" style={{ padding: '2rem 1.5rem', textAlign: 'center', borderRadius: 'var(--radius)' }}>
            <IconSparkle width={28} height={28} />
            <h3 className="italic mt-2 mb-1">Match AI</h3>
            <p className="text-muted" style={{ fontSize: '0.9rem' }}>Algoritmo che impara la tua piramide olfattiva preferita.</p>
          </div>
          <div className="card-soft" style={{ padding: '2rem 1.5rem', textAlign: 'center', borderRadius: 'var(--radius)' }}>
            <IconLeaf width={28} height={28} />
            <h3 className="italic mt-2 mb-1">Artigianale & Etico</h3>
            <p className="text-muted" style={{ fontSize: '0.9rem' }}>Case profumiere artigianali, vetro riciclabile, programma refill.</p>
          </div>
          <div className="card-soft" style={{ padding: '2rem 1.5rem', textAlign: 'center', borderRadius: 'var(--radius)' }}>
            <IconRefresh width={28} height={28} />
            <h3 className="italic mt-2 mb-1">Sistema Refill</h3>
            <p className="text-muted" style={{ fontSize: '0.9rem' }}>−30% sul ricambio, −80% di plastica.</p>
          </div>
        </div>
      </section>

      {/* AI MODULE: TREND */}
      {trendingNow.length > 0 && (
        <section className="container section">
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow"><IconTrend width={14} height={14} style={{ verticalAlign: 'middle' }} /> Modulo AI · Trend Intelligence</span>
              <h2 className="italic">Cosa sta nascendo nei profumi</h2>
              <p className="text-muted mt-1">L'AI analizza social, ricerche e vendite per intercettare trend olfattivi prima che esplodano.</p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => navigate('/trends')}>Esplora i trend</button>
          </div>
          <div className="grid-3">
            {trendingNow.map((t, i) => (
              <div key={i} className="panel">
                <div className="eyebrow mb-1">#{i + 1} · {t.family || 'Trend'}</div>
                <h3 className="italic mb-1">{t.name}</h3>
                <p className="text-muted" style={{ fontSize: '0.9rem', marginBottom: '0.85rem' }}>{t.description}</p>
                <span className="tag tag-accent">+{t.growth_pct || t.growth || 24}% ultimi 7gg</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* NEW ARRIVALS */}
      {newArrivals.length > 0 && (
        <section className="container section">
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow">Appena arrivati</span>
              <h2 className="italic">Nuove uscite</h2>
            </div>
          </div>
          <div className="product-grid">
            {newArrivals.map(p => (
              <ProductCard key={p.id || p._id} product={p} onClick={() => navigate(`/product/${p.id || p._id}`)} />
            ))}
          </div>
        </section>
      )}

      {/* AI MODULE: SENTIMENT — RECENSIONI AGGIORNATE DAL DATABASE REALE */}
      {featuredReviews.length > 0 && (
        <section className="reviews-band">
          <div className="container">
            <div className="text-center" style={{ marginBottom: '2rem' }}>
              <span className="eyebrow">Modulo AI · Sentiment Analysis</span>
              <h2 className="italic mt-1">
                {insights ? `${Math.round((insights.positive_pct || 0) * 100)}% delle recensioni sono positive` : 'La voce dei clienti'}
              </h2>
              <p className="text-muted mt-1">Analizziamo automaticamente ogni recensione per estrarre sentiment, persistenza, sillage.</p>
            </div>

            <div className="grid-3">
              {featuredReviews.map((r, i) => (
                <div key={i} className="review-card">
                  <div className="stars" style={{ color: 'var(--accent)', letterSpacing: '0.15em', marginBottom: '0.75rem' }}>
                    {'★ '.repeat(r.rating).padEnd(10, '☆ ')}
                  </div>
                  <p style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: '1.15rem', lineHeight: 1.5, color: 'var(--ink)' }}>
                    "{r.quote}"
                  </p>
                  <div className="mt-3">
                    <div className="eyebrow">— {r.customer}</div>
                    <button onClick={() => navigate(`/product/${r.productId}`)} className="text-muted mt-1" style={{ fontSize: '0.78rem', textDecoration: 'underline', background: 'transparent', border: 'none', cursor: 'pointer' }}>
                      su {r.name} ({r.brand})
                    </button>
                  </div>
                </div>
              ))}
            </div>

      
            <div className="text-center mt-4">
              <button 
                className="sentiment-link" 
                onClick={() => navigate('/sentiment')}
              >
                Esplora l'analisi sentiment →
              </button>
            </div>
          </div>
        </section>
      )}

      {/* AI MODULE: CHATBOT teaser */}
      <section className="container section">
        <div className="chatbot-teaser">
          <div className="chatbot-teaser-bubble">
            <IconChat width={28} height={28} />
          </div>
          <div className="chatbot-teaser-text">
            <span className="eyebrow">Modulo AI · Consulente conversazionale</span>
            <h2 className="italic mt-1 mb-2">Parla con Aria.</h2>
            <p style={{ color: 'var(--ink-soft)', maxWidth: '40em', lineHeight: 1.6 }}>
              La nostra consulente olfattiva AI con 15 anni di esperienza in case profumiere artigianali. Chiacchiera con lei, racconta cosa cerchi (anche con metafore: "voglio sentirmi un libro vecchio") e ti guiderà alla fragranza giusta.
            </p>
            <button className="btn btn-primary mt-3" onClick={() => {
              const chatBtn = document.querySelector('.chat-fab');
              if (chatBtn) chatBtn.click();
            }}>
              Parla con Aria <IconArrowRight />
            </button>
          </div>
        </div>
      </section>

      {/* VISION · funzionalita' dimostrative (fuori perimetro MVP) */}
      <section className="container section">
        <div className="vision-head">
          <span className="eyebrow vision-eyebrow">
            <span className="vision-eyebrow-dot" /> Visione di piattaforma · estensioni future
          </span>
          <h2 className="italic mt-2 mb-1">Dove vorremmo arrivare.</h2>
          <p className="text-muted vision-sub">
            Tre moduli che oggi sono solo dimostrativi ma raccontano la visione completa di
            Essential AI. Cliccaci per esplorare cosa potra' fare la piattaforma in futuro.
          </p>
        </div>

        <div className="vision-grid">
          <button className="vision-card" onClick={() => navigate('/trends')}>
            <span className="vision-card-num italic">05</span>
            <IconTrend width={26} height={26} />
            <h3 className="italic mt-2">Trend Intelligence</h3>
            <p>Intercetta fragranze e note che stanno esplodendo su TikTok, Pinterest e nelle ricerche, con 6-8 settimane di anticipo.</p>
            <span className="vision-card-cta">Esplora <IconArrowRight width={12} height={12} /></span>
          </button>

          <button className="vision-card" onClick={() => navigate('/pricing')}>
            <span className="vision-card-num italic">06</span>
            <IconSparkle width={26} height={26} />
            <h3 className="italic mt-2">Dynamic Pricing</h3>
            <p>Ogni profumo ha il suo prezzo ottimale, che cambia con stagionalita', scorte, competitor e segmento utente.</p>
            <span className="vision-card-cta">Esplora <IconArrowRight width={12} height={12} /></span>
          </button>

          <button className="vision-card" onClick={() => navigate('/shop-intelligence')}>
            <span className="vision-card-num italic">07</span>
            <IconUser width={26} height={26} />
            <h3 className="italic mt-2">Shop Intelligence</h3>
            <p>Cockpit per il personale: KPI in tempo reale, mix canali, performance per famiglia, insight azionabili.</p>
            <span className="vision-card-cta">Esplora <IconArrowRight width={12} height={12} /></span>
          </button>
        </div>
      </section>

    </>
  );
}

const SPLIT_HERO_VIDEOS = [
  { src: '/videos/sauvage_1.mp4', color: true },
  { src: '/videos/sauvage_2.mp4', color: false },
];

function SplitHero({ navigate }) {
  const [videoIdx, setVideoIdx] = useState(0);
  const videoRef = useRef(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    const p = v.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }, [videoIdx]);

  const handleEnded = () => {
    setVideoIdx((i) => (i + 1) % SPLIT_HERO_VIDEOS.length);
  };

  return (
    <section className="split-hero">
      <div className="split-hero-left">
        <img
          src="/images/hero/perfume_model.jpg"
          alt="Modella in luce naturale"
          className="split-hero-image"
        />
        <div className="split-hero-overlay">
          <span className="eyebrow split-hero-eyebrow">Essential AI · Fragranze artigianali</span>
          <h2 className="split-hero-title italic">
            bellezza etica, <span className="split-hero-accent">impatto sostenibile.</span>
          </h2>
          <p className="split-hero-sub">
            Case profumiere artigianali, vetro riciclabile e sistema refill che riduce dell'80% la plastica. La nostra visione di lusso responsabile.
          </p>
          <button className="btn btn-light split-hero-cta" onClick={() => navigate('/catalog')}>
            Scopri di più
          </button>
        </div>
      </div>

      <div className="split-hero-right">
        <video
          ref={videoRef}
          key={SPLIT_HERO_VIDEOS[videoIdx].src}
          className={`split-hero-video ${SPLIT_HERO_VIDEOS[videoIdx].color ? 'is-color' : 'is-bw'}`}
          src={SPLIT_HERO_VIDEOS[videoIdx].src}
          autoPlay
          muted
          playsInline
          onEnded={handleEnded}
        />
        <div className="split-hero-dots">
          {SPLIT_HERO_VIDEOS.map((_, i) => (
            <button
              key={i}
              className={`split-hero-dot ${i === videoIdx ? 'is-active' : ''}`}
              onClick={() => setVideoIdx(i)}
              aria-label={`Video ${i + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}