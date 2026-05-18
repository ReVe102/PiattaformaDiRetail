/**
 * Modulo 2: Multimodal AI Search (Profumeria)
 */
import express from 'express';
import { Cache } from '../db.js';
const DB = Cache;
import { callAI, getCLIPEmbedding, cosineSimilarity } from '../aiClient.js';

const router = express.Router();

const FAMILY_TOKENS = {
  floreale: ['floreal', 'fiore', 'fiori', 'rosa', 'iris', 'tuberos', 'gelsomin', 'mughett', 'peoni', 'mimosa'],
  orientale: ['orient', 'ambr', 'oud', 'incens', 'cuoi', 'tabacco', 'spezi', 'zafferan'],
  fresco: ['fresc', 'agrum', 'citric', 'estiv', 'estate', 'marin', 'mediterrane', 'limon', 'bergamott', 'cedrat', 'matcha'],
  legnoso: ['legno', 'legnos', 'patchoul', 'sandal', 'cedro', 'vetiver', 'muschio'],
  gourmand: ['gourmand', 'caffè', 'caffe', 'vaniglia', 'cacao', 'mandorl', 'caramel'],
};

const NOTE_KEYWORDS = ['oud','rosa','iris','vaniglia','caffè','caffe','tabacco','patchouli','cuoio','bergamotto','vetiver','sandalo','tuberosa','ambra','muschio','limone','cedro','matcha','peonia','gelsomino','mandorla'];
const OCCASION_KEYWORDS = ['serata','sera','giorno','ufficio','romant','elegant','estiv','invern','vacanza','formal'];

function hasNote(p, keyword) {
  if (!p.notes) return false;
  const all = [...(p.notes.top || []), ...(p.notes.heart || []), ...(p.notes.base || [])].join(' ').toLowerCase();
  return all.includes(keyword.toLowerCase());
}

function scoreProduct(product, intent) {
  let score = product.rating * 0.3;
  const hay = (product.name + ' ' + (product.brand || '') + ' ' + (product.description || '')).toLowerCase();

  for (const kw of intent.keywords || []) {
    if (hay.includes(kw)) score += 1.5;
  }
  if (intent.family && product.category === intent.family) score += 3;
  if (intent.gender && (product.gender === intent.gender || product.gender === 'unisex')) score += 1;
  if (intent.maxPrice && product.price <= intent.maxPrice) score += 0.8;
  for (const note of (intent.notes || [])) if (hasNote(product, note)) score += 2;
  return score;
}

function extractIntent(query) {
  const lower = (query || "").toLowerCase();
  const intent = { keywords: [], notes: [], occasions: [] };

  for (const [fam, tokens] of Object.entries(FAMILY_TOKENS)) {
    if (tokens.some(t => lower.includes(t))) { intent.family = fam; break; }
  }

  if (/(donna|femmin|signora)/.test(lower)) intent.gender = 'donna';
  else if (/(uomo|maschil|signore)/.test(lower)) intent.gender = 'uomo';
  else if (/unisex/.test(lower)) intent.gender = 'unisex';

  for (const n of NOTE_KEYWORDS) if (lower.includes(n)) intent.notes.push(n);
  for (const o of OCCASION_KEYWORDS) if (lower.includes(o)) intent.occasions.push(o);

  const stopwords = ['per','con','che','sono','una','uno','del','dei','della','dello','cerco','voglio','un','di','da','la','il'];
  intent.keywords = lower.replace(/[^a-zà-ù\s]/g, ' ').split(/\s+/).filter(t => t.length > 3 && !stopwords.includes(t));

  return intent;
}

// === INTERCETTAZIONE LOGICA DI TRACCIAMENTO PAROLE ===
function trackLiveQuery(text) {
  if (!text || !text.trim()) return;
  const searchText = text.trim().toLowerCase();
  
  // Tracciamo solo se la ricerca non è un papiro (massimo 5 parole)
  if (searchText.split(/\s+/).length <= 5) {
    const cleanKeyword = searchText.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "").trim();
    if (cleanKeyword) {
      Cache.keywordTracker = Cache.keywordTracker || {};
      Cache.keywordTracker[cleanKeyword] = (Cache.keywordTracker[cleanKeyword] || 0) + 1;
      console.log(`[KEYWORD TRACCIATA LIVE] Query: "${cleanKeyword}" | Totale: ${Cache.keywordTracker[cleanKeyword]}`);
    }
  }
}

router.post('/text', async (req, res) => {
  const { query = '' } = req.body;
  if (!query.trim()) return res.status(400).json({ error: 'query vuota' });

  const queryLower = query.toLowerCase().trim();

  // 1. Calcoliamo prima i risultati della ricerca nel catalogo
  const results = DB.products
      .map(p => {
        const nameLower = p.name.toLowerCase();
        const brandLower = (p.brand || '').toLowerCase();

        let score = 0;
        if (nameLower === queryLower) score += 30;           // match esatto nome
        if (nameLower.includes(queryLower)) score += 20;    // nome contiene query
        if (brandLower === queryLower) score += 20;         // match esatto brand
        if (brandLower.includes(queryLower)) score += 10;  // brand contiene query

        const { image_embedding, ...productSafeData } = p;
        return { ...productSafeData, _score: Number(score.toFixed(2)) };
      })
      .filter(p => p._score > 0)  // mostra solo risultati pertinenti
      .sort((a, b) => b._score - a._score)
      .slice(0, 10);

  // === 2. FILTRO DI SICUREZZA: TRACCIAMO LA PAROLA SOLO SE CI SONO PRODOTTI TROVATI ===
  if (results.length > 0) {
    trackLiveQuery(query);
  } else {
    console.log(`[SEARCH ANALYSIS] Ricerca vuota per "${queryLower}" - Non salvata nei Trend.`);
  }

  res.json({ mode: 'text', query, results, source: 'name-brand-search' });
});


router.post('/voice', async (req, res) => {
  const { transcript = '' } = req.body;
  if (!transcript) return res.status(400).json({ error: 'nessun transcript fornito' });

  // === ATTIVAZIONE INTEGRATA: TRACCIAMENTO LIVE RICERCA VOCALE ===
  trackLiveQuery(transcript);

  const intent = extractIntent(transcript);
  const results = DB.products
      .map(p => {
        let score = scoreProduct(p, intent);
        const { image_embedding, ...productSafeData } = p;
        return { ...productSafeData, _score: Number(score.toFixed(2)) };
      })
      .filter(p => p._score > 0.5)
      .sort((a, b) => b._score - a._score)
      .slice(0, 10);

  res.json({ mode: 'voice', transcript, intent, results, source: 'rule-based' });
});


router.post('/describe', async (req, res) => {
  const { description = '' } = req.body;
  if (!description.trim()) return res.status(400).json({ error: 'descrizione vuota' });

  // === ATTIVAZIONE INTEGRATA: TRACCIAMENTO LIVE STRUTTURA LIBERA ===
  trackLiveQuery(description);

  try {
    // Groq interpreta la descrizione libera dell'utente
    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        max_tokens: 300,
        messages: [{
          role: 'user',
          content: `Sei un esperto di profumeria. Un cliente descrive il profumo che cerca: "${description}"
          
Rispondi SOLO in JSON senza markdown con questi campi:
{
  "family": "floreale|orientale|fresco|legnoso|gourmand|null",
  "gender": "uomo|donna|unisex|null",
  "notes": ["nota1", "nota2"],
  "occasion": "serata|giorno|ufficio|vacanza|null",
  "keywords": ["parola1", "parola2"]
}`
        }]
      })
    });

    const groqData = await groqResponse.json();
    let extracted = {};
    try {
      const text = groqData.choices[0].message.content.replace(/```json|```/g, '').trim();
      extracted = JSON.parse(text);
    } catch {
      extracted = {};
    }

    console.log('Describe extracted:', extracted);

    // Costruisci intent combinando AI + rule-based
    const enrichedQuery = [
      extracted.family,
      extracted.gender,
      extracted.occasion,
      ...(extracted.keywords || []),
      ...(extracted.notes || []),
      description
    ].filter(Boolean).join(' ');

    const intent = {
      ...extractIntent(enrichedQuery),
      family: extracted.family || undefined,
      gender: extracted.gender || undefined,
      notes: [...(extractIntent(description).notes), ...(extracted.notes || [])],
    };

    const results = DB.products
        .map(p => {
          let score = scoreProduct(p, intent);
          const { image_embedding, ...productSafeData } = p;
          return { ...productSafeData, _score: Number(score.toFixed(2)) };
        })
        .filter(p => p._score > 0.5)
        .sort((a, b) => b._score - a._score)
        .slice(0, 8);

    res.json({
      mode: 'describe',
      description,
      extracted,
      results,
      source: 'groq+rule-based'
    });

  } catch (error) {
    console.error('Errore ricerca descrizione:', error.message);
    res.status(500).json({ error: 'Errore interno' });
  }
});


router.post('/image', async (req, res) => {
  const { imageBase64, description = '', hint = '' } = req.body;
  if (!imageBase64) return res.status(400).json({ error: 'Manca immagine base64' });

  try {
    // 1. Pulizia base64 (rimuovi eventuale header data:image/...;base64,)
    const base64Clean = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');

    let mediaType = 'image/jpeg'; // default
    if (imageBase64.startsWith('data:image/png')) mediaType = 'image/png';
    else if (imageBase64.startsWith('data:image/webp')) mediaType = 'image/webp';

    // 2. Chiamata diretta all'API Anthropic con vision
    const anthropicResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        max_tokens: 300,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: `data:${mediaType};base64,${base64Clean}`
              }
            },
            {
              type: 'text',
              text: `Guarda questo flacone di profumo. Rispondi SOLO in JSON senza markdown con questi campi:
{
  "brand": "nome brand se leggibile, altrimenti null",
  "name": "nome profumo se leggibile, altrimenti null",
  "color": "colore dominante del flacone",
  "style": "elegante|fresco|orientale|sportivo|minimalista",
  "gender": "uomo|donna|unisex"
}`
            }
          ]
        }]
      })
    });

    const anthropicData = await anthropicResponse.json();

    let detected = {};
    try {
      console.log('Raw response:', JSON.stringify(anthropicData, null, 2));
      const text = anthropicData.choices[0].message.content.replace(/```json|```/g, '').trim();
      detected = JSON.parse(text);
    } catch (e) {
      console.warn('Vision response non parsabile:', e.message);
      console.warn('anthropicData era:', JSON.stringify(anthropicData, null, 2));
      detected = {};
    }

    // 4. Query arricchita con quello che il modello ha letto
    const enrichedQuery = [
      detected.brand,
      detected.name,
      detected.style,
      detected.color,
      detected.gender,
      description,
      hint
    ].filter(Boolean).join(' ');

    const intent = extractIntent(enrichedQuery);

    // 5. Vettore CLIP come segnale secondario
    const userImageVector = await getCLIPEmbedding(imageBase64);

    // 6. Scoring
    const results = DB.products.map(p => {
      let score = scoreProduct(p, intent);

      // Boost forte se vision ha riconosciuto brand o nome
      if (detected.brand && p.brand?.toLowerCase().includes(detected.brand.toLowerCase())) {
        score += 15;
      }
      if (detected.name && p.name?.toLowerCase().includes(detected.name.toLowerCase())) {
        score += 25;
      }

      // CLIP come supporto visivo secondario
      if (userImageVector && p.image_embedding && Array.isArray(p.image_embedding)) {
        const visualSim = cosineSimilarity(userImageVector, p.image_embedding);
        score += visualSim * 10;
      }

      const { image_embedding, ...productSafeData } = p;
      return { ...productSafeData, _score: Number(score.toFixed(2)) };
    });

    results.sort((a, b) => b._score - a._score);
const finalResults = results.slice(0, 6);

// Soglia minima per considerare il prodotto "trovato"
const SCORE_THRESHOLD = 30;
const bestScore = finalResults[0]?._score || 0;
const found = bestScore >= SCORE_THRESHOLD;

if (finalResults.length > 0) {
  console.log(` Miglior match: ${finalResults[0].name} (Score: ${finalResults[0]._score}) - Found: ${found}`);
}

res.json({
  mode: 'image',
  detected_attributes: detected,
  results: finalResults,
  found,
  message: found ? null : 'Prodotto non trovato nel catalogo.',
  source: 'vision+clip-hybrid'
});

  } catch (error) {
    console.error('Errore ricerca visiva:', error.message);
    res.status(500).json({ error: 'Errore interno del server durante la ricerca visiva' });
  }
});

export default router;