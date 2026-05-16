import { useNavigate } from 'react-router-dom';
import { useCart } from './CartContext.jsx';
import Bottle, { pickVariant } from './Bottle.jsx';
import { IconClose } from './Icons.jsx';

export default function CartDrawer() {
  const navigate = useNavigate();
  const { items, subtotal, count, drawerOpen, closeDrawer, remove, updateQty } = useCart();

  if (!drawerOpen) return null;

  const getFullUrl = (path) => {
    if (!path) return '';
    return path.startsWith('http') ? path : `http://localhost:4100${path}`;
  };

  return (
      <>
        <div className="cart-overlay" onClick={closeDrawer} />
        <aside className="cart-drawer" role="dialog" aria-label="Carrello">
          <div className="cart-drawer-header">
            <div>
              <span className="eyebrow">Carrello</span>
              <div className="italic" style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem' }}>
                {count} {count === 1 ? 'articolo' : 'articoli'}
              </div>
            </div>
            <button className="chat-close" onClick={closeDrawer} aria-label="Chiudi" style={{ color: 'var(--ink)' }}>
              <IconClose />
            </button>
          </div>

          {items.length === 0 ? (
              <div className="cart-empty">
                <span className="eyebrow">Vuoto</span>
                <h3 className="italic mt-2 mb-2">Nessuna fragranza nel carrello</h3>
                <p className="text-muted" style={{ fontSize: '0.9rem' }}>Esplora il catalogo per scoprire le 15 fragranze artigianali.</p>
                <button className="btn btn-primary mt-3" onClick={() => { closeDrawer(); navigate('/catalog'); }}>
                  Vai allo Shop
                </button>
              </div>
          ) : (
              <>
                <div className="cart-items">
                  {items.map(({ product, qty }) => (
                      <div key={product.id} className="cart-item">

                        {/* FOTO REALE DEL PRODOTTO CON FALLBACK */}
                        <div className="cart-item-img" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '5px' }}>
                          {product.imageUrl ? (
                              <img
                                  src={getFullUrl(product.imageUrl)}
                                  alt={product.name}
                                  style={{ width: '100%', height: '100%', objectFit: 'contain', mixBlendMode: 'multiply' }}
                              />
                          ) : (
                              <Bottle swatches={product.swatches} variant={pickVariant(product.category, product.subcategory, product.badge)} name={product.name} />
                          )}
                        </div>

                        <div className="cart-item-info">
                          <div className="cart-item-brand">{product.brand}</div>
                          <div className="cart-item-name italic">{product.name}</div>
                          <div className="cart-item-meta">{product.ml}ml · {product.subcategory}</div>
                          <div className="cart-item-actions">
                            <div className="qty-stepper">
                              <button onClick={() => updateQty(product.id, qty - 1)} disabled={qty <= 1}>−</button>
                              <span>{qty}</span>
                              <button onClick={() => updateQty(product.id, qty + 1)}>+</button>
                            </div>
                            <button className="cart-remove" onClick={() => remove(product.id)}>Rimuovi</button>
                          </div>
                        </div>
                        <div className="cart-item-price">€ {(product.price * qty).toFixed(2)}</div>
                      </div>
                  ))}
                </div>

                <div className="cart-drawer-footer">
                  <div className="cart-row">
                    <span>Subtotale</span>
                    <strong>€ {subtotal.toFixed(2)}</strong>
                  </div>
                  <div className="cart-row text-muted" style={{ fontSize: '0.85rem' }}>
                    <span>Spedizione</span>
                    <span>{subtotal >= 80 ? 'Gratis' : 'Calcolata al checkout'}</span>
                  </div>
                  <button className="btn btn-primary btn-lg btn-block mt-2" onClick={() => { closeDrawer(); navigate('/checkout'); }}>
                    Procedi al checkout · € {subtotal.toFixed(2)}
                  </button>
                  <button className="btn btn-outline btn-block mt-1" onClick={closeDrawer}>
                    Continua a esplorare
                  </button>
                  <p className="text-muted text-center mt-2" style={{ fontSize: '0.78rem' }}>
                    Spedizione gratuita oltre € 80 · Campioncini omaggio inclusi
                  </p>
                </div>
              </>
          )}
        </aside>
      </>
  );
}
