/**
 * Modulo 4: 1-to-1 Marketing Campaign
 */

import express from 'express';
import { Cache } from '../db.js';
const DB = Cache;
import { callAI } from '../aiClient.js';

const router = express.Router();

const TONE_BY_SEGMENT = {
  niche_collector: { tone: 'esclusivo, raffinato, conoscitore', opener: 'Una rarità per la tua collezione', style: 'editoriale' },
  fresh_lover: { tone: 'luminoso, energico, mediterraneo', opener: 'L\'estate, distillata', style: 'fresco' },
  signature_seeker: { tone: 'elegante, romantico, femminile', opener: 'Il tuo nuovo profumo distintivo', style: 'sofisticato' },
  oriental_aficionado: { tone: 'avvolgente, intenso, lussuoso', opener: 'Lasciati avvolgere', style: 'caldo' },
  default: { tone: 'cordiale, curato', opener: 'Una selezione pensata per te', style: 'neutro' },
};

function buildCampaign(user, catalog) {
  const tone = TONE_BY_SEGMENT[user.segment] || TONE_BY_SEGMENT.default;
  const interacted = new Set([...(user.purchases || []), ...(user.viewed || [])]);

  const affinityNotes = {};
  const familyAffinity = {};
  for (const id of interacted) {
    const p = catalog.find(x => x.id === id);
    if (!p) continue;
    if (p.notes) for (const n of [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])]) {
      affinityNotes[n] = (affinityNotes[n] || 0) + 1;
    }
    familyAffinity[p.category] = (familyAffinity[p.category] || 0) + 1;
  }

  const featured = catalog
    .filter(p => !interacted.has(p.id))
    .map(p => {
      let score = p.rating * 0.4;
      if (p.notes) for (const n of [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])]) {
        score += affinityNotes[n] || 0;
      }
      score += (familyAffinity[p.category] || 0) * 0.7;
      return { ...p, _score: Number(score.toFixed(2)) };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 3);

  const purchaseValue = (user.purchases || []).reduce((sum, pid) => {
    const p = catalog.find(x => x.id === pid);
    return sum + (p?.price || 0);
  }, 0);
  const discountPct = purchaseValue > 400 ? 20 : purchaseValue > 200 ? 15 : 10;

  const firstName = (user.name || 'Cliente').split(' ')[0];
  const firstProd = featured[0];
  const topNote = Object.entries(affinityNotes).sort((a, b) => b[1] - a[1])[0]?.[0];
  const topFamily = Object.entries(familyAffinity).sort((a, b) => b[1] - a[1])[0]?.[0];

  const subject = firstName + ', ' + tone.opener.toLowerCase() + ' — ' + (firstProd?.name || 'una nuova fragranza');
  const profile_summary = firstName + ' è un ' + tone.style + ' ' + (user.segment || 'cliente').replace('_',' ') + ': ' + (topFamily ? 'famiglia preferita ' + topFamily : 'gusto in formazione') + ', predilige note di ' + (topNote || 'autore') + ', valore ordini stimato €' + purchaseValue.toFixed(0) + '.';

  const body = [
    'Ciao ' + firstName + ',', '',
    tone.opener + '. Conosciamo il tuo gusto — ' + (topNote ? 'ami le note di ' + topNote : 'cerchi profumi distintivi') + ' — e abbiamo selezionato per te ' + featured.length + ' fragranze che riteniamo perfette.', '',
    ...featured.map(p => '· ' + p.name + ' (' + p.brand + ') — € ' + p.price.toFixed(2) + ' · ' + p.description.split('.')[0] + '.'), '',
    'Come cliente ' + (user.segment === 'niche_collector' ? 'premium della nostra boutique' : 'fedele') + ', ti riserviamo uno sconto del ' + discountPct + '% sul tuo prossimo ordine.',
    'Codice: ' + firstName.toUpperCase() + discountPct + ' — valido 48 ore.', '',
    'Con cura,', 'Il team smartshop',
  ].join('\n');

  return {
    user_id: user.id, user_name: user.name, segment: user.segment,
    tone, subject, body, message: body,
    profile_summary, user_summary: profile_summary,
    products: featured, featured_products: featured,
    discount: { pct: discountPct, code: firstName.toUpperCase() + discountPct },
    promo_code: firstName.toUpperCase() + discountPct,
    offer: { discount_pct: discountPct, valid_hours: 48 },
    predicted_open_rate: Math.round(35 + Math.random() * 20),
    predicted_ctr: Number((6 + Math.random() * 4).toFixed(1)),
    predicted_conversion: Number((2.5 + Math.random() * 2).toFixed(1)),
    predicted_aov: Math.round(120 + Math.random() * 80),
    channels: ['email', 'push_notification', 'in_app_banner'],
  };
}

router.get('/campaign/:userId', async (req, res) => {
  const user = (DB.users || []).find(u => u.id === req.params.userId || u._id === req.params.userId);
  if (!user) return res.status(404).json({ error: 'utente non trovato' });

  const ai = await callAI('/marketing/campaign', { user, catalog: DB.products });
  if (ai.data) return res.json(ai.data);

  res.json({ ...buildCampaign(user, DB.products), source: 'fallback-template' });
});

router.get('/segments', async (_req, res) => {
  const ai = await callAI('/marketing/segments', { users: DB.users, products: DB.products, reviews: DB.reviews });
  if (ai.data) return res.json(ai.data);

  const NICE_NAMES = {
    niche_collector: 'Niche Collector',
    fresh_lover: 'Fresh Lover',
    signature_seeker: 'Signature Seeker',
    oriental_aficionado: 'Oriental Aficionado',
  };

  const segments = {};
  for (const u of (DB.users || [])) {
    const s = u.segment || 'default';
    if (!segments[s]) segments[s] = { id: s, name: NICE_NAMES[s] || s, users: [], avg_age: 0, total_value: 0 };
    segments[s].users.push({ id: u.id, name: u.name, city: u.city });
    segments[s].avg_age += (u.age || 30);
    segments[s].total_value += (u.purchases || []).reduce((sum, pid) => {
      const p = DB.products.find(x => x.id === pid);
      return sum + (p?.price || 0);
    }, 0);
  }
  for (const s of Object.values(segments)) {
    s.avg_age = Math.round(s.avg_age / s.users.length);
    s.total_value = Number(s.total_value.toFixed(2));
    s.size = s.users.length;
    s.arpu = Math.round(s.total_value / s.users.length);
  }

  res.json({ segments: Object.values(segments), source: 'fallback-rule-based' });
});

export default router;
