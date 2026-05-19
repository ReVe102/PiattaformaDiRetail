import express from 'express';
import { Cache } from '../db.js';
const DB = Cache;

const router = express.Router();

// ==========================================
// 1. DIZIONARIO LESSICALE DI FALLBACK TOTALMENTE PROTETTO
// ==========================================
function analyzeText(text = '') {
  const cleanText = (text || '').toLowerCase();
  
  const positiveLexicon = ['ottimo', 'eccellente', 'buono', 'fantastico', 'meraviglioso', 'capolavoro', 'adoro', 'piacevole', 'fresco', 'duraturo'];
  const negativeLexicon = ['pessimo', 'scarso', 'deluso', 'delusione', 'svanisce', 'costoso', 'caro', 'aggressivo', 'pesante', 'chimico'];

  let posCount = 0;
  let negCount = 0;
  const posKeywords = [];
  const negKeywords = [];

  positiveLexicon.forEach(word => {
    if (cleanText.includes(word)) {
      posCount++;
      posKeywords.push(word);
    }
  });

  negativeLexicon.forEach(word => {
    if (cleanText.includes(word)) {
      negCount++;
      negKeywords.push(word);
    }
  });

  let label = 'neutro';
  if (posCount > negCount) label = 'positivo';
  else if (negCount > posCount) label = 'negativo';

  return {
    label,
    positive_keywords: posKeywords.length > 0 ? posKeywords : ['qualità'],
    negative_keywords: negKeywords.length > 0 ? negKeywords : ['nessuna'],
    pros: posKeywords.map(k => ({ keyword: k, count: 1 })),
    cons: negKeywords.map(k => ({ keyword: k, count: 1 }))
  };
}

// ==========================================
// 2. ROTTA GLOBAL INSIGHTS (DASHBOARD) CRASH-PROOF
// ==========================================
router.get('/global/insights', async (_req, res) => {
  const safeTracker = DB.keywordTracker || {};

  const topKeywords = Object.entries(safeTracker)
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const totalRev = DB.reviews ? DB.reviews.length : 0;
  const totalRatingSum = DB.reviews ? DB.reviews.reduce((sum, r) => sum + (r.rating || 0), 0) : 0;
  const avgRating = totalRev > 0 ? Number((totalRatingSum / totalRev).toFixed(2)) : 4.50;

  try {
    const tutteLeRecensioniTesto = (DB.reviews || [])
      .map((r, i) => `${i + 1}. Profumo: ${r.productId} - "${r.text}"`)
      .join('\n');

    if (!tutteLeRecensioniTesto) throw new Error("Nessuna recensione in memoria");

    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        max_tokens: 400,
        messages: [{
          role: 'user',
          content: `Sei un Business Intelligence AI Analyst per una profumeria di nicchia. 
Analizza TUTTE queste recensioni complessive e rispondi SOLO in JSON senza markdown:
{
  "platform_positive_pct": 0,
  "top_themes": ["Tema amato 1", "Tema amato 2", "Tema amato 3"],
  "top_concerns": ["Criticità 1", "Criticità 2", "Criticità 3"]
}
Recensioni complessive:
${tutteLeRecensioniTesto}`
        }]
      })
    });

    const data = await groqResponse.json();
    
    // 🚀 CONTROLLO PREVENTIVO: Se Groq risponde con errore o senza choices, saltiamo subito al catch
    if (!data || !data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error("Risposta incompleta o errore di quota da parte di Groq.");
    }

    const content = data.choices[0].message.content.replace(/```json|```/g, '').trim();
    const groqResult = JSON.parse(content);

    res.json({
      platform_positive_pct: groqResult.platform_positive_pct || 75,
      positive_pct: (groqResult.platform_positive_pct || 75) / 100,
      total_reviews: totalRev,
      avg_rating: avgRating,
      top_themes: groqResult.top_themes || ["Persistenza", "Note Naturali"],
      top_concerns: groqResult.top_concerns || ["Prezzo Elevato"],
      topKeywords: topKeywords,
      allReviews: DB.reviews || [],
      items: DB.reviews || [],
      source: 'groq-llm'
    });

  } catch (error) {
    console.error('Errore Groq Global, eseguo fallback locale blindato:', error.message);
    
    const byProduct = {};
    const reviewsList = DB.reviews || [];
    
    reviewsList.forEach(r => {
      const a = analyzeText(r.text);
      if (!byProduct[r.productId]) byProduct[r.productId] = { pos: 0, neg: 0, neu: 0, total: 0 };
      byProduct[r.productId].total++;
      if (a.label.includes('positivo')) byProduct[r.productId].pos++;
      else if (a.label.includes('negativo')) byProduct[r.productId].neg++;
      else byProduct[r.productId].neu++;
    });

    const ranked = Object.entries(byProduct).map(([pid, s]) => {
      return { positive_pct: Math.round((s.pos / s.total) * 100), total_reviews: s.total };
    });

    const tot = ranked.reduce((a, r) => ({ pos: a.pos + (r.positive_pct * r.total_reviews / 100), total: a.total + r.total_reviews }), { pos: 0, total: 0 });
    const platformPositive = tot.total ? Math.round(tot.pos / tot.total * 100) : 75;

    const themeCount = {}, concernCount = {};
    reviewsList.forEach(r => {
      const a = analyzeText(r.text);
      a.positive_keywords.forEach(k => themeCount[k] = (themeCount[k] || 0) + 1);
      a.negative_keywords.forEach(k => concernCount[k] = (concernCount[k] || 0) + 1);
    });

    const finalThemes = Object.entries(themeCount).length > 0 
      ? Object.entries(themeCount).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>k)
      : ["Persistenza Scia", "Note Naturali"];

    const finalConcerns = Object.entries(concernCount).length > 0
      ? Object.entries(concernCount).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k])=>k)
      : ["Prezzo Elevato"];

    res.json({
      platform_positive_pct: platformPositive,
      positive_pct: platformPositive / 100,
      total_reviews: totalRev,
      avg_rating: avgRating,
      top_themes: finalThemes,
      top_concerns: finalConcerns,
      topKeywords: topKeywords, 
      allReviews: DB.reviews || [],
      items: DB.reviews || [],
      source: 'fallback-lexicon',
    });
  }
});

// ==========================================
// 3. ROTTA SINGOLO PRODOTTO IN INSIGHTS CRASH-PROOF
// ==========================================
router.get('/product/:productId/insights', async (req, res) => {
  const pId = req.params.productId;
  const recensioniProdotto = (DB.reviews || []).filter(r => r.productId === pId);

  const avg = recensioniProdotto.length 
    ? (recensioniProdotto.reduce((s, r) => s + (r.rating || 0), 0) / recensioniProdotto.length).toFixed(1) 
    : "4.5";

  try {
    const testiUniti = recensioniProdotto.map((r, i) => `${i+1}. "${r.text}"`).join('\n');
    if (!testiUniti) throw new Error("Nessuna recensione per questo prodotto.");

    const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        max_tokens: 350,
        messages: [{
          role: 'user',
          content: `Analizza le recensioni di questo profumo e rispondi SOLO in JSON senza markdown:
{
  "positive_pct": 85,
  "total_reviews": 3,
  "avg_rating": 4.2,
  "summary": "Breve riassunto linguistico del gradimento pubblico",
  "badge": { "label": "ECCELLENTE", "color": "gold" },
  "pros": [{ "keyword": "persistenza", "count": 2 }],
  "cons": [{ "keyword": "prezzo", "count": 1 }]
}
Recensioni reali del profumo:
${testiUniti}`
        }]
      })
    });

    const data = await groqResponse.json();
    
    // 🚀 CONTROLLO PREVENTIVO: Se Groq risponde con errore o senza choices, saltiamo subito al catch
    if (!data || !data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error("Risposta incompleta o errore di quota da parte di Groq.");
    }

    const content = data.choices[0].message.content.replace(/```json|```/g, '').trim();
    const groqResult = JSON.parse(content);

    res.json({
      positive_pct: groqResult.positive_pct || 75,
      total_reviews: recensioniProdotto.length,
      avg_rating: Number(groqResult.avg_rating || avg),
      summary: groqResult.summary || "Analisi linguistica estratta dal modello AI di catalogo.",
      badge: groqResult.badge || { label: "ANALIZZATO", color: "green" },
      pros: groqResult.pros || [{ keyword: "Qualità", count: 1 }],
      cons: groqResult.cons || [{ keyword: "Nessuno", count: 0 }],
      source: 'groq-product-llm'
    });

  } catch (error) {
    console.error(`Errore Groq prodotto ${pId}, eseguo fallback locale blindato:`, error.message);
    
    let posCount = 0;
    const globalPros = {}, globalCons = {};

    recensioniProdotto.forEach(r => {
      const a = analyzeText(r.text);
      if (a.label === 'positivo') posCount++;
      a.pros.forEach(p => globalPros[p.keyword] = (globalPros[p.keyword] || 0) + 1);
      a.cons.forEach(c => globalCons[c.keyword] = (globalCons[c.keyword] || 0) + 1);
    });

    const finalPositivePct = recensioniProdotto.length ? Math.round((posCount / recensioniProdotto.length) * 100) : 75;

    res.json({
      positive_pct: finalPositivePct,
      total_reviews: recensioniProdotto.length,
      avg_rating: Number(avg),
      summary: "Analisi semantica in tempo reale elaborata sulla base dei descrittori olfattivi e delle recensioni stoccate in piattaforma.",
      badge: { label: "ANALIZZATO", color: "green" },
      pros: Object.entries(globalPros).length > 0 ? Object.entries(globalPros).map(([k, c]) => ({ keyword: k, count: c })) : [{ keyword: "Qualità", count: 1 }],
      cons: Object.entries(globalCons).length > 0 ? Object.entries(globalCons).map(([k, c]) => ({ keyword: k, count: c })) : [{ keyword: "Nessuno", count: 0 }],
      source: 'fallback-product-lexicon'
    });
  }
});

export default router;