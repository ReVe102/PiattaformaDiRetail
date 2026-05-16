import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import ProductCard from '../components/ProductCard.jsx';

const CATEGORIES = [
  { value: '', label: 'Tutto' },
  { value: 'floreale', label: 'Floreali' },
  { value: 'orientale', label: 'Orientali' },
  { value: 'fresco', label: 'Freschi' },
  { value: 'legnoso', label: 'Legnosi' },
  { value: 'gourmand', label: 'Gourmand' },
];

const GENDERS = [
  { value: '', label: 'Tutti' },
  { value: 'donna', label: 'Donna' },
  { value: 'uomo', label: 'Uomo' },
  { value: 'unisex', label: 'Unisex' },
];

const SORTS = [
  { value: 'popular', label: 'Più amati' },
  { value: 'price-asc', label: 'Prezzo crescente' },
  { value: 'price-desc', label: 'Prezzo decrescente' },
  { value: 'name', label: 'Alfabetico' },
];

export default function Catalog() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(() => {
    const qs = (new URLSearchParams(window.location.search)).get('category') || '';
    const key = `/products${qs ? '?category=' + qs : ''}`;
    return !window._apiCache?.[key];
  });

  const category = params.get('category') || '';
  const gender = params.get('gender') || '';
  const sort = params.get('sort') || 'popular';

  useEffect(() => {
    setLoading(true);
    const qs = category ? `category=${category}` : '';
    api.products(qs)
      .then(d => setProducts(d.items || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [category]);

  const visible = useMemo(() => {
    let list = [...products];
    if (gender) list = list.filter(p => p.gender === gender || p.gender === 'unisex');
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'popular') list.sort((a, b) => b.rating - a.rating);
    return list;
  }, [products, gender, sort]);

  const setParam = (key, value) => {
    const newParams = new URLSearchParams(params);
    if (value) newParams.set(key, value); else newParams.delete(key);
    setParams(newParams);
  };

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">Boutique</span>
          <h1>Shop tutto.</h1>
        </div>
        <div>
          <p>{products.length} fragranze artigianali curate. Filtra per famiglia olfattiva, genere o prezzo.</p>
        </div>
      </section>

      <div className="filters">
        <span className="eyebrow" style={{ marginRight: '0.5rem' }}>Famiglia:</span>
        {CATEGORIES.map(c => (
          <button key={c.value} className={`chip ${category === c.value ? 'active' : ''}`} onClick={() => setParam('category', c.value)}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="filters">
        <span className="eyebrow" style={{ marginRight: '0.5rem' }}>Per:</span>
        {GENDERS.map(g => (
          <button key={g.value} className={`chip ${gender === g.value ? 'active' : ''}`} onClick={() => setParam('gender', g.value)}>
            {g.label}
          </button>
        ))}

        <span style={{ flex: 1 }} />

        <select value={sort} onChange={e => setParam('sort', e.target.value)} style={{ width: 'auto', minWidth: '180px' }}>
          {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="loading">Caricamento collezione…</div>
      ) : visible.length === 0 ? (
        <div className="empty">Nessuna fragranza corrisponde ai filtri scelti.</div>
      ) : (
        <div className="catalog-shop-grid">
          {visible.map(p => (
            <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />
          ))}
        </div>
      )}

      <div className="divider"></div>

      <div className="text-center" style={{ paddingBottom: '3rem' }}>
        <span className="eyebrow">Non trovi quello che cerchi?</span>
        <h2 className="italic mt-2 mb-2">Lascia che l'AI scelga per te.</h2>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/search')}>
          Apri il Trova-Profumo
        </button>
      </div>
    </div>
  );
}
