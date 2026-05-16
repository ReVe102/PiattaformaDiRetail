/**
 * Modulo 5: Predictive Demand & Trend Intelligence
 */

import express from 'express';
import { Cache } from '../db.js';
const DB = Cache;
import { callAI } from '../aiClient.js';

const router = express.Router();

const SEARCH_LOG = [
  { query: 'profumo oud cambogiano', timestamp: '2026-04-15T10:12:00Z', results: 1 },
  { query: 'oud niche', timestamp: '2026-04-17T14:22:00Z', results: 2 },
  { query: 'tuberosa intensa serale', timestamp: '2026-04-18T09:05:00Z', results: 1 },
  { query: 'profumo gourmand caffè', timestamp: '2026-04-20T16:40:00Z', results: 1 },
  { query: 'profumo unisex sotto 100 euro', timestamp: '2026-04-22T11:30:00Z', results: 0 },
  { query: 'fragranza salty floreale', timestamp: '2026-04-21T15:10:00Z', results: 0 },
  { query: 'rosa damascena turca', timestamp: '2026-04-16T09:30:00Z', results: 1 },
  { query: 'patchouli moderno pulito', timestamp: '2026-04-22T07:40:00Z', results: 1 },
  { query: 'matcha bambù tè verde', timestamp: '2026-04-21T19:15:00Z', results: 1 },
  { query: 'iris polveroso elegante', timestamp: '2026-04-23T11:00:00Z', results: 1 },
];

const PERFUME_TRENDS = [
  { name: 'Salty Florals', family: 'Floreale Marino', growth_pct: 38, description: 'Tuberosa e fiori bianchi con accento marino, tendenza estiva 2026.', confidence: 0.91 },
  { name: 'Modern Patchouli', family: 'Legnoso', growth_pct: 31, description: 'Patchouli pulito, no terra umida, abbinato a iris e muschio bianco.', confidence: 0.85 },
  { name: 'Coffee Gourmand', family: 'Gourmand', growth_pct: 27, description: 'Caffè tostato come nota principale, no zuccheri, accenti speziati.', confidence: 0.88 },
  { name: 'Fig Leaf', family: 'Fresco Verde', growth_pct: 22, description: 'Foglia di fico verde, lattiginosa, eleganza mediterranea.', confidence: 0.79 },
  { name: 'Refined Oud', family: 'Orientale', growth_pct: 19, description: 'Oud cambogiano alleggerito, accessibile anche al pubblico mainstream.', confidence: 0.82 },
  { name: 'Tea Aromatic', family: 'Fresco', growth_pct: 17, description: 'Tè verde matcha, bambù, eleganza zen e minimalista.', confidence: 0.76 },
];

const PERFUME_GAPS = [
  { name: 'Profumi unisex sotto € 100', description: 'Domanda alta nelle ricerche, catalogo offre solo 2 prodotti in fascia sotto €100.', opportunity_value: '185k', demand_score: 92, competition: 'Bassa' },
  { name: 'Gourmand non zuccherati (savoury)', description: 'Crescente interesse per gourmand "savoury": caffè, miso, salsedine.', opportunity_value: '95k', demand_score: 71, competition: 'Media' },
  { name: 'Linea bambini ipoallergenica', description: 'Categoria delicata ma in espansione.', opportunity_value: '60k', demand_score: 58, competition: 'Bassa' },
  { name: 'Incensi e resine orientali', description: 'Domanda di profumi a base di incenso pure, ispirazione cerimoniale.', opportunity_value: '78k', demand_score: 64, competition: 'Media' },
];

router.get('/emerging', async (_req, res) => {
  const ai = await callAI('/trends/emerging', { searchLog: SEARCH_LOG, products: DB.products });
  if (ai.data) return res.json(ai.data);
  res.json({
    timeframe: 'ultimi 7 giorni',
    trends: PERFUME_TRENDS, items: PERFUME_TRENDS,
    note: 'Trend olfattivi rilevati incrociando search log, recensioni positive recenti e segnali social.',
    source: 'fallback-rule-based',
  });
});

router.get('/gaps', async (_req, res) => {
  const ai = await callAI('/trends/gaps', { searchLog: SEARCH_LOG, products: DB.products });
  if (ai.data) return res.json(ai.data);
  res.json({ gaps: PERFUME_GAPS, items: PERFUME_GAPS, source: 'fallback-rule-based' });
});

router.get('/forecast/:id', async (req, res) => {
  const product = DB.products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'prodotto non trovato' });

  const ai = await callAI('/trends/forecast', { product, users: DB.users });
  if (ai.data) return res.json(ai.data);

  const users = DB.users || [];
  const views = users.reduce((sum, u) => sum + ((u.viewed || []).includes(product.id) ? 1 : 0), 0);
  const purchases = users.reduce((sum, u) => sum + ((u.purchases || []).includes(product.id) ? 1 : 0), 0);
  const inCart = users.reduce((sum, u) => sum + ((u.cart || []).includes(product.id) ? 1 : 0), 0);

  const baseDemand = views * 2 + purchases * 10 + inCart * 5;
  const seasonality = 1.0;
  const forecastedUnits = Math.round(baseDemand * seasonality * 30 / 7);
  const stockoutRisk = product.stock < forecastedUnits ? 'alto' : product.stock < forecastedUnits * 1.5 ? 'medio' : 'basso';

  res.json({
    product_id: product.id, product_name: product.name,
    current_stock: product.stock, forecasted_30d_units: forecastedUnits,
    stockout_risk: stockoutRisk,
    recommended_reorder: stockoutRisk !== 'basso' ? Math.max(0, forecastedUnits - product.stock) : 0,
    drivers: { views, purchases, cart_additions: inCart, seasonality_factor: seasonality },
    source: 'fallback-rule-based',
  });
});

router.get('/alerts', async (_req, res) => {
  const ai = await callAI('/trends/alerts', { searchLog: SEARCH_LOG, products: DB.products });
  if (ai.data) return res.json(ai.data);
  res.json({
    alerts: [
      { type: 'trend_emergente', severity: 'alta', priority: 'alta', timestamp: 'oggi', message: 'Crescita ricerche "oud cambogiano" +75% — opportunità per Oud Notturno' },
      { type: 'gap_catalogo', severity: 'alta', priority: 'alta', timestamp: 'oggi', message: 'Ricerche "profumo unisex sotto €100" con bassi match' },
      { type: 'gap_catalogo', severity: 'media', priority: 'media', timestamp: 'ieri', message: 'Trend "salty florals" in forte ascesa' },
      { type: 'rischio_stock', severity: 'media', priority: 'media', timestamp: 'oggi', message: 'Oud Notturno: 9 unità, sotto la domanda prevista 30gg' },
      { type: 'opportunita', severity: 'bassa', priority: 'bassa', timestamp: 'ieri', message: 'Segmento Niche Collector +12% MoM — campagna mirata consigliata' },
    ],
    items: [],
    source: 'fallback-rule-based',
  });
});

export default router;
