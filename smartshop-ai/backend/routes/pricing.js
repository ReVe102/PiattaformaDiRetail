/**
 * Modulo 6: Dynamic Price Engine
 */

import express from 'express';
import { Cache } from '../db.js';
const DB = Cache;
import { callAI } from '../aiClient.js';

const router = express.Router();

const COMPETITOR_PRICES = {
  'p001': [{ seller: 'NicheBoutique Milano', name: 'NicheBoutique', brand: 'PN', price: 158 }, { seller: 'EsclusivaParigi', name: 'Esclusiva PR', brand: 'EP', price: 165 }, { seller: 'OlfattivaStore', name: 'Olfattiva', brand: 'OL', price: 142 }],
  'p002': [{ seller: 'NicheBoutique', name: 'NicheBoutique', brand: 'NB', price: 95 }, { seller: 'ProfumeriaItalia', name: 'PI', brand: 'PI', price: 99 }],
  'p003': [{ seller: 'MaisonLuxe', name: 'Maison Luxe', brand: 'ML', price: 185 }, { seller: 'LeBoudoir', name: 'Le Boudoir', brand: 'LB', price: 175 }],
  'p005': [{ seller: 'NicheBoutique', name: 'NB', brand: 'NB', price: 210 }, { seller: 'EsclusivaParigi', name: 'EP', brand: 'EP', price: 195 }],
  'p009': [{ seller: 'OudCollection', name: 'OC', brand: 'OC', price: 245 }, { seller: 'OrientalLuxury', name: 'OL', brand: 'OL', price: 230 }],
  'p015': [{ seller: 'OudCollection', name: 'OC', brand: 'OC', price: 320 }, { seller: 'OrientalLuxury', name: 'OL', brand: 'OL', price: 295 }, { seller: 'NicheBoutique', name: 'NB', brand: 'NB', price: 280 }],
};

router.get('/optimize/:id', async (req, res) => {
  const product = DB.products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'prodotto non trovato' });

  const ai = await callAI('/pricing/optimize', { product, competitorPrices: COMPETITOR_PRICES[product.id] });
  if (ai.data) return res.json(ai.data);

  const competitors = COMPETITOR_PRICES[product.id] || [];
  const avgCompetitor = competitors.length
    ? competitors.reduce((s, c) => s + c.price, 0) / competitors.length
    : product.price;

  const stockFactor = product.stock < 30 ? 1.05 : product.stock > 100 ? 0.95 : 1.0;
  const ratingFactor = product.rating >= 4.5 ? 1.03 : product.rating < 4 ? 0.97 : 1.0;
  const users = DB.users || [];
  const demandFactor = users.filter(u => (u.viewed || []).includes(product.id)).length > 2 ? 1.02 : 1.0;

  const targetPrice = Number(((avgCompetitor * 0.98) * stockFactor * ratingFactor * demandFactor).toFixed(2));
  const margin = Number((targetPrice - product.cost).toFixed(2));
  const marginPct = Number(((margin / targetPrice) * 100).toFixed(1));
  const currentMarginPct = Number((((product.price - product.cost) / product.price) * 100).toFixed(1));
  const elasticity = product.rating > 4.6 ? -0.9 : product.rating < 4.2 ? -1.6 : -1.3;
  const expectedRevLift = ((targetPrice - product.price) / product.price) * (1 + elasticity * 0.3);

  res.json({
    product_id: product.id, product_name: product.name,
    current_price: product.price, current_margin_pct: currentMarginPct,
    recommended_price: targetPrice, optimal_price: targetPrice, suggested_price: targetPrice,
    recommended_margin: margin, recommended_margin_pct: marginPct,
    elasticity, expected_revenue_lift: Number(expectedRevLift.toFixed(3)),
    revenue_lift: Number(expectedRevLift.toFixed(3)),
    factors: [
      { name: 'Competitor avg', impact: (avgCompetitor - product.price) / product.price, value: '€' + avgCompetitor.toFixed(0) },
      { name: 'Stock disponibile', impact: stockFactor - 1, value: product.stock + ' unità' },
      { name: 'Rating prodotto', impact: ratingFactor - 1, value: product.rating },
      { name: 'Domanda settimanale', impact: demandFactor - 1, value: demandFactor > 1 ? '+18%' : 'stabile' },
      { name: 'Elasticità prezzo', impact: -0.22, value: elasticity },
    ],
    competitors,
    confidence: competitors.length > 1 ? 'alta' : 'media',
    source: 'fallback-rule-based',
  });
});

router.post('/ab-test', async (req, res) => {
  const { productId, variantA, variantB, durationDays = 14 } = req.body;
  const product = DB.products.find(p => p.id === productId);
  if (!product) return res.status(404).json({ error: 'prodotto non trovato' });
  res.json({
    test_id: 'abt_' + Date.now(), product_id: productId,
    variant_a: { price: variantA || product.price, traffic_pct: 50 },
    variant_b: { price: variantB || product.price * 0.9, traffic_pct: 50 },
    metrics_tracked: ['conversion_rate', 'revenue_per_visitor', 'margin_per_sale'],
    duration_days: durationDays, status: 'scheduled',
    expected_significance: 'p < 0.05 se ≥ 1500 sessioni/variante',
  });
});

router.get('/competitor/:id', (req, res) => {
  const product = DB.products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'prodotto non trovato' });

  const competitors = COMPETITOR_PRICES[product.id] || [];
  const ours = product.price;
  const analysis = competitors.map(c => ({
    seller: c.seller, price: c.price,
    delta_vs_us: Number((c.price - ours).toFixed(2)),
    delta_pct: Number(((c.price - ours) / ours * 100).toFixed(1)),
  }));

  const avgMarket = competitors.length ? competitors.reduce((s, c) => s + c.price, 0) / competitors.length : ours;
  const positionLabels = { most_competitive: 'Best Price', premium: 'Premium', middle: 'Mid' };
  const positionKey = analysis.length
    ? (ours < Math.min(...competitors.map(c => c.price)) ? 'most_competitive' : ours > Math.max(...competitors.map(c => c.price)) ? 'premium' : 'middle')
    : 'unknown';

  res.json({
    product_id: product.id, product_name: product.name, our_price: ours,
    avg_market_price: Number(avgMarket.toFixed(2)),
    competitor_count: competitors.length,
    competitors: analysis,
    position: positionLabels[positionKey] || 'Mid',
  });
});

export default router;
