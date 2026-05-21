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

/* ─── Filtri "hard" del questionario ─────────────────────────────────
 *
 * Logica a cascata:
 *   1. genere (hard, inclusivo) —
 *        uomo  → profumi "uomo" + "unisex"
 *        donna → profumi "donna" + "unisex"
 *        unisex → tutto (uomo + donna + unisex)
 *      I prodotti unisex vanno bene per chiunque, quindi compaiono sempre.
 *      Mai pero' un profumo "donna" appare per chi ha scelto "uomo" o viceversa.
 *   2. note evitate (sempre hard)
 *   3. famiglia preferita (hard se ci sono ≥ N candidati)
 *   4. budget (hard se ci sono ancora ≥ N candidati)
 *   5. occasione (soft, via scoring)
 *
 * Quando un livello lascerebbe meno di N candidati, il vincolo viene
 * rilassato a "soft" (passa allo scoring di scoreProductForUser).
 * Genere e avoid_notes non vengono MAI sciolti.
 */
function isGenderCompatible(product, userGender) {
  // Nessuna preferenza utente o l'utente ha scelto "unisex": passa tutto
  if (!userGender || userGender === 'unisex') return true;
  // Prodotti senza dichiarazione passano (fail-safe)
  if (!product.gender) return true;
  const pg = String(product.gender).toLowerCase();
  // I prodotti unisex sono adatti a tutti
  if (pg === 'unisex') return true;
  // Per il resto: matchare il genere scelto dall'utente
  return pg === String(userGender).toLowerCase();
}

function hasAvoidedNotes(product, avoidNotes) {
  if (!avoidNotes || avoidNotes.length === 0 || !product.notes) return false;
  const blob = [
    ...(product.notes.top || []),
    ...(product.notes.heart || []),
    ...(product.notes.base || []),
  ].join(' ').toLowerCase();
  return avoidNotes.some(av => blob.includes(av));
}

/**
 * filterCandidatesCascade
 * --------------------------------------------------------------------
 * Applica i filtri del questionario in ordine di priorita' decrescente,
 * rilassandone uno alla volta finche' non si raggiunge una soglia minima
 * di candidati. Restituisce sempre l'array piu' ristretto possibile in
 * cui ci siano almeno `minCandidates` prodotti.
 */
function filterCandidatesCascade(affinity, excludeIds = [], minCandidates = 10) {
  const { prefs, purchases, loved } = affinity;
  const skip = new Set([
    ...excludeIds,
    ...purchases.map(p => p.id),
    ...loved.map(p => p.id),
  ]);
  const avoidNotes = (prefs.avoided_notes || []).map(s => String(s).toLowerCase());
  const userGender = (prefs.gender || '').toLowerCase();
  const family = prefs.favorite_family;
  const budget = Number(prefs.budget) || null;

  // ─── STEP 1 — HARD inderogabile ─────────────────────────────────
  // Genere (strict) + note evitate + esclusi (acquisti / amati).
  // Questo livello non viene MAI rilassato: l'utente sceglie "uomo",
  // vede SOLO profumi "uomo"; sceglie "donna", vede SOLO "donna".
  const baseFiltered = DB.products
    .filter(p => !skip.has(p.id))
    .filter(p => isGenderCompatible(p, userGender))
    .filter(p => !hasAvoidedNotes(p, avoidNotes));

  // ─── STEP 2 — TUTTI i vincoli ───────────────────────────────────
  // Famiglia esatta + budget esatto. Caso ideale.
  const all = baseFiltered.filter(p => {
    const familyOk = !family || p.category === family;
    const budgetOk = !budget || p.price <= budget;
    return familyOk && budgetOk;
  });
  if (all.length >= minCandidates) return all;

  // ─── STEP 3 — famiglia + budget allentato (+30%) ────────────────
  // Manteniamo la famiglia che ha priorita' sul budget.
  const familyRelaxBudget = baseFiltered.filter(p => {
    const familyOk = !family || p.category === family;
    const budgetOk = !budget || p.price <= budget * 1.3;
    return familyOk && budgetOk;
  });
  if (familyRelaxBudget.length >= minCandidates) return familyRelaxBudget;

  // ─── STEP 4 — solo famiglia ─────────────────────────────────────
  // Manteniamo la famiglia, sciogliamo il budget.
  const familyOnly = baseFiltered.filter(p => !family || p.category === family);
  if (familyOnly.length >= minCandidates) return familyOnly;

  // ─── STEP 5 — solo budget allentato (+20%) ──────────────────────
  // Sciogliamo la famiglia (esauriti i candidati). Manteniamo budget.
  const budgetOnly = baseFiltered.filter(p => !budget || p.price <= budget * 1.2);
  if (budgetOnly.length >= minCandidates) return budgetOnly;

  // ─── STEP 6 — base (solo genere + avoid) ────────────────────────
  // Lo scoring di scoreProductForUser fara' il resto del lavoro.
  return baseFiltered;
}

/* ─── Selezione personalizzata ──────────────────────────────────────── */

/**
 * pickForYou
 * --------------------------------------------------------------------
 * Sceglie i 4 profumi che meglio rispecchiano il profilo dell'utente per
 * la welcome offer al -15%. Usa scoreProductForUser (la stessa funzione
 * degli AI picks) cosi' i 4 sono davvero i top match sull'onboarding:
 *   - famiglia preferita (peso massimo 3.5)
 *   - note olfattive ricorrenti (massimo 4)
 *   - genere (1.2)
 *   - budget (1.5)
 *   - occasione (0.8)
 *   - stagione (0.6)
 *   - rating qualita' (×0.25)
 *   - viste/carrello dello storico (1.2 / 2)
 *
 * Cart override: se l'utente ha un prodotto nel carrello, lo forziamo
 * nella selezione (cosi' lo sconto include il prodotto a cui era gia'
 * interessato).
 *
 * Fallback "utente vergine": se non c'e' nessuna preferenza e nessun
 * segnale, restituiamo i top rated del catalogo.
 */
function pickForYou(affinity, count = FOR_YOU_PRODUCT_COUNT) {
  const { prefs, purchases, cart, loved } = affinity;

  const ownedIds = [...purchases.map(p => p.id), ...loved.map(p => p.id)];

  // Cascata di filtri: gender + avoid + (famiglia se possibile) + (budget se possibile)
  // Servono almeno (count + 6) candidati per dare scelta sia a welcome che ad ai picks
  const candidates = filterCandidatesCascade(affinity, ownedIds, count + 6);

  const scored = candidates
    .map(p => {
      const { score, reasons } = scoreProductForUser(p, affinity);
      return { product: p, score, reasons };
    })
    .sort((a, b) => b.score - a.score);

  const result = [];
  const cartItem = cart[0];
  if (cartItem) {
    // Forza il prodotto in carrello come primo (con motivo dedicato)
    const { reasons } = scoreProductForUser(cartItem, affinity);
    result.push({
      product: cartItem,
      score: 999,
      reasons: ['era nel tuo carrello', ...reasons].slice(0, 3),
    });
  }
  for (const s of scored) {
    if (result.length >= count) break;
    if (!result.find(r => r.product.id === s.product.id)) result.push(s);
  }

  // Utente vergine (nessuna preferenza, nessun segnale): top rated
  const totalSignal =
    Object.keys(prefs || {}).filter(k => prefs[k]).length +
    purchases.length + loved.length + cart.length;
  if (result.length === 0 || totalSignal === 0) {
    return [...DB.products]
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, count)
      .map(p => ({
        product: p,
        score: p.rating || 0,
        reasons: ['fra i piu amati della boutique']
      }));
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

/* ─── Persistenza delle selezioni + rilevamento "taste shift" ────────
 *
 * Il problema da risolvere:
 *  - I 4 profumi al -15% (welcome selection) devono essere LOCKED:
 *    scelti UNA VOLTA sulle preferenze dell'onboarding, mai piu' cambiati.
 *  - I 6 "altri scelti dall'AI" devono essere stabili tra una visita e
 *    l'altra, e cambiare SOLO quando l'AI rileva un cambio reale di
 *    gusto (nuova famiglia dominante, set di note molto diverso).
 *
 * Architettura:
 *  - user.welcome_selection_ids: array di 4 ID, immutabile dal momento
 *    della prima selezione (al primo /for-you dopo onboarding).
 *  - user.ai_picks_ids: array di IDs, sostituiti SOLO se la "taste
 *    signature" cambia significativamente rispetto a user.ai_picks_taste.
 *  - user.ai_picks_taste: snapshot di top family + top notes salvato
 *    quando l'array e' stato calcolato l'ultima volta. Lo confrontiamo
 *    a ogni richiesta per decidere se rigenerare.
 */

function computeTasteSnapshot(affinity) {
  const topFamily = Object.entries(affinity.familyFreq)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const topNotes = Object.entries(affinity.noteFreq)
    .sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n]) => n);
  const totalSignals =
    Object.values(affinity.familyFreq).reduce((s, v) => s + v, 0) +
    Object.values(affinity.noteFreq).reduce((s, v) => s + v, 0);
  return { top_family: topFamily, top_notes: topNotes, total_signals: totalSignals };
}

/**
 * Decide se serve rigenerare il set degli "AI picks":
 *  - se non e' mai stato calcolato → si'
 *  - se la famiglia dominante e' cambiata → si' (cambio di gusto netto)
 *  - se l'overlap delle top 5 note e' < 60% rispetto a prima → si'
 *  - se i segnali totali sono raddoppiati rispetto a prima → si'
 *  - altrimenti → no, restituisci la selezione esistente.
 */
function shouldRefreshAiPicks(currentTaste, storedTaste, storedIds) {
  if (!storedTaste || !storedIds || storedIds.length === 0) return true;
  if (currentTaste.top_family && storedTaste.top_family &&
      currentTaste.top_family !== storedTaste.top_family) {
    return true;
  }
  const cur = new Set(currentTaste.top_notes || []);
  const sto = new Set(storedTaste.top_notes || []);
  if (cur.size >= 5 && sto.size >= 3) {
    const overlap = [...cur].filter(n => sto.has(n)).length;
    if (overlap / Math.max(cur.size, sto.size) < 0.6) return true;
  }
  if (currentTaste.total_signals >= 4 && storedTaste.total_signals > 0 &&
      currentTaste.total_signals >= storedTaste.total_signals * 2) {
    return true;
  }
  return false;
}

/** Persiste i campi sull'utente — best effort, ignora errori se DB offline. */
async function persistUserFields(user, fields) {
  if (!isConnected() || !user._id) return;
  try {
    await col('users').updateOne(
      { _id: typeof user._id === 'string' ? new ObjectId(user._id) : user._id },
      { $set: fields }
    );
  } catch { /* ignore */ }
}

/** Hydrata una lista di ID in oggetti prodotto completi (preserva l'ordine). */
function hydrateProductIds(ids) {
  if (!Array.isArray(ids)) return [];
  return ids
    .map(id => DB.products.find(p => p.id === id))
    .filter(Boolean);
}

/**
 * Calcola il match score di un singolo prodotto rispetto al profilo.
 *
 * Usa tutte le preferenze raccolte all'onboarding (anche se non c'e' ancora
 * uno storico) cosi' funziona dal momento zero. Restituisce un punteggio
 * grezzo (0-N) e i motivi del match.
 */
function scoreProductForUser(product, affinity) {
  const { prefs, viewed, cart, noteFreq, familyFreq } = affinity;
  let score = 0;
  const reasons = [];

  // 1. Famiglia preferita (peso alto: arriva direttamente dall'onboarding)
  if (prefs.favorite_family && product.category === prefs.favorite_family) {
    score += 3.5;
    reasons.push(`la tua famiglia preferita (${product.category})`);
  } else if (product.category && familyFreq[product.category] > 0) {
    score += Math.min(familyFreq[product.category] * 1.2, 2.5);
    if (!reasons.length) reasons.push(`famiglia ${product.category}`);
  }

  // 2. Note che ricorrono nei tuoi segnali
  if (product.notes) {
    const allNotes = [
      ...(product.notes.top || []),
      ...(product.notes.heart || []),
      ...(product.notes.base || []),
    ];
    const matchedNotes = [];
    let noteScore = 0;
    for (const n of allNotes) {
      const k = String(n).toLowerCase();
      const w = noteFreq[k] || 0;
      if (w > 0) {
        noteScore += Math.min(w * 0.7, 2);
        if (matchedNotes.length < 2) matchedNotes.push(n);
      }
    }
    score += Math.min(noteScore, 4);
    if (matchedNotes.length > 0) {
      reasons.push(`note che ami: ${matchedNotes.join(', ')}`);
    }
  }

  // 3. Genere (il filtro hard precede lo scoring: qui solo conferma il match).
  //    Match esatto: +1.2. Unisex compatibile con uomo o donna: +0.6
  //    (presente ma con peso inferiore rispetto a un match esatto).
  if (prefs.gender && product.gender) {
    if (product.gender === prefs.gender) score += 1.2;
    else if (product.gender === 'unisex') score += 0.6;
  }

  // 4. Budget
  if (prefs.budget && product.price) {
    if (product.price <= prefs.budget) {
      score += 1.5;
      reasons.push(`nel tuo budget €${prefs.budget}`);
    } else if (product.price <= prefs.budget * 1.3) {
      score += 0.3; // tolleranza
    }
  }

  // 5. Occasione (matcha con i tag del prodotto se presenti)
  if (prefs.favorite_occasion && Array.isArray(product.tags)) {
    const occasion = String(prefs.favorite_occasion).toLowerCase();
    const tags = product.tags.map(t => String(t).toLowerCase());
    if (tags.some(t => t.includes(occasion) || occasion.includes(t))) {
      score += 0.8;
      reasons.push(`per ${prefs.favorite_occasion}`);
    }
  }

  // 6. Stagione (matcha con i tag del prodotto se presenti)
  if (prefs.favorite_season && Array.isArray(product.tags)) {
    const season = String(prefs.favorite_season).toLowerCase();
    const tags = product.tags.map(t => String(t).toLowerCase());
    if (tags.some(t => t.includes(season))) {
      score += 0.6;
    }
  }

  // 7. Rating boost lieve (qualita' oggettiva)
  score += (product.rating || 4) * 0.25;

  // 8. Segnali comportamentali (storico): viste e carrello
  if (viewed?.find(v => v.id === product.id)) {
    score += 1.2;
    reasons.push('lo hai esplorato');
  }
  if (cart?.find(c => c.id === product.id)) score += 2;

  return { score, reasons };
}

/**
 * Score massimo teorico: lo usiamo per normalizzare in percentuale.
 * Aggiornare se aggiungo nuovi pesi sopra.
 */
const MAX_POSSIBLE_SCORE =
  3.5 +    // famiglia preferita
  4 +      // note
  1.2 +    // gender
  1.5 +    // budget
  0.8 +    // occasione
  0.6 +    // stagione
  5 * 0.25 + // rating max 5 * 0.25
  1.2 +    // viste
  2;       // carrello

function scoreToPct(score) {
  return Math.max(5, Math.min(99, Math.round((score / MAX_POSSIBLE_SCORE) * 100)));
}

/**
 * Calcola gli "AI picks" — fino a 6 raccomandazioni con match percentuale.
 * Funziona anche con sola onboarding (senza storico) perche' scoreProductForUser
 * pesa fortemente le preferenze esplicite (famiglia, budget, gender, ecc.).
 */
function pickAiHistory(affinity, excludeIds = [], count = 6) {
  // Cascata di filtri identica a pickForYou: gender (hard), avoid (hard),
  // famiglia+budget (hard se ≥10 candidati). Per gli AI picks il pool e'
  // gia' ridotto dalle 4 della welcome.
  const candidates = filterCandidatesCascade(affinity, excludeIds, count + 2);

  const scored = candidates
    .map(p => {
      const { score, reasons } = scoreProductForUser(p, affinity);
      return {
        product: p,
        score,
        match_pct: scoreToPct(score),
        reasons: reasons.slice(0, 3),
      };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, count);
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

    const startedMs = await ensureWelcomeWindow(user);
    const welcome = buildWelcomeOffer(startedMs);

    // ─── 1. WELCOME SELECTION (4 prodotti al -15%) ────────────────────
    //
    // Logica: e' LOCKED. Se l'utente ha gia' una selezione persistita
    // la restituiamo identica. Se non esiste la calcoliamo UNA volta
    // e la salviamo per sempre. Cosi' i 4 profumi scontati non cambiano
    // mai dopo la registrazione.
    let welcomePicks;
    let welcomeReasonsById = {};
    let wasJustLocked = false;

    /**
     * Verifica se la selezione bloccata e' ancora compatibile con le
     * preferenze attuali dell'utente. Restituisce false se anche solo un
     * prodotto viola gender o avoid_notes (es. perche' bloccato prima che
     * l'utente completasse l'onboarding). In quel caso si ri-blocca.
     */
    const isLockedSelectionValid = (hydrated) => {
      if (hydrated.length !== FOR_YOU_PRODUCT_COUNT) return false;
      const userGender = (affinity.prefs.gender || '').toLowerCase();
      const avoidNotes = (affinity.prefs.avoided_notes || []).map(s => String(s).toLowerCase());
      return hydrated.every(p =>
        isGenderCompatible(p, userGender) && !hasAvoidedNotes(p, avoidNotes)
      );
    };

    const savedIds = Array.isArray(user.welcome_selection_ids) ? user.welcome_selection_ids : [];
    const hydratedSaved = hydrateProductIds(savedIds);

    if (savedIds.length > 0 && isLockedSelectionValid(hydratedSaved)) {
      // Selezione bloccata valida: la usiamo cosi' com'e'
      welcomeReasonsById = user.welcome_selection_reasons || {};
      welcomePicks = hydratedSaved.map(p => ({
        product: p,
        score: 0,
        reasons: welcomeReasonsById[p.id] || [],
      }));
    } else {
      // Prima selezione OPPURE selezione vecchia non piu' compatibile
      // (genere o note evitate ora diversi): rigenera e ri-blocca.
      const picks = pickForYou(affinity, FOR_YOU_PRODUCT_COUNT);
      welcomePicks = picks;
      welcomeReasonsById = Object.fromEntries(picks.map(p => [p.product.id, p.reasons.slice(0, 3)]));
      const idsToLock = picks.map(p => p.product.id);
      await persistUserFields(user, {
        welcome_selection_ids: idsToLock,
        welcome_selection_reasons: welcomeReasonsById,
        welcome_selection_locked_at: new Date(),
      });
      wasJustLocked = true;
    }

    // Re-scoring live anche per la welcome selection: i prodotti restano
    // gli stessi (locked) ma la match % e i motivi del match si aggiornano
    // man mano che l'utente interagisce.
    const products = welcomePicks.map(({ product, reasons: savedReasons }) => {
      const { score, reasons: liveReasons } = scoreProductForUser(product, affinity);
      const reasons = liveReasons.length > 0 ? liveReasons : (savedReasons || []);
      const original = Number(product.price) || 0;
      const final = welcome.active ? discountedPrice(original, welcome.discount_pct) : original;
      const savings = Math.round((original - final) * 100) / 100;
      return {
        ...product,
        match_score: Number(score.toFixed(2)),
        match_pct: scoreToPct(score),
        match_reasons: reasons.slice(0, 3),
        original_price: original,
        discounted_price: final,
        discount_pct: welcome.active ? welcome.discount_pct : 0,
        savings,
        on_sale: welcome.active && savings > 0,
      };
    });

    // ─── 2. AI PICKS (6 altri profumi, taste-shift aware) ──────────────
    //
    // Logica: stabili tra una visita e l'altra. Si rigenerano SOLO quando
    // il "taste snapshot" (famiglia dominante + top note + segnali totali)
    // cambia significativamente rispetto a quello salvato.
    // Anche se i prodotti sono stabili, ricalcoliamo match score e motivi
    // contro l'affinita' corrente cosi' la % di match si aggiorna live.
    const excludeIds = welcomePicks.map(p => p.product.id);
    const currentTaste = computeTasteSnapshot(affinity);
    const storedTaste = user.ai_picks_taste || null;
    const storedAiIds = user.ai_picks_ids || [];

    const TARGET_AI_COUNT = 6;
    let aiPicksProducts;
    let aiPicksRefreshed = false;

    if (!shouldRefreshAiPicks(currentTaste, storedTaste, storedAiIds)) {
      aiPicksProducts = hydrateProductIds(storedAiIds)
        .filter(p => !excludeIds.includes(p.id));
    } else {
      aiPicksProducts = [];
    }

    // Fallback: se la lista salvata e' diventata troppo corta dopo i filtri
    // (es. perche' la welcome selection si e' sovrapposta), integra con
    // nuovi candidati o rigenera completamente.
    if (aiPicksProducts.length < TARGET_AI_COUNT) {
      const fresh = pickAiHistory(affinity, [...excludeIds, ...aiPicksProducts.map(p => p.id)], TARGET_AI_COUNT - aiPicksProducts.length);
      aiPicksProducts = [...aiPicksProducts, ...fresh.map(f => f.product)];
      const newIds = aiPicksProducts.map(p => p.id);
      await persistUserFields(user, {
        ai_picks_ids: newIds,
        ai_picks_taste: currentTaste,
        ai_picks_refreshed_at: new Date(),
      });
      aiPicksRefreshed = true;
    }

    // Re-score live ogni prodotto AI pick (match % aggiornata, motivi aggiornati)
    const aiPicks = aiPicksProducts.map(p => {
      const { score, reasons } = scoreProductForUser(p, affinity);
      return {
        ...p,
        match_score: Number(score.toFixed(2)),
        match_pct: scoreToPct(score),
        match_reasons: reasons.slice(0, 3),
      };
    });

    // ─── 3. METADATI + RISPOSTA ────────────────────────────────────────
    const signature = buildSelectionSignature(affinity, welcomePicks);
    const previousSignature = user.last_for_you_signature || null;
    await persistUserFields(user, {
      last_for_you_signature: signature,
      last_for_you_at: new Date(),
    });

    // Contatori coerenti per la pagina profilo (account) e per il box "based_on"
    const ONBOARDING_FIELDS = ['gender', 'favorite_family', 'budget', 'favorite_occasion', 'avoided_notes', 'mood'];
    const filledPrefsCount = ONBOARDING_FIELDS.filter(f => {
      const v = affinity.prefs?.[f];
      if (Array.isArray(v)) return v.length > 0;
      return v !== null && v !== undefined && v !== '';
    }).length;
    const totalOnboardingQuestions =
      affinity.prefs?.questions_total || ONBOARDING_FIELDS.length;

    const stats = {
      onboarding_answered: filledPrefsCount,
      onboarding_total: totalOnboardingQuestions,
      chat_messages: chatMessages.length,
      viewed: affinity.viewed.length,
      cart: affinity.cart.length,
      purchases: affinity.purchases.length,
    };

    const based_on = [];
    if (filledPrefsCount > 0) based_on.push(`${filledPrefsCount}/${totalOnboardingQuestions} risposte onboarding`);
    if (affinity.viewed.length > 0) based_on.push(`${affinity.viewed.length} profumi esplorati`);
    if (affinity.cart.length > 0) based_on.push('carrello in corso');
    if (affinity.purchases.length > 0) based_on.push(`${affinity.purchases.length} acquisti`);
    if (chatMessages.length > 0) based_on.push(`${chatMessages.length} messaggi con Aria`);

    res.json({
      user_id: String(user._id || user.id),
      user_name: user.name,
      products,
      ai_picks: aiPicks,
      ai_picks_meta: {
        refreshed_now: aiPicksRefreshed,
        last_refreshed_at: user.ai_picks_refreshed_at || (aiPicksRefreshed ? new Date().toISOString() : null),
        current_taste: currentTaste,
        stored_taste: storedTaste,
      },
      welcome_offer: welcome,
      welcome_locked: !wasJustLocked,
      welcome_locked_at: user.welcome_selection_locked_at || (wasJustLocked ? new Date().toISOString() : null),
      promo_code: 'WELCOME15',
      based_on,
      stats,                          // contatori coerenti per il profilo
      top_notes: currentTaste.top_notes,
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

    const startedMs = await ensureWelcomeWindow(user);
    const welcome = buildWelcomeOffer(startedMs);

    // Per le notifiche, non ricalcoliamo la selezione: confrontiamo il
    // taste corrente con quello dell'ultimo set di AI picks. Se cambia
    // significativamente compare la notifica "I tuoi suggerimenti sono
    // stati aggiornati", ovvero ci sara' un refresh reale alla prossima
    // visita di /for-you.
    const currentTaste = computeTasteSnapshot(affinity);
    const storedTaste = user.ai_picks_taste || null;
    const tasteShiftDetected = shouldRefreshAiPicks(currentTaste, storedTaste, user.ai_picks_ids || []);

    // La "signature" simulata: cambia solo quando si rileva uno shift reale
    const signature = tasteShiftDetected
      ? `shift::${currentTaste.top_family || 'none'}::${(currentTaste.top_notes || []).join(',')}`
      : (user.last_for_you_signature || 'stable');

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

/* ─── ROUTE: GET /personal-discounts/:userId ───────────────────────
 * Restituisce la mappa di sconti personali attivi per l'utente.
 * E' la stessa selezione di /for-you ridotta a (productId → discount),
 * cosi' catalog/product detail possono applicare lo stesso prezzo
 * scontato che si vede nella sezione Per Te.
 * ─────────────────────────────────────────────────────────────────── */

router.get('/personal-discounts/:userId', async (req, res) => {
  try {
    const user = await loadUser(req.params.userId);
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });

    const startedMs = await ensureWelcomeWindow(user);
    const welcome = buildWelcomeOffer(startedMs);

    // ─── Usa la welcome selection PERSISTITA, identica a /for-you ────
    // Se non esiste ancora (utente che non ha mai aperto /for-you) la
    // calcoliamo qui e la blocchiamo. Inoltre validiamo i prodotti
    // bloccati contro le preferenze attuali: se non sono piu' compatibili
    // (gender o avoid cambiati) li rigeneriamo.
    const chatMessages = await loadChatMessages(user);
    const affinity = collectAffinity(user, chatMessages);

    let lockedProducts;
    const savedIds = Array.isArray(user.welcome_selection_ids) ? user.welcome_selection_ids : [];
    const hydratedSaved = hydrateProductIds(savedIds);
    const userGender = (affinity.prefs.gender || '').toLowerCase();
    const avoidNotes = (affinity.prefs.avoided_notes || []).map(s => String(s).toLowerCase());
    const lockedStillValid =
      hydratedSaved.length === FOR_YOU_PRODUCT_COUNT &&
      hydratedSaved.every(p => isGenderCompatible(p, userGender) && !hasAvoidedNotes(p, avoidNotes));

    if (lockedStillValid) {
      lockedProducts = hydratedSaved;
    } else {
      const picks = pickForYou(affinity, FOR_YOU_PRODUCT_COUNT);
      lockedProducts = picks.map(p => p.product);
      const reasonsById = Object.fromEntries(picks.map(p => [p.product.id, p.reasons.slice(0, 3)]));
      await persistUserFields(user, {
        welcome_selection_ids: lockedProducts.map(p => p.id),
        welcome_selection_reasons: reasonsById,
        welcome_selection_locked_at: new Date(),
      });
    }

    const discounts = {};
    if (welcome.active) {
      for (const product of lockedProducts) {
        const original = Number(product.price) || 0;
        const final = discountedPrice(original, welcome.discount_pct);
        discounts[product.id] = {
          product_id: product.id,
          original_price: original,
          discounted_price: final,
          discount_pct: welcome.discount_pct,
          savings: Math.round((original - final) * 100) / 100,
          reason: 'welcome_offer',
        };
      }
    }

    res.json({
      discounts,
      product_ids: Object.keys(discounts),
      welcome_offer: welcome,
      promo_code: welcome.active ? 'WELCOME15' : null,
      refreshed_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[marketing/personal-discounts]', err);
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
