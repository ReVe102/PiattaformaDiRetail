/**
 * Modulo 3: Sentiment Analysis & Review System
 */

import express from 'express';
import { Cache } from '../db.js';
const DB = Cache;
import { callAI } from '../aiClient.js';

const router = express.Router();

const LEXICON = {
  positive: ['ottim', 'eccellent', 'fantastic', 'perfett', 'magnific', 'meravigli', 'incredibile', 'autentic', 'persistent', 'avvolgente', 'iconico', 'capolavoro', 'elegant', 'raffinat', 'lussuoso', 'sofisticat', 'soddisfatt', 'consigli', 'amo', 'adoro', 'distintivo', 'bilanciato', 'naturale', 'qualità', 'investimento', 'premium', 'wow'],
  negative: ['delus', 'scadent', 'aggressiv', 'invasivo', 'svanisce', 'scompare', 'non dura', 'sintetico', 'chimico', 'banale', 'comune', 'stucchevole', 'difett', 'troppo intenso', 'pesante', 'esagerato'],
  neutral: ['discreto', 'classico', 'standard', 'normale', 'nella media']
};

const ASPECTS = {
  persistenza: ['persistenza', 'persistent', 'dura', 'svanisce', 'ore'],
  sillage: ['scia', 'sillage', 'proiezione', 'invasivo', 'discreto'],
  qualità_materie: ['autentic', 'naturale', 'sintetico', 'chimico'],
  packaging: ['flacone', 'bottiglia', 'design'],
  prezzo: ['prezzo', 'caro', 'economico', 'vale', 'investimento'],
};

function analyzeText(text) {
  const lower = (text || '').toLowerCase();
  let pos = 0, neg = 0;
  const kwPos = [], kwNeg = [];
  for (const w of LEXICON.positive) if (lower.includes(w)) { pos++; kwPos.push(w); }
  for (const w of LEXICON.negative) if (lower.includes(w)) { neg++; kwNeg.push(w); }
  const rawScore = pos - neg;
  const total = pos + neg + 1;
  let label;
  if (rawScore >= 2) label = 'positivo';
  else if (rawScore <= -2) label = 'negativo';
  else if (rawScore > 0) label = 'leggermente positivo';
  else if (rawScore < 0) label = 'leggermente negativo';
  else label = 'neutro';

  const scores = {
    positive: Number((pos / total).toFixed(2)),
    negative: Number((neg / total).toFixed(2)),
    neutral: Number((1 - (pos + neg) / total).toFixed(2)),
  };

  const aspects = {};
  for (const [aspect, kws] of Object.entries(ASPECTS)) {
    if (kws.some(k => lower.includes(k))) {
      const localPos = LEXICON.positive.filter(w => lower.includes(w)).length;
      const localNeg = LEXICON.negative.filter(w => lower.includes(w)).length;
      aspects[aspect] = localPos > localNeg ? 'positivo' : (localNeg > localPos ? 'negativo' : 'neutro');
    }
  }

  return {
    label, sentiment: label, score: rawScore, scores,
    confidence: Number(Math.min(1, Math.abs(rawScore) / 5 + 0.3).toFixed(2)),
    keywords: [...kwPos, ...kwNeg],
    positive_keywords: kwPos, negative_keywords: kwNeg, aspects,
  };
}

router.post('/analyze', async (req, res) => {
  const { text = '' } = req.body;
  if (!text.trim()) return res.status(400).json({ error: 'testo vuoto' });
  const ai = await callAI('/sentiment/analyze', { text });
  if (ai.data) return res.json(ai.data);
  res.json({ text, ...analyzeText(text), source: 'fallback-lexicon' });
});

router.get('/product/:id/insights', async (req, res) => {
  const product = DB.products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'prodotto non trovato' });
  const reviews = DB.reviews.filter(r => r.productId === product.id);
  if (reviews.length === 0) return res.json({ product_id: product.id, no_reviews: true });

  const ai = await callAI('/sentiment/product', { product, reviews });
  if (ai.data) return res.json(ai.data);

  const analyzed = reviews.map(r => ({ ...r, ...analyzeText(r.text) }));
  const counts = { positivo: 0, negativo: 0, neutro: 0 };
  const allPos = {}, allNeg = {};
  for (const r of analyzed) {
    if (r.label.includes('positivo')) counts.positivo++;
    else if (r.label.includes('negativo')) counts.negativo++;
    else counts.neutro++;
    for (const k of r.positive_keywords) allPos[k] = (allPos[k] || 0) + 1;
    for (const k of r.negative_keywords) allNeg[k] = (allNeg[k] || 0) + 1;
  }
  const total = reviews.length;
  const positive_pct = Math.round((counts.positivo / total) * 100);
  let badge;
  if (positive_pct >= 80) badge = { label: 'Amato dai clienti', color: 'green' };
  else if (positive_pct >= 60) badge = { label: 'Ben recensito', color: 'blue' };
  else if (positive_pct >= 40) badge = { label: 'Opinioni miste', color: 'yellow' };
  else badge = { label: 'Recensioni critiche', color: 'red' };

  res.json({
    product_id: product.id, product_name: product.name,
    total_reviews: total, sentiment_distribution: counts, positive_pct, badge,
    pros: Object.entries(allPos).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>({keyword:k,count:v})),
    cons: Object.entries(allNeg).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>({keyword:k,count:v})),
    avg_rating: Number((reviews.reduce((s, r) => s + r.rating, 0) / total).toFixed(2)),
    source: 'fallback-lexicon',
  });
});

router.get('/global/insights', async (_req, res) => {
  const ai = await callAI('/sentiment/global', { reviews: DB.reviews, products: DB.products });
  if (ai.data) return res.json(ai.data);

  const byProduct = {};
  for (const r of DB.reviews) {
    const a = analyzeText(r.text);
    if (!byProduct[r.productId]) byProduct[r.productId] = { pos: 0, neg: 0, neu: 0, total: 0 };
    byProduct[r.productId].total++;
    if (a.label.includes('positivo')) byProduct[r.productId].pos++;
    else if (a.label.includes('negativo')) byProduct[r.productId].neg++;
    else byProduct[r.productId].neu++;
  }

  const ranked = Object.entries(byProduct).map(([pid, s]) => {
    const product = DB.products.find(p => p.id === pid);
    return {
      product_id: pid, product_name: product?.name,
      sentiment_score: Number(((s.pos - s.neg) / s.total).toFixed(2)),
      positive_pct: Math.round((s.pos / s.total) * 100),
      total_reviews: s.total,
    };
  });

  const totalRev = DB.reviews.length;
  const tot = ranked.reduce((a, r) => ({ pos: a.pos + (r.positive_pct * r.total_reviews / 100), total: a.total + r.total_reviews }), { pos: 0, total: 0 });
  const platformPositive = tot.total ? Math.round(tot.pos / tot.total * 100) : 0;

  const themeCount = {}, concernCount = {};
  for (const r of DB.reviews) {
    const a = analyzeText(r.text);
    for (const k of a.positive_keywords) themeCount[k] = (themeCount[k] || 0) + 1;
    for (const k of a.negative_keywords) concernCount[k] = (concernCount[k] || 0) + 1;
  }

  res.json({
    platform_positive_pct: platformPositive,
    positive_pct: platformPositive / 100,
    positive: platformPositive / 100,
    total_reviews: totalRev,
    avg_rating: Number((DB.reviews.reduce((s, r) => s + r.rating, 0) / (DB.reviews.length || 1)).toFixed(2)),
    top_themes: Object.entries(themeCount).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k])=>k),
    top_concerns: Object.entries(concernCount).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k])=>k),
    top_sentiment: ranked.sort((a, b) => b.sentiment_score - a.sentiment_score).slice(0, 5),
    bottom_sentiment: ranked.sort((a, b) => a.sentiment_score - b.sentiment_score).slice(0, 3),
    source: 'fallback-lexicon',
  });
});

export default router;
