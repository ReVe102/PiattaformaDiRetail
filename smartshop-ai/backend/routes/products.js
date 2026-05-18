/**
 * Route prodotti: catalogo, dettaglio, filtri.
 */
import express from 'express';
import { Cache } from '../db.js';
const DB = Cache;

// Importiamo UNICAMENTE il contatore delle visualizzazioni dal file auth
import { viewTracker } from './auth.js'; 

const router = express.Router();

router.get('/', (req, res) => {
  const { category, brand, maxPrice, minRating, tag } = req.query;
  let products = [...DB.products];

  if (category) products = products.filter(p => p.category === category);
  if (brand) products = products.filter(p => p.brand === brand);
  if (maxPrice) products = products.filter(p => p.price <= Number(maxPrice));
  if (minRating) products = products.filter(p => p.rating >= Number(minRating));
  if (tag) products = products.filter(p => p.tags.includes(tag));

  // Elaborazione sicura dei trend basata solo sui click (viewTracker)
  let productsWithTrends = [];
  try {
    productsWithTrends = products.map(product => {
      const safeTracker = viewTracker || {};
      const views = safeTracker[product.id] || 0;

      return {
        ...product,
        isTrending: views >= 10 
      };
    });
  } catch (err) {
    console.error("Errore nel calcolo del trend dei prodotti:", err.message);
    productsWithTrends = products;
  }

  res.json({ total: productsWithTrends.length, items: productsWithTrends });
});

router.get('/:id', (req, res) => {
  const product = DB.products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Prodotto non trovato' });

  const reviews = DB.reviews.filter(r => r.productId === product.id);
  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(2)
    : null;

  const safeTracker = viewTracker || {};
  const views = safeTracker[product.id] || 0;

  res.json({ 
    ...product, 
    isTrending: views >= 10,
    views: views, // <-- INIETTIAMO IL NUMERO DI VISITE REALI NELLA RISPOSTA
    reviews, 
    review_count: reviews.length, 
    avg_rating: avgRating 
  });
});

router.get('/meta/categories', (_req, res) => {
  const categories = [...new Set(DB.products.map(p => p.category))];
  const brands = [...new Set(DB.products.map(p => p.brand))];
  res.json({ categories, brands });
});

export default router;