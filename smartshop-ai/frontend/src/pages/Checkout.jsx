import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../components/CartContext.jsx';
import Bottle, { pickVariant } from '../components/Bottle.jsx';

export default function Checkout() {
  const navigate = useNavigate();
  const { items, subtotal, clear } = useCart();
  const [discount, setDiscount] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('credit_card');
  const [submitted, setSubmitted] = useState(false);
  const [orderNumber, setOrderNumber] = useState(null);

  const shipping = subtotal >= 80 ? 0 : 6.90;
  const discountAmount = subtotal * appliedDiscount;
  const total = Math.max(0, subtotal - discountAmount + shipping);

  const getFullUrl = (path) => {
    if (!path) return '';
    return path.startsWith('http') ? path : `http://localhost:4100${path}`;
  };

  const applyDiscount = () => {
    const codes = { 'NICHE10': 0.10, 'NUOVO15': 0.15, 'WELCOME20': 0.20 };
    if (codes[discount.toUpperCase()]) setAppliedDiscount(codes[discount.toUpperCase()]);
    else alert('Codice non valido. Prova: NICHE10, NUOVO15, WELCOME20');
  };

  const submit = (e) => {
    e?.preventDefault?.();
    setOrderNumber('SS-' + Math.floor(Math.random() * 900000 + 100000));
    setSubmitted(true);
    clear();
  };

  if (items.length === 0 && !submitted) {
    return (
        <div className="container section">
          <div className="empty">
            <span className="eyebrow">Carrello vuoto</span>
            <h2 className="italic mt-2 mb-2">Non c'è ancora nulla qui.</h2>
            <p className="text-muted">Esplora il catalogo e aggiungi qualcosa per procedere al checkout.</p>
            <button className="btn btn-primary mt-3" onClick={() => navigate('/catalog')}>Vai allo Shop</button>
          </div>
        </div>
    );
  }

  if (submitted) {
    return (
        <div className="container section text-center">
          <div className="checkout-success">
            <span className="eyebrow">Ordine confermato</span>
            <h1 className="italic mt-2">Grazie!</h1>
            <p className="lead text-muted mt-2 mb-3">
              Il tuo ordine <strong>{orderNumber}</strong> è stato registrato.<br/>
              Riceverai un'email con il dettaglio e il tracking.
            </p>
            <p className="text-muted mb-3" style={{ fontSize: '0.9rem' }}>
              <em>Demo MVP — nessun pagamento reale eseguito.</em>
            </p>
            <button className="btn btn-primary" onClick={() => navigate('/')}>Torna alla home</button>
          </div>
        </div>
    );
  }

  return (
      <div className="container">
        <div className="checkout-header">
          <span className="logo logo-brand" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>Essential <span className="logo-ai">AI</span></span>
        </div>

        <div className="checkout-grid">
          <div className="checkout-forms">
            <div className="checkout-section">
              <span className="eyebrow text-center" style={{ display: 'block', marginBottom: '0.85rem' }}>Express checkout</span>
              <div className="express-btns">
                <button className="express-btn shop-pay" onClick={submit}>shop <span className="bold">Pay</span></button>
                <button className="express-btn paypal" onClick={submit}>
                  <span style={{ color: '#003087', fontWeight: 700 }}>Pay</span><span style={{ color: '#0070ba', fontWeight: 700 }}>Pal</span>
                </button>
              </div>
              <div className="divider-deco mt-3" style={{ margin: '1.5rem 0' }}><span>oppure</span></div>
            </div>

            <form onSubmit={submit}>
              <div className="checkout-section">
                <h3>Contatto</h3>
                <div className="field-group"><input type="email" placeholder="Email o telefono" required /></div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                  <input type="checkbox" style={{ width: 'auto' }} /> Inviami email con news e offerte
                </label>
              </div>

              <div className="checkout-section">
                <h3>Spedizione</h3>
                <div className="field-group">
                  <select><option>Italia</option><option>Francia</option><option>Germania</option><option>Spagna</option></select>
                </div>
                <div className="grid-2">
                  <div className="field-group"><input type="text" placeholder="Nome" required /></div>
                  <div className="field-group"><input type="text" placeholder="Cognome" required /></div>
                </div>
                <div className="field-group"><input type="text" placeholder="Indirizzo" required /></div>
                <div className="field-group"><input type="text" placeholder="Appartamento, scala, ecc. (opzionale)" /></div>
                <div className="grid-3">
                  <div className="field-group"><input type="text" placeholder="Città" required /></div>
                  <div className="field-group"><input type="text" placeholder="Provincia" required /></div>
                  <div className="field-group"><input type="text" placeholder="CAP" required /></div>
                </div>
                <div className="field-group"><input type="tel" placeholder="Telefono (per consegna)" /></div>
              </div>

              <div className="checkout-section">
                <h3>Metodo di spedizione</h3>
                <div className="shipping-method">
                  {subtotal >= 80 ? (
                      <><span>Standard 2-4 giorni · <strong>Gratis</strong></span><span className="tag tag-accent">Incluso</span></>
                  ) : (<span className="text-muted">Inserisci l'indirizzo per vedere le opzioni</span>)}
                </div>
              </div>

              <div className="checkout-section">
                <h3>Pagamento</h3>
                <p className="text-muted mb-2" style={{ fontSize: '0.85rem' }}>Tutte le transazioni sono sicure e crittografate.</p>

                <div className="payment-options">
                  <label className={`payment-option ${paymentMethod === 'credit_card' ? 'active' : ''}`}>
                    <input type="radio" name="payment" value="credit_card" checked={paymentMethod === 'credit_card'} onChange={() => setPaymentMethod('credit_card')} />
                    <span>Carta di credito</span>
                    <span className="card-icons">
                    <span className="card-badge visa">VISA</span>
                    <span className="card-badge mc">MC</span>
                    <span className="card-badge amex">AMEX</span>
                  </span>
                  </label>

                  {paymentMethod === 'credit_card' && (
                      <div className="card-form">
                        <div className="field-group"><input type="text" placeholder="Numero carta" /></div>
                        <div className="grid-2">
                          <div className="field-group"><input type="text" placeholder="Scadenza (MM/AA)" /></div>
                          <div className="field-group"><input type="text" placeholder="CVV" /></div>
                        </div>
                        <div className="field-group"><input type="text" placeholder="Nome sulla carta" /></div>
                      </div>
                  )}

                  <label className={`payment-option ${paymentMethod === 'shop_pay' ? 'active' : ''}`}>
                    <input type="radio" name="payment" value="shop_pay" checked={paymentMethod === 'shop_pay'} onChange={() => setPaymentMethod('shop_pay')} />
                    <span>Shop Pay — pagalo in un colpo solo o in rate</span>
                    <span className="card-badge shop-pay-badge">shop</span>
                  </label>

                  <label className={`payment-option ${paymentMethod === 'paypal' ? 'active' : ''}`}>
                    <input type="radio" name="payment" value="paypal" checked={paymentMethod === 'paypal'} onChange={() => setPaymentMethod('paypal')} />
                    <span>PayPal</span>
                    <span className="card-badge paypal-badge">PayPal</span>
                  </label>

                  <label className={`payment-option ${paymentMethod === 'klarna' ? 'active' : ''}`}>
                    <input type="radio" name="payment" value="klarna" checked={paymentMethod === 'klarna'} onChange={() => setPaymentMethod('klarna')} />
                    <span>Klarna — paga in 3 rate</span>
                    <span className="card-badge klarna-badge">Klarna</span>
                  </label>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-lg btn-block mt-3" style={{ padding: '1.1rem' }}>
                Paga ora · € {total.toFixed(2)}
              </button>

              <p className="text-muted text-center mt-2" style={{ fontSize: '0.78rem' }}>
                Demo MVP — nessun pagamento reale verrà processato.
              </p>
            </form>
          </div>

          <div className="checkout-summary">
            <div className="summary-items">
              {items.map(({ product, qty }) => (
                  <div key={product.id} className="summary-item">

                    <div className="summary-img" style={{ position: 'relative', width: '64px', height: '64px', background: 'var(--paper-dark)', padding: '5px', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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

                    <div className="summary-info">
                      <div className="italic" style={{ fontFamily: 'var(--font-display)' }}>{product.name}</div>
                      <div className="text-muted" style={{ fontSize: '0.78rem' }}>{product.brand} · {product.ml}ml</div>
                    </div>

                    <div className="summary-price" style={{ textAlign: 'right' }}>
                      {qty > 1 && (
                          <div className="text-muted" style={{ fontSize: '0.75rem', marginBottom: '2px', letterSpacing: '0.05em' }}>
                            {qty} x € {Number(product.price).toFixed(2)}
                          </div>
                      )}
                      <strong style={{ fontWeight: '500' }}>€ {(product.price * qty).toFixed(2)}</strong>
                    </div>

                  </div>
              ))}
            </div>

            <div className="summary-discount">
              <input type="text" placeholder="Codice sconto o gift card" value={discount} onChange={e => setDiscount(e.target.value)} />
              <button type="button" className="btn btn-outline btn-sm" onClick={applyDiscount}>Applica</button>
            </div>

            <div className="summary-rows">
              <div className="cart-row"><span>Subtotale</span><span>€ {subtotal.toFixed(2)}</span></div>
              {appliedDiscount > 0 && (
                  <div className="cart-row" style={{ color: 'var(--accent-deep)' }}>
                    <span>Sconto ({Math.round(appliedDiscount * 100)}%)</span>
                    <span>− € {discountAmount.toFixed(2)}</span>
                  </div>
              )}
              <div className="cart-row">
                <span>Spedizione {shipping === 0 && <em style={{ fontSize: '0.78rem', color: 'var(--accent-deep)' }}>· Gratis</em>}</span>
                <span>{shipping === 0 ? '— ' : `€ ${shipping.toFixed(2)}`}</span>
              </div>
            </div>

            <div className="summary-total">
              <span>Totale</span>
              <strong>EUR € {total.toFixed(2)}</strong>
            </div>

            <div className="summary-perks mt-3">
              <p className="text-muted" style={{ fontSize: '0.82rem' }}>
                <strong>Spedizione gratuita</strong> oltre € 80<br/>
                <strong>3 campioncini omaggio</strong> inclusi<br/>
                <strong>Reso gratuito</strong> entro 30 giorni
              </p>
            </div>
          </div>
        </div>
      </div>
  );
}
