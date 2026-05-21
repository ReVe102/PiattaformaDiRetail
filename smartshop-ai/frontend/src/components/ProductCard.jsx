import Bottle, { pickVariant } from './Bottle.jsx';
import { useCart } from './CartContext.jsx';
import { useDiscounts } from './DiscountContext.jsx';

/**
 * ProductCard – stile editoriale: immagine flacone, swatches, prezzo, pulsante pill.
 * Se l'utente ha uno sconto personale attivo per questo prodotto (Modulo 4),
 * la card mostra prezzo barrato → prezzo scontato e un badge "-15%".
 */
export default function ProductCard({ product, onClick }) {
    const { add } = useCart();
    const { priceFor } = useDiscounts();
    const personalPrice = priceFor(product);

    // DETERMINAZIONE SORGENTE IMMAGINE
    const imageSource = product.imageUrl
        ? (product.imageUrl.startsWith('http')
            ? product.imageUrl
            : `http://localhost:4100${product.imageUrl}`)
        : null;

    const swatches = product.swatches || ['#1a1a1a', '#8b6f47', '#d4a574'];
    const bottleVariant = pickVariant(product.category, product.subcategory, product.badge);

    const priceLabel = personalPrice.isOnSale
        ? `€ ${personalPrice.finalPrice.toFixed(2)}`
        : `€ ${Number(product.price).toFixed(2)}`;

    const badgeClass = (() => {
        if (!product.badge) return null;
        if (product.badge.includes('LIMIT')) return 'dark';
        if (product.badge.includes('AWARD')) return 'gold';
        return '';
    })();

    const handleAdd = (e) => {
        e.stopPropagation();
        // Se l'utente ha uno sconto personale, il prodotto va nel carrello
        // al prezzo gia' scontato.
        const productForCart = personalPrice.isOnSale
            ? { ...product, price: personalPrice.finalPrice, original_price: personalPrice.originalPrice, on_sale: true, discount_pct: personalPrice.discountPct }
            : product;
        add(productForCart);
    };

    return (
        <div className={`product-card ${personalPrice.isOnSale ? 'has-personal-discount' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined}>
            {/* BADGE STATICI A SINISTRA */}
            {product.badge && (
                <span className={`badge ${badgeClass || ''}`}>{product.badge}</span>
            )}

            {/* BADGE SCONTO PERSONALE (in alto a destra) — modulo 4 */}
            {personalPrice.isOnSale && (
                <span className="badge badge-personal-sale">
                    −{personalPrice.discountPct}% per te
                </span>
            )}

            {product.avg_rating >= 4.7 && (
                <span className="badge gold" style={{ top: '0.85rem', left: product.badge ? '7rem' : '0.85rem' }}>
                     ★ Amato
                </span>
            )}

            {/* === BADGE DINAMICO DI TENDENZA (POSIZIONATO IN ALTO A DESTRA) === */}
            {product.isTrending && (
                <span className="badge" style={{ 
                    top: '0.85rem', 
                    right: '0.85rem', 
                    left: 'auto', // Sovrascrive il posizionamento standard a sinistra dei CSS globali
                    background: '#000000', 
                    color: '#ffffff',
                    fontWeight: 'bold',
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    fontSize: '0.65rem',
                    padding: '0.3rem 0.6rem',
                    borderRadius: '2px'
                }}>
                    Di Tendenza
                </span>
            )}

            <div className="product-image">
                {/* Visualizziamo l'immagine se esiste l'URL, altrimenti usiamo il componente Bottle */}
                {imageSource ? (
                    <img
                        src={imageSource}
                        alt={product.name}
                        style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                            padding: '1rem',
                            mixBlendMode: 'multiply',
                            filter: 'contrast(1.1) brightness(1.05)'
                        }}
                        onError={(e) => {
                            e.target.style.display = 'none';
                        }}
                    />
                ) : (
                    <Bottle swatches={swatches} variant={bottleVariant} name={product.name} />
                )}
                <span className="quickview">Vista Rapida</span>
            </div>

            <div className="product-meta">
                {product.brand} · {product.ml ? `${product.ml}ml` : product.subcategory}
            </div>
            <div className="product-name">
                {product.name}
            </div>

            {product.swatches && product.swatches.length > 0 && (
                <div className="swatches">
                    {product.swatches.map((c, i) => (
                        <span key={i} className="swatch" style={{ background: c }} title={product.color} />
                    ))}
                </div>
            )}

            {personalPrice.isOnSale && (
                <div className="product-price-personal">
                    <span className="original">€ {personalPrice.originalPrice.toFixed(2)}</span>
                    <span className="final">€ {personalPrice.finalPrice.toFixed(2)}</span>
                </div>
            )}

            <button className="btn-add" type="button" onClick={handleAdd}>
                Aggiungi <span className="dot">•</span> {priceLabel}
            </button>

            {product._score !== undefined && product._score > 0 && (
                <div style={{
                    fontSize: '0.7rem',
                    color: 'var(--gold)',
                    marginTop: '0.5rem',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    fontWeight: 'bold'
                }}>
                </div>
            )}
        </div>
    );
}