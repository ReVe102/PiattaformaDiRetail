/**
 * Modulo 4 · 1-to-1 Marketing
 * --------------------------------------------------------------------------
 * Sostituisce il vecchio modulo "email generata da LLM" con un sistema
 * concreto integrato in homepage:
 *
 *   - GET /for-you/:userId
 *       Profila l'utente combinando preferenze (onboarding), comportamento
 *       (viewed, cart, purchases) e contesto della chat con Aria, poi
 *       restituisce una selezione di profumi personalizzati con sconto del
 *       15% di benvenuto valido 24h, completa di prezzi originali/scontati,
 *       motivazioni del match e firma di "freschezza" della selezione
 *       (cosi' il front-end puo' animare aggiornamenti dinamici nel tempo).
 *
 *   - GET /notifications/:userId
 *       Calcola in tempo reale le notifiche per la campanella in navbar:
 *       il "welcome 15%" attivo, gli aggiornamenti del Per Te (quando
 *       chat o nuove visualizzazioni cambiano il profilo), eventuali alert
 *       di scadenza imminente dell'offerta.
 *
 *   - POST /notifications/:userId/read
 *       Persiste lo stato "letto" delle notifiche sull'utente.
 */

import express from 'express';
import { Cache, col, isConnected, ObjectId } from '../db.js';

const router = express.Router();
const DB = Cache;

const WELCOME_DISCOUNT_PCT = 15;
const WELCOME_DISCOUNT_HOURS = 24;
const FOR_YOU_PRODUCT_COUNT = 4;

/* ─── Raccolta profilo (preferenze + comportamento + chat) ───────────── */

async function loadUser(userId) {
  if (isConnected()) {
    try {
      if (ObjectId.isValid(userId)) {
        const u = await col('users').findOne({ _id: new ObjectId(userId) });
        if (u) return u;
      }
      const byId = await col('users').findOne({ id: userId });
      if (byId) return byId;
    } catch { /* ignore */ }
  }
  return (DB.users || []).find(u => String(u._id) === userId || u.id === userId) || null;
}

async function loadChatMessages(user) {
  if (!user || !isConnected()) return [];
  try {
    const session = await col('chat_sessions').findOne({ userId: String(user._id || user.id) });
    if (!session?.messages) return [];
    return session.messages
      .filter(m => m.role === 'user')
      .map(m => String(m.text || ''))
      .slice(-12);
  } catch {
    return [];
  }
}

function expandIds(ids) {
  return (ids || [])
    .map(id => DB.products.find(p => p.id === id))
    .filter(Boolean);
}

function collectAffinity(user, chatMessages) {
  const prefs = user.preferences || {};
  const purchases = expandIds(user.purchases);
  const viewed = expandIds(user.viewed);
  const cart = expandIds(user.cart);
  const loved = expandIds(prefs.loved_perfumes);

  const noteFreq = {};
  const familyFreq = {};
  const brandFreq = {};

  const addNotes = (p, weight = 1) => {
    if (!p?.notes) return;
    for (const n of [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])]) {
      const k = String(n).toLowerCase();
      noteFreq[k] = (noteFreq[k] || 0) + weight;
    }
    if (p.category) familyFreq[p.category] = (familyFreq[p.category] || 0) + weight;
    if (p.brand) brandFreq[p.brand] = (brandFreq[p.brand] || 0) + weight;
  };

  purchases.forEach(p => addNotes(p, 2));
  viewed.forEach(p => addNotes(p, 1));
  cart.forEach(p => addNotes(p, 1.5));
  loved.forEach(p => addNotes(p, 2.5));

  // Estrai famiglie e note dai messaggi chat (match testuale leggero)
  const chatBlob = chatMessages.join(' ').toLowerCase();
  const FAMILY_KEYWORDS = ['floreale', 'orientale', 'fresco', 'legnoso', 'gourmand'];
  for (const fam of FAMILY_KEYWORDS) {
    if (chatBlob.includes(fam)) familyFreq[fam] = (familyFreq[fam] || 0) + 1.5;
  }
  const NOTE_KEYWORDS = ['oud', 'ambra', 'vaniglia', 'rosa', 'iris', 'cedro', 'vetiver',
                         'bergamotto', 'gelsomino', 'patchouli', 'sandalo', 'tabacco',
                         'caffe', 'agrumi', 'muschio', 'spezie', 'cannella'];
  for (const n of NOTE_KEYWORDS) {
    if (chatBlob.includes(n)) noteFreq[n] = (noteFreq[n] || 0) + 1.2;
  }

  return { prefs, purchases, viewed, cart, loved, noteFreq, familyFreq, brandFreq };
}

/* ─── Selezione personalizzata ──────────────────────────────────────── */

function pickForYou(affinity, count = FOR_YOU_PRODUCT_COUNT) {
  const { prefs, purchases, viewed, cart, loved, noteFreq, familyFreq } = affinity;

  const ownedIds = new Set([
    ...purchases.map(p => p.id),
    ...loved.map(p => p.id),
  ]);
  const avoidNotes = (prefs.avoided_notes || []).map(s => String(s).toLowerCase());
  const gender = (prefs.gender || '').toLowerCase();
  const budget = Number(prefs.budget) || null;

  const scored = DB.products
    .filter(p => !ownedIds.has(p.id))
    .filter(p => {
      if (avoidNotes.length === 0 || !p.notes) return true;
      const blob = [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])]
        .join(' ').toLowerCase();
      return !avoidNotes.some(av => blob.includes(av));
    })
    .map(p => {
      let score = (p.rating || 4) * 0.4;
      const reasons = [];

      if (p.notes) {
        let noteScore = 0;
        const matchedNotes = [];
        for (const n of [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])]) {
          const k = String(n).toLowerCase();
          const w = noteFreq[k] || 0;
          if (w > 0) {
            noteScore += w * 1.1;
            if (matchedNotes.length < 2) matchedNotes.push(n);
          }
        }
        score += noteScore;
        if (matchedNotes.length > 0) {
          reasons.push(`note che ami: ${matchedNotes.join(', ')}`);
        }
      }

      if (p.category && familyFreq[p.category]) {
        score += familyFreq[p.category] * 1.3;
        reasons.push(`famiglia ${p.category}`);
      }
      if (prefs.favorite_family && p.category === prefs.favorite_family) {
        score += 2.5;
        if (!reasons.find(r => r.startsWith('famiglia'))) {
          reasons.push(`la tua famiglia preferita (${p.category})`);
        }
      }
      if (gender && p.gender && (p.gender === gender || p.gender === 'unisex')) {
        score += 1.0;
      }
      if (budget && p.price && p.price <= budget) {
        score += 1.5;
        reasons.push(`nel tuo budget €${budget}`);
      }
      if (viewed.find(v => v.id === p.id)) {
        score += 2;
        reasons.push('lo hai gia esplorato');
      }
      if (cart.find(c => c.id === p.id)) {
        score += 4;
        reasons.unshift('era nel tuo carrello');
      }
      return { product: p, score, reasons };
    })
    .sort((a, b) => b.score - a.score);

  const result = [];
  const cartItem = cart[0];
  if (cartItem) {
    result.push({
      product: cartItem,
      score: 999,
      reasons: ['era nel tuo carrello'],
    });
  }
  for (const s of scored) {
    if (result.length >= count) break;
    if (!result.find(r => r.product.id === s.product.id)) result.push(s);
  }

  // Utente vergine: top rated
  if (result.length === 0) {
    return [...DB.products]
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, count)
      .map(p => ({ product: p, score: p.rating || 0, reasons: ['fra i piu amati della boutique'] }));
  }

  return result.slice(0, count);
}

function discountedPrice(original, pct) {
  const final = original * (1 - pct / 100);
  return Math.round(final * 100) / 100;
}

/* ─── Welcome offer (24h) ─────────────────────────────────────────── */

async function ensureWelcomeWindow(user) {
  const now = Date.now();

  if (user.welcome_offer_started_at) {
    return new Date(user.welcome_offer_started_at).getTime();
  }

  let started = null;
  if (user.createdAt) {
    const createdMs = new Date(user.createdAt).getTime();
    const ageMs = now - createdMs;
    if (ageMs <= WELCOME_DISCOUNT_HOURS * 3600 * 1000) {
      started = createdMs;
    }
  }
  if (started === null) started = now;

  if (isConnected() && user._id) {
    try {
      await col('users').updateOne(
        { _id: typeof user._id === 'string' ? new ObjectId(user._id) : user._id },
        { $set: { welcome_offer_started_at: new Date(started) } }
      );
    } catch { /* ignore */ }
  }

  return started;
}

function buildWelcomeOffer(startedAtMs) {
  const expiresAtMs = startedAtMs + WELCOME_DISCOUNT_HOURS * 3600 * 1000;
  const now = Date.now();
  return {
    active: now < expiresAtMs,
    discount_pct: WELCOME_DISCOUNT_PCT,
    started_at: new Date(startedAtMs).toISOString(),
    expires_at: new Date(expiresAtMs).toISOString(),
    ms_remaining: Math.max(0, expiresAtMs - now),
  };
}

/* ─── Firma del Per Te (per rilevare aggiornamenti nel tempo) ─────── */

function buildSelectionSignature(affinity, products) {
  const noteTop = Object.entries(affinity.noteFreq)
    .sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n]) => n).join('|');
  const famTop = Object.entries(affinity.familyFreq)
    .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n).join('|');
  const ids = products.map(p => p.product.id).join(',');
  return `${famTop}::${noteTop}::${ids}`;
}

/* ─── Notifiche ──────────────────────────────────────────────────── */

function fmtRemaining(ms) {
  if (ms <= 0) return 'scaduto';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 1) return `${h}h ${m}m`;
  return `${m} minuti`;
}

function buildNotifications(user, welcome, selectionSignature, lastSignature) {
  const out = [];
  const readSet = new Set(user.notifications_read || []);

  if (welcome.active) {
    const id = 'welcome-offer';
    out.push({
      id,
      type: 'discount',
      icon: 'tag',
      urgent: true,
      title: `Sconto di benvenuto -${welcome.discount_pct}%`,
      message: `I tuoi 4 profumi consigliati hanno uno sconto riservato. Scade tra ${fmtRemaining(welcome.ms_remaining)}.`,
      cta_label: 'Vai a Per Te',
      cta_link: '/?focus=for-you',
      expires_at: welcome.expires_at,
      created_at: welcome.started_at,
      read: readSet.has(id),
    });
  }

  if (lastSignature && selectionSignature && lastSignature !== selectionSignature) {
    const id = `for-you-updated-${selectionSignature.slice(0, 12)}`;
    out.push({
      id,
      type: 'update',
      icon: 'sparkle',
      urgent: false,
      title: 'I tuoi Per Te sono stati aggiornati',
      message: 'Abbiamo riletto le tue ultime ricerche e affinato la selezione.',
      cta_label: 'Scopri le novita',
      cta_link: '/?focus=for-you',
      created_at: new Date().toISOString(),
      read: readSet.has(id),
    });
  }

  if (welcome.active && welcome.ms_remaining < 2 * 3600 * 1000) {
    const id = 'welcome-expiring';
    out.push({
      id,
      type: 'urgent',
      icon: 'tag',
      urgent: true,
      title: 'Il tuo -15% sta per scadere',
      message: `Restano ${fmtRemaining(welcome.ms_remaining)} per usare il codice WELCOME15.`,
      cta_label: 'Approfittane ora',
      cta_link: '/?focus=for-you',
      created_at: new Date().toISOString(),
      read: readSet.has(id),
    });
  }

  return out;
}

/* ─── ROUTE: GET /for-you/:userId ─────────────────────────────────── */

router.get('/for-you/:userId', async (req, res) => {
  try {
    const user = await loadUser(req.params.userId);
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });

    const chatMessages = await loadChatMessages(user);
    const affinity = collectAffinity(user, chatMessages);
    const picks = pickForYou(affinity, FOR_YOU_PRODUCT_COUNT);

    const startedMs = await ensureWelcomeWindow(user);
    const welcome = buildWelcomeOffer(startedMs);

    const products = picks.map(({ product, score, reasons }) => {
      const original = Number(product.price) || 0;
      const final = welcome.active ? discountedPrice(original, welcome.discount_pct) : original;
      const savings = Math.round((original - final) * 100) / 100;
      return {
        ...product,
        match_score: Number(score.toFixed(2)),
        match_reasons: reasons.slice(0, 3),
        original_price: original,
        discounted_price: final,
        discount_pct: welcome.active ? welcome.discount_pct : 0,
        savings,
        on_sale: welcome.active && savings > 0,
      };
    });

    const signature = buildSelectionSignature(affinity, picks);

    const previousSignature = user.last_for_you_signature || null;
    if (isConnected() && user._id) {
      try {
        await col('users').updateOne(
          { _id: typeof user._id === 'string' ? new ObjectId(user._id) : user._id },
          { $set: { last_for_you_signature: signature, last_for_you_at: new Date() } }
        );
      } catch { /* ignore */ }
    }

    const based_on = [];
    if (Object.keys(affinity.prefs || {}).length > 0) based_on.push('preferenze onboarding');
    if (affinity.viewed.length > 0) based_on.push(`${affinity.viewed.length} profumi esplorati`);
    if (affinity.cart.length > 0) based_on.push('carrello in corso');
    if (affinity.purchases.length > 0) based_on.push(`${affinity.purchases.length} acquisti`);
    if (chatMessages.length > 0) based_on.push(`${chatMessages.length} messaggi con Aria`);

    res.json({
      user_id: String(user._id || user.id),
      user_name: user.name,
      products,
      welcome_offer: welcome,
      promo_code: 'WELCOME15',
      based_on,
      top_notes: Object.entries(affinity.noteFreq)
        .sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n]) => n),
      top_families: Object.entries(affinity.familyFreq)
        .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n),
      signature,
      previous_signature: previousSignature,
      refreshed_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[marketing/for-you]', err);
    res.status(500).json({ error: err.message });
  }
});

/* ─── ROUTE: GET /notifications/:userId ───────────────────────────── */

router.get('/notifications/:userId', async (req, res) => {
  try {
    const user = await loadUser(req.params.userId);
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });

    const chatMessages = await loadChatMessages(user);
    const affinity = collectAffinity(user, chatMessages);
    const picks = pickForYou(affinity, FOR_YOU_PRODUCT_COUNT);

    const startedMs = await ensureWelcomeWindow(user);
    const welcome = buildWelcomeOffer(startedMs);
    const signature = buildSelectionSignature(affinity, picks);

    const notifications = buildNotifications(
      user,
      welcome,
      signature,
      user.last_for_you_signature || null
    );

    const unread = notifications.filter(n => !n.read).length;
    res.json({ notifications, unread });
  } catch (err) {
    console.error('[marketing/notifications]', err);
    res.status(500).json({ error: err.message });
  }
});

/* ─── ROUTE: POST /notifications/:userId/read ─────────────────────── */

router.post('/notifications/:userId/read', async (req, res) => {
  try {
    const user = await loadUser(req.params.userId);
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });

    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    if (ids.length === 0) return res.json({ ok: true, updated: 0 });

    if (isConnected() && user._id) {
      const existing = new Set(user.notifications_read || []);
      ids.forEach(id => existing.add(String(id)));
      await col('users').updateOne(
        { _id: typeof user._id === 'string' ? new ObjectId(user._id) : user._id },
        { $set: { notifications_read: [...existing] } }
      );
    }

    res.json({ ok: true, updated: ids.length });
  } catch (err) {
    console.error('[marketing/notifications/read]', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
