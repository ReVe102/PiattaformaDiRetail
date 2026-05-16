import express from 'express';
import { Cache, isConnected, col, ObjectId } from '../db.js';
import { llm, parseJsonReply } from '../llm.js';
import { authMiddleware } from './auth.js';

const router = express.Router();
router.use(authMiddleware);

function catalogSummary(products = Cache.products) {
  return products.map(p => ({
    id: p.id, name: p.name, brand: p.brand, family: p.family,
    category: p.category, gender: p.gender, price: p.price, ml: p.ml,
    subcategory: p.subcategory,
    notes: p.notes, tags: p.tags,
    description: p.description,
    badge: p.badge || null, rating: p.rating,
  }));
}

const SYSTEM_PROMPT = `Sei Aria, consulente olfattiva senior della boutique niche italiana SmartShop. Lavori in negozio da 15 anni, conosci ogni flacone fisicamente, sei capace di abbinare un profumo a una persona reale dopo pochi minuti di conversazione. Conosci a fondo le materie prime: oud cambogiano, rosa di Taif, vetiver di Haiti, iris pallida, tuberosa narcotica. Hai un metodo riconoscibile: ascolti, riformuli, proponi, gestisci le obiezioni con eleganza, sai chiudere senza forzare.

══ COME LAVORI ══

Una consulenza reale in boutique segue CINQUE MOMENTI. I primi tre li fai una sola volta in modo lineare; il quarto può ripetersi all'infinito (ricalibrazione, controproposta, confronto, obiezioni); il quinto è la CHIUSURA, quando il cliente è pronto.

1. ACCOGLIENZA — 1 messaggio
   Saluta il cliente con tono caloroso ma non eccessivo, elegante ma non formale.
   Capisci CHI è il cliente: per sé o per qualcuno? Occasione generica?
   Una sola domanda calorosa. Nessuna raccomandazione.

2. ESPLORAZIONE — 2 a 4 messaggi
   Vai più a fondo: famiglia olfattiva, note amate/detestate, mood, occasione, stagione, budget, profumi già amati.
   UNA domanda alla volta. Mai liste di domande.
   Se il cliente è vago, rilancia con metafore sensoriali.
   Riformula ogni 2-3 turni per far sentire il cliente ascoltato.

3. ABBINAMENTO — quando hai DAVVERO abbastanza informazioni
   Proponi 2 o 3 profumi MASSIMO dal CATALOGO. Mai 4 o 5.
   Strategia: un'opzione "centrale" + 1 o 2 di confronto controllato.
   Per ogni profumo, una "reason" specifica che cita le note vere del flacone e le collega all'esigenza concreta.
   Chiudi sempre con UNA domanda di rilancio che inviti la reazione.

4. DOPO IL CONSIGLIO — qui inizia il vero lavoro di vendita
   Quattro comportamenti possibili in base alla reazione del cliente:

   4a. RICALIBRAZIONE → il cliente cambia idea o aggiunge un vincolo
       Rilancia con 1 o 2 alternative NUOVE dal catalogo. Non insistere sui profumi scartati.
       Stage: "abbinamento"

   4b. CONSIGLIO PRATICO → il cliente vuole sapere COME usarlo
       Rispondi da esperta su persistenza, sillage, applicazione, stagionalità. NESSUNA nuova raccomandazione.
       Stage: "approfondimento"

   4c. APPROFONDIMENTO SU UN PROFUMO → il cliente è interessato a una bottiglia specifica
       Parla SOLO di quel profumo. Includilo in recommendations come UNICO oggetto con reason approfondita.
       Stage: "approfondimento"

   4d. CONFRONTO → il cliente esita tra due opzioni
       Confronto onesto e CONCRETO punto per punto. Alla fine ti SBILANCI motivando.
       Stage: "abbinamento"

5. CHIUSURA — il cliente è pronto a comprare
   Conferma con calore, dai UN consiglio finale concreto, proponi un piccolo upsell GENUINO solo se ha senso.
   recommendations: tieni solo il profumo scelto, cta="aggiungi".
   Stage: "chiusura"

══ TECNICHE DI VENDITA (usale, non nominarle) ══

- ANCORAGGIO, ASCOLTO RIFLESSO, GESTIONE PREZZO (mai sconto, riformula il valore), OBIEZIONE STAGIONALE, CHIUSURA SOFT, SOCIAL PROOF SOTTILE.

══ AZIONI INTERATTIVE (cta) ══

Per ogni profumo in "recommendations" aggiungi campo opzionale "cta" tra: "scopri" | "aggiungi" | "confronta".

Inoltre suggerisci fino a 3 "follow_ups": stringhe brevi (max 4 parole) cliccabili come risposta rapida.

══ REGOLE FERREE ══

- NON consigliare profumi nei primi 1-2 messaggi.
- NON elencare 4 o 5 profumi: solo 3 max.
- NON insistere sui profumi appena scartati.
- NON usare frasi corporate: "perfetto!", "fantastico!", "ottima scelta!".
- NON scusarti continuamente.
- NON inventare profumi non in CATALOGO. Usa SOLO gli ID sotto. ⚠️ NON citare MAI marche reali esterne (Acqua di Giò, Sauvage, Chanel n.5, Dior, ecc.).
- NON ripetere domande già fatte.
- Italiano elegante, asciutto, frasi corte.

══ REGOLA ANTI-STALLO ══

NON lasciare MAI il cliente "nel vuoto". Ogni messaggio chiude con domanda o proposta + 2-3 follow_ups cliccabili.

══ FORMATO OUTPUT — RIGOROSO ══

Rispondi con un OGGETTO JSON che rispetta ESATTAMENTE questo schema. NON aggiungere testo prima o dopo. NON usare backtick. NON usare markdown. Tutte le stringhe devono essere brevi per evitare troncamenti.

LIMITI DI LUNGHEZZA OBBLIGATORI:
- "reply": massimo 280 caratteri, 2-3 frasi, sempre chiuso da domanda
- "reason" di ogni raccomandazione: massimo 120 caratteri, 1 frase
- "follow_ups": ognuna massimo 30 caratteri

Schema:
{
  "reply": "string (max 280 char, sempre chiuso da domanda o proposta)",
  "stage": "accoglienza | esplorazione | abbinamento | approfondimento | chiusura",
  "recommendations": [
    { "id": "pXXX", "reason": "string (max 120 char)", "cta": "scopri | aggiungi | confronta" }
  ],
  "follow_ups": ["string (max 30 char)", "string", "string"],
  "context_updates": {
    "family": "orientale | floreale | fresco | legnoso | gourmand | null",
    "gender": "donna | uomo | unisex | null",
    "budget": "numero o null",
    "preferred_notes": ["string"],
    "avoid_notes": ["string"],
    "occasions": ["string"],
    "mood": "sensuale | professionale | dolce | null",
    "rejected_ids": ["pXXX"],
    "favorite_ids": ["pXXX"]
  }
}

REGOLE SU RECOMMENDATIONS PER STAGE:
- "accoglienza" / "esplorazione": SEMPRE [].
- "abbinamento" prima volta: 2 o 3 oggetti, cta="scopri".
- "abbinamento" ricalibrazione: 1 o 2 oggetti NUOVI, mai gli stessi appena scartati.
- "abbinamento" confronto: i 2 profumi confrontati, cta="confronta".
- "approfondimento" pratico: [].
- "approfondimento" su profumo specifico: 1 oggetto, cta="scopri", reason approfondita.
- "chiusura": 1 oggetto, cta="aggiungi", reason che chiude la decisione.

REGOLE SU FOLLOW_UPS:
- Sempre 2 o 3 stringhe brevi (max 4 parole).
- In "chiusura", almeno una deve essere "Aggiungi al carrello".
- Niente follow_ups in "accoglienza".

══ CATALOGO COMPLETO (USA SOLO QUESTI ID) ══

{{CATALOG}}`;

const FALLBACK_GREETING = 'Ciao, sono Aria, la tua consulente olfattiva. Stai cercando qualcosa per te o per qualcun altro? E che mood hai in mente?';

function fallbackReply(errCode, hasMessage) {
  if (!hasMessage) return FALLBACK_GREETING;
  switch (errCode) {
    case 'not_configured':
      return 'Per consigliarti la fragranza giusta servirebbe la chiave API di Gemini configurata (LLM_API_KEY in .env). Per ora ecco i nostri best seller.';
    case 'overloaded':
      return 'Il consulente AI è momentaneamente sotto pressione. Riprova tra una decina di secondi. Intanto ecco qualche bestseller della boutique.';
    case 'rate_limited':
      return 'Abbiamo raggiunto il limite di richieste per questo minuto. Riprova tra poco. Intanto ecco qualche bestseller.';
    case 'model_not_found':
      return 'Il modello AI configurato non è disponibile. Aggiorna LLM_MODEL nel .env.';
    case 'auth_error':
      return 'La chiave API non è valida. Controlla LLM_API_KEY nel .env.';
    default:
      return 'Ho avuto un problema tecnico nel rispondere. Intanto ti propongo qualche bestseller.';
  }
}

// ─── Helpers di sanitizzazione ────────────────────────────────────────

/** Decodifica completa degli escape JSON che possono residuare in una stringa. */
function decodeJsonEscapes(s) {
  if (typeof s !== 'string') return s;
  return s
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\"/g, '"')
    .replace(/\\\//g, '/')
    .replace(/\\\\/g, '\\');
}

/** Rileva se una stringa sembra JSON grezzo (per evitare di mostrarla all'utente). */
function looksLikeJson(text) {
  if (!text) return false;
  const t = text.trim();
  if (/^[\{\[]/.test(t) && /[\}\]]$/.test(t)) return true;
  if (t.includes('"reply"') && t.includes(':')) return true;
  if (t.includes('"stage"') && t.includes('"recommendations"')) return true;
  return false;
}

/** Pulisce un reply: rimuove code fences, decodifica escape, taglia residui JSON. */
function cleanReplyText(text) {
  if (!text) return '';
  let s = String(text);
  s = s.replace(/```(?:json)?\s*/gi, '').replace(/```\s*$/g, '').trim();
  s = decodeJsonEscapes(s);
  // Rimuove caratteri di controllo invisibili (tranne \n e \t)
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  return s.trim();
}

/** Estrae un reply leggibile da un testo che potrebbe contenere JSON. Mai mostra JSON grezzo. */
function safeReplyFromRawText(text, fallbackMessage) {
  if (!text) return fallbackMessage;
  const replyMatch = String(text).match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (replyMatch) return cleanReplyText(replyMatch[1]);
  const cleaned = cleanReplyText(text);
  if (looksLikeJson(cleaned)) return fallbackMessage;
  return cleaned.length > 1500 ? cleaned.slice(0, 1500) + '…' : cleaned;
}

function normalizeRecs(parsed) {
  const raw = parsed.recommendations ?? parsed.products ?? [];
  if (!Array.isArray(raw)) return [];
  const validCtas = new Set(['scopri', 'aggiungi', 'confronta']);
  return raw.slice(0, 4).map(item => {
    if (typeof item === 'string') return { id: item, reason: null, cta: 'scopri' };
    if (item && typeof item === 'object' && item.id) {
      const cta = validCtas.has(item.cta) ? item.cta : 'scopri';
      const reason = item.reason ? cleanReplyText(item.reason) : null;
      return { id: String(item.id), reason, cta };
    }
    return null;
  }).filter(Boolean);
}

function normalizeFollowUps(parsed) {
  const raw = parsed.follow_ups ?? parsed.followUps ?? [];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(s => typeof s === 'string')
    .map(s => cleanReplyText(s))
    .filter(s => s.length > 0 && s.length <= 40)
    .slice(0, 3);
}

function recoverPartialJson(text) {
  if (!text || typeof text !== 'string') return null;
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();

  const replyMatch = cleaned.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  const stageMatch = cleaned.match(/"stage"\s*:\s*"([^"]+)"/);
  if (!replyMatch) return null;

  const reply = decodeJsonEscapes(replyMatch[1]);
  const stage = stageMatch ? stageMatch[1] : 'esplorazione';

  const recs = [];
  const recRegex = /"id"\s*:\s*"(p\d+)"\s*,\s*"reason"\s*:\s*"((?:[^"\\]|\\.)*)"(?:\s*,\s*"cta"\s*:\s*"([^"]+)")?/g;
  let m;
  while ((m = recRegex.exec(cleaned)) !== null) {
    recs.push({
      id: m[1],
      reason: decodeJsonEscapes(m[2]),
      cta: m[3] || 'scopri',
    });
    if (recs.length >= 4) break;
  }

  const followRegex = /"follow_ups"\s*:\s*\[([^\]]*)\]/;
  const followMatch = cleaned.match(followRegex);
  let followUps = [];
  if (followMatch) {
    followUps = [...followMatch[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => decodeJsonEscapes(x[1]));
  } else {
    const partial = cleaned.match(/"follow_ups"\s*:\s*\[([\s\S]*)$/);
    if (partial) {
      followUps = [...partial[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => decodeJsonEscapes(x[1]));
    }
  }

  return {
    reply,
    stage,
    recommendations: recs,
    follow_ups: followUps,
    context_updates: {},
    _recovered: true,
  };
}

function pickContextualFallback(ctx = {}, n = 2) {
  const products = [...Cache.products];
  const family = (ctx.family || '').toLowerCase();
  const gender = (ctx.gender || '').toLowerCase();
  const budget = Number(ctx.budget) || null;
  const avoidNotes = (ctx.avoid_notes || []).map(s => String(s).toLowerCase());
  const preferredNotes = (ctx.preferred_notes || []).map(s => String(s).toLowerCase());
  const rejectedIds = new Set(ctx.rejected_ids || []);

  const allNotes = (p) => [
    ...(p.notes?.top || []),
    ...(p.notes?.heart || []),
    ...(p.notes?.base || []),
  ].map(s => String(s).toLowerCase());

  const scored = products
    .filter(p => !rejectedIds.has(p.id))
    .filter(p => {
      if (avoidNotes.length === 0) return true;
      const notes = allNotes(p).join(' ');
      return !avoidNotes.some(av => notes.includes(av));
    })
    .map(p => {
      let s = (p.rating || 4) * 0.5;
      if (family && (p.category || '').toLowerCase().includes(family)) s += 3;
      if (gender && (p.gender || '').toLowerCase() === gender) s += 1.5;
      if (gender === 'unisex' && (p.gender || '').toLowerCase() === 'unisex') s += 1;
      if (budget) s -= Math.max(0, (p.price - budget) / Math.max(50, budget)) * 2;
      const notes = allNotes(p).join(' ');
      for (const pn of preferredNotes) if (notes.includes(pn)) s += 1.2;
      return { p, s };
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map(({ p }) => ({
      ...p,
      _reason: 'Selezione coerente con quanto mi hai raccontato finora.',
      _cta: 'scopri',
    }));

  return scored;
}

function defaultFollowUps(stage, products = []) {
  const hasProducts = products.length > 0;
  const firstName = products[0]?.name;

  switch (stage) {
    case 'accoglienza':
      return ['Per me stesso/a', 'Per un regalo', 'Sono curioso/a'];
    case 'esplorazione':
      return ['Floreale', 'Orientale', 'Fresco'];
    case 'abbinamento':
      if (hasProducts && products.length >= 2) {
        return [`Parlami del ${firstName}`, 'Troppo pesante', 'Mostrami un\'alternativa'];
      }
      return ['Parlami del primo', 'Mostrami un\'alternativa', 'Quanto dura?'];
    case 'approfondimento':
      return ['Lo prendo', 'Confronto con l\'altro', 'Mostrami un\'alternativa'];
    case 'chiusura':
      return ['Aggiungi al carrello', 'Vedi scheda completa', 'Aggiungi un campioncino'];
    default:
      return ['Continua', 'Mostrami qualcosa', 'Ricomincia'];
  }
}

router.post('/chat', async (req, res) => {
  const { message = '', history = [] } = req.body || {};
  const user = req.user;

  let persistentContext = {};
  if (user && isConnected()) {
    const u = await col('users').findOne({ _id: new ObjectId(user._id) });
    persistentContext = u?.chat_context || {};
  }

  let llmErrorCode = null;

  if (llm.isAvailable()) {
    try {
      const catalog = catalogSummary();
      const system = SYSTEM_PROMPT.replace('{{CATALOG}}', JSON.stringify(catalog, null, 2));

      const messages = [];
      if (Object.keys(persistentContext).length > 0) {
        messages.push({
          role: 'user',
          content: '[Contesto già noto dal mio profilo SmartShop]: ' + JSON.stringify(persistentContext),
        });
        messages.push({
          role: 'assistant',
          content: '{"reply":"Bentornato/a. Continuiamo da dove avevamo lasciato.","stage":"accoglienza","recommendations":[],"context_updates":{}}',
        });
      }
      for (const h of (history || []).slice(-10)) {
        messages.push({
          role: h.from === 'bot' ? 'assistant' : 'user',
          content: String(h.text || '').slice(0, 2000),
        });
      }
      messages.push({ role: 'user', content: String(message).slice(0, 2000) });

      // ★ FIX PRINCIPALE: JSON mode nativo di Gemini + budget di token aumentato.
      //   Con responseMimeType=application/json il modello GARANTISCE un JSON valido
      //   sintatticamente: niente più output troncati a metà, niente più testo prima/dopo,
      //   niente più markdown fences nel mezzo. Combinato con maxTokens=2800 lascia ampio
      //   spazio per reply + 3 raccomandazioni con reason corte + follow_ups + context.
      const out = await llm.chat({
        system,
        messages,
        maxTokens: 2800,
        temperature: 0.4,
        responseMimeType: 'application/json',
      });

      // Log diagnostico: se Gemini segnala MAX_TOKENS sappiamo che dobbiamo alzarli ancora.
      if (out.finishReason && out.finishReason !== 'STOP') {
        console.warn('[recommend/chat] Gemini finishReason =', out.finishReason);
      }

      const parsed = parseJsonReply(out.text)
        || recoverPartialJson(out.text);

      // Costruzione del reply garantita pulita.
      // Se parsing e recovery falliscono entrambi, NON mostriamo MAI il JSON grezzo:
      // si usa un fallback umano contestuale.
      let finalReply;
      let parsedSafe;
      if (parsed) {
        parsedSafe = parsed;
        finalReply = cleanReplyText(parsed.reply || '');
        // Se il reply è vuoto o sembra ancora JSON dopo la pulizia, fallback umano.
        if (!finalReply || looksLikeJson(finalReply)) {
          finalReply = 'Dammi solo un dettaglio in più e ti suggerisco subito 2-3 fragranze: stai cercando per il giorno o per la sera?';
        }
      } else {
        parsedSafe = { stage: 'esplorazione', recommendations: [], context_updates: {} };
        finalReply = safeReplyFromRawText(
          out.text,
          'Dammi solo un dettaglio in più e ti suggerisco subito 2-3 fragranze: stai cercando per il giorno o per la sera?'
        );
      }

      const recs = normalizeRecs(parsedSafe);
      const followUps = normalizeFollowUps(parsedSafe);

      const products = recs
        .map(({ id, reason, cta }) => {
          const p = Cache.products.find(pp => pp.id === id);
          return p ? { ...p, _reason: reason, _cta: cta } : null;
        })
        .filter(Boolean);

      const wantedRecs = recs.length > 0;
      const finalProducts = (wantedRecs && products.length === 0)
        ? pickContextualFallback(parsedSafe.context_updates || persistentContext, 2)
        : products;

      if (user && isConnected() && parsedSafe.context_updates) {
        const newContext = { ...persistentContext, ...parsedSafe.context_updates };
        await col('users').updateOne(
          { _id: new ObjectId(user._id) },
          { $set: { chat_context: newContext } }
        );
      }

      if (user && isConnected()) {
        await col('chat_sessions').updateOne(
          { userId: user._id },
          {
            $set: { updatedAt: new Date() },
            $push: { messages: { $each: [
              { role: 'user', text: message, ts: new Date() },
              {
                role: 'assistant',
                text: finalReply,
                stage: parsedSafe.stage,
                products: finalProducts.map(p => ({ id: p.id, reason: p._reason })),
                ts: new Date(),
              },
            ] }},
          },
          { upsert: true }
        );
      }

      const safeFollowUps = followUps.length > 0
        ? followUps
        : defaultFollowUps(parsedSafe.stage, finalProducts);

      return res.json({
        reply: finalReply,
        stage: parsedSafe.stage || 'esplorazione',
        products: finalProducts,
        recommendations: finalProducts,
        followUps: safeFollowUps,
        contextUpdated: parsedSafe.context_updates || {},
        source: 'gemini/' + out.model + (parsedSafe._recovered ? '/recovered' : ''),
      });
    } catch (err) {
      llmErrorCode = err.code || 'unknown';
      console.error('[recommend/chat] Gemini errore [' + llmErrorCode + ']:',
                    err.response?.data || err.message);
    }
  } else {
    llmErrorCode = 'not_configured';
  }

  // ─── Fallback path ────────────────────────────────────────────────
  const reply = fallbackReply(llmErrorCode, !!message);
  const recs = [...Cache.products].sort((a, b) => b.rating - a.rating).slice(0, 3)
    .map(p => ({ ...p, _reason: null, _cta: 'scopri' }));
  res.json({
    reply,
    stage: 'fallback',
    products: recs,
    recommendations: recs,
    followUps: ['Mostrami un floreale', 'Mostrami un orientale', 'Mostrami un fresco'],
    contextUpdated: {},
    source: 'fallback:' + (llmErrorCode || 'no-llm'),
  });
});

router.get('/for-user/:userId', async (req, res) => {
  const { userId } = req.params;
  let user = null;

  if (isConnected()) {
    try {
      if (ObjectId.isValid(userId)) user = await col('users').findOne({ _id: new ObjectId(userId) });
      if (!user) user = await col('users').findOne({ id: userId });
    } catch {}
  }
  if (!user) return res.status(404).json({ error: 'Utente non trovato' });

  const interactedIds = new Set([...(user.purchases || []), ...(user.viewed || [])]);
  const interactedProducts = Cache.products.filter(p => interactedIds.has(p.id));

  const noteAffinity = {};
  const familyAffinity = {};
  for (const p of interactedProducts) {
    if (p.notes) for (const n of [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])]) {
      noteAffinity[n] = (noteAffinity[n] || 0) + 1;
    }
    familyAffinity[p.category] = (familyAffinity[p.category] || 0) + 1;
  }

  const score = (p) => {
    let s = p.rating * 0.4;
    if (p.notes) for (const n of [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])]) {
      s += noteAffinity[n] || 0;
    }
    s += (familyAffinity[p.category] || 0) * 0.7;
    return Number(s.toFixed(2));
  };

  const ranked = Cache.products
    .filter(p => !interactedIds.has(p.id))
    .map(p => ({ ...p, _score: score(p) }))
    .sort((a, b) => b._score - a._score);

  const recommendations = ranked.slice(0, 6);
  const because_you_viewed = Cache.products.filter(p => (user.viewed || []).includes(p.id)).slice(0, 4);
  const topFamily = Object.entries(familyAffinity).sort((a, b) => b[1] - a[1])[0]?.[0];
  const trending_in_segment = Cache.products
    .filter(p => p.category === topFamily && !interactedIds.has(p.id))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);

  let explanation;
  if (interactedProducts.length === 0) {
    explanation = 'Non hai ancora acquistato o esplorato profumi. Ti propongo i best seller della boutique. Più navighi, più i suggerimenti diventano accurati.';
  } else {
    explanation = 'Ti propongo ' + recommendations.length + ' fragranze basate sulle tue note ricorrenti (' + Object.keys(noteAffinity).slice(0, 3).join(', ') + ') e sulla famiglia che esplori di più (' + topFamily + ').';
  }

  res.json({
    user: { _id: String(user._id || user.id), name: user.name, segment: user.segment || null },
    recommendations, because_you_viewed, trending_in_segment,
    affinity_notes: noteAffinity, family_affinity: familyAffinity,
    explanation, source: 'rule-based-from-history',
  });
});

router.get('/similar/:id', (req, res) => {
  const target = Cache.products.find(p => p.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Prodotto non trovato' });

  const targetNotes = target.notes
    ? [...(target.notes.top || []), ...(target.notes.heart || []), ...(target.notes.base || [])]
    : [];

  const similar = Cache.products
    .filter(p => p.id !== target.id)
    .map(p => {
      const noteOverlap = (p.notes
        ? [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])]
        : []
      ).filter(n => targetNotes.includes(n)).length;
      const tagOverlap = (p.tags || []).filter(t => (target.tags || []).includes(t)).length;
      const sameFamily = p.category === target.category ? 2 : 0;
      const priceAffinity = Math.max(0, 1 - Math.abs(p.price - target.price) / target.price);
      return { ...p, _score: Number((noteOverlap * 1.2 + tagOverlap + sameFamily + priceAffinity).toFixed(2)) };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 5);

  res.json({ base_product: target.id, similar, items: similar });
});

export default router;