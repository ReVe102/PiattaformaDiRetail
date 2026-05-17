import Bottle, { pickVariant } from './Bottle.jsx';
import { useCart } from './CartContext.jsx';

/**
 * ProductCard – stile editoriale: immagine flacone, swatches, prezzo, pulsante pill.
 */
export default function ProductCard({ product, onClick }) {
    const { add } = useCart();

    // DETERMINAZIONE SORGENTE IMMAGINE
    // 1. Puntiamo a product.imageUrl (come definito nel tuo JSON/MongoDB)
    // 2. Se è un percorso locale, aggiungiamo l'indirizzo del backend (porta 4100)
    const imageSource = product.imageUrl
        ? (product.imageUrl.startsWith('http')
            ? product.imageUrl
            : `http://localhost:4100${product.imageUrl}`)
        : null;

    const swatches = product.swatches || ['#1a1a1a', '#8b6f47', '#d4a574'];
    const bottleVariant = pickVariant(product.category, product.subcategory, product.badge);

    const priceLabel = `€ ${Number(product.price).toFixed(2)}`;

    const badgeClass = (() => {
        if (!product.badge) return null;
        if (product.badge.includes('LIMIT')) return 'dark';
        if (product.badge.includes('AWARD')) return 'gold';
        return '';
    })();

    const handleAdd = (e) => {
        e.stopPropagation();
        add(product);
    };

    return (
        <div className="product-card" onClick={onClick} role={onClick ? 'button' : undefined}>
            {product.badge && (
                <span className={`badge ${badgeClass || ''}`}>{product.badge}</span>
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
                            // Se l'immagine non viene trovata sul server, non mostriamo un'icona rotta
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
