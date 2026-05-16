import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../components/AuthContext.jsx';
import ProductCard from '../components/ProductCard.jsx';
import Bottle from '../components/Bottle.jsx';
import Marquee from '../components/Marquee.jsx';
import {
  IconArrowRight, IconSparkle, IconLeaf, IconRefresh,
  IconSearch, IconChat, IconTrend, IconUser
} from '../components/Icons.jsx';

export default function Home() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, isAuthenticated } = useAuth();

  const [products, setProducts] = useState([]);
  const [recs, setRecs] = useState(null);
  const [trendData, setTrendData] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.products()
      .then(d => setProducts(d.items || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));

    api.emerging().then(setTrendData).catch(() => {});
    api.globalInsights().then(setInsights).catch(() => {});
  }, []);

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

  const featuredReviews = products
    .filter(p => p.hero_quote)
    .slice(0, 3)
    .map(p => ({ name: p.name, brand: p.brand, quote: p.hero_quote, productId: p.id, swatches: p.swatches }));

  return (
    <>
      {/* HERO */}
      <section className="container">
        <div className="hero">
          <div className="hero-text">
            <span className="eyebrow">SmartShop · Profumeria niche</span>
            <h1>Il tuo profumo,<br/>scelto dall'AI.</h1>
            <p className="lead">
              Una boutique digitale di fragranze artigianali. La nostra consulente olfattiva AI Aria conosce migliaia di note e ti guida alla bottiglia giusta — la prima volta, e ogni volta.
            </p>
            <div className="actions">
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

            {heroProduct?.hero_quote && (
              <blockquote className="hero-quote">
                <div className="stars">★ ★ ★ ★ ★</div>
                "{heroProduct.hero_quote.split(' — ')[0]}"
                <cite>— {heroProduct.hero_quote.split(' — ')[1] || 'CLIENTE VERIFICATA'}</cite>
              </blockquote>
            )}
          </div>

          <div className="hero-image">
            <span className="hero-image-tag">{heroProduct?.brand || 'Best Seller'}</span>
            <img
                src="http://localhost:4100/images/chanel/angle4.jpg"
                alt="Chanel N°5"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  mixBlendMode: 'multiply'
                }}
            />
          </div>
        </div>
      </section>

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
      <Marquee items={['Spedizione gratis 80€+','Consulente AI 24/7','Campioncini omaggio','Sistema refill -30%','Profumeria niche italiana']} />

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
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>
        )}
      </section>

      {/* AI MODULE: RACCOMANDAZIONI 1:1 (loggati) */}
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
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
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
              <img
                  src="http://localhost:4100/images/sauvage/sauvage_dior.jpg"
                  alt="Sauvage Dior"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    mixBlendMode: 'multiply'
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
            <h3 className="italic mt-2 mb-1">Niche & Etico</h3>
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
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
            ))}
          </div>
        </section>
      )}

      {/* AI MODULE: SENTIMENT — voce dei clienti */}
      {featuredReviews.length > 0 && (
        <section className="reviews-band">
          <div className="container">
            <div className="text-center" style={{ marginBottom: '2rem' }}>
              <span className="eyebrow">Modulo AI · Sentiment Analysis</span>
              <h2 className="italic mt-1">{insights ? `${Math.round((insights.positive_pct || 0))}% delle recensioni sono positive` : 'La voce dei clienti'}</h2>
              <p className="text-muted mt-1">Analizziamo automaticamente ogni recensione per estrarre sentiment, persistenza, sillage.</p>
            </div>

            <div className="grid-3">
              {featuredReviews.map((r, i) => (
                <div key={i} className="review-card">
                  <div className="stars" style={{ color: 'var(--accent)', letterSpacing: '0.15em', marginBottom: '0.75rem' }}>★ ★ ★ ★ ★</div>
                  <p style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: '1.15rem', lineHeight: 1.5, color: 'var(--ink)' }}>
                    "{r.quote.split(' — ')[0]}"
                  </p>
                  <div className="mt-3">
                    <div className="eyebrow">— {r.quote.split(' — ')[1] || 'CLIENTE'}</div>
                    <button onClick={() => navigate(`/product/${r.productId}`)} className="text-muted mt-1" style={{ fontSize: '0.78rem', textDecoration: 'underline', background: 'transparent' }}>
                      su {r.name}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-center mt-4">
              <button className="btn btn-outline btn-sm" onClick={() => navigate('/sentiment')}>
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

      {/* AI MODULE: MARKETING */}
      {isAuthenticated && (
        <section className="container section-tight">
          <div className="ai-module-strip" style={{ background: 'var(--ink)', color: 'var(--paper)' }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--muted-soft)' }}>Modulo AI · Marketing 1:1</span>
              <h2 className="italic mt-2" style={{ color: 'var(--paper)' }}>Email pensate solo per te.</h2>
              <p style={{ color: 'var(--muted-soft)', marginTop: '0.75rem' }}>Il prossimo email che ti mandiamo è scritto da un'AI in base ai tuoi gusti reali. Niente newsletter generiche.</p>
            </div>
            <div className="ai-module-cta">
              <button className="btn btn-outline" style={{ borderColor: 'var(--paper)', color: 'var(--paper)' }} onClick={() => navigate('/marketing')}>
                Vedi un esempio
              </button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
