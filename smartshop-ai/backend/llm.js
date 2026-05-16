import axios from 'axios';


const DEFAULT_MODEL = 'gemini-2.5-flash';

// Modelli di fallback quando il principale è in overload.
const FALLBACK_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
];

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com';

function getApiKey() {
  return process.env.LLM_API_KEY || process.env.GEMINI_API_KEY || '';
}
function getModel() {
  return (process.env.LLM_MODEL || '').trim() || DEFAULT_MODEL;
}
function getBaseUrl() {
  return process.env.LLM_BASE_URL || GEMINI_BASE_URL;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function isRetryable(err) {
  const status = err.response?.status;
  if ([429, 500, 502, 503, 504].includes(status)) return true;
  const msg = String(err.response?.data?.error?.message || err.message || '').toLowerCase();
  if (msg.includes('overload') || msg.includes('high demand') || msg.includes('try again')) return true;
  if (err.code === 'ECONNRESET' || err.code === 'ETIMEDOUT') return true;
  return false;
}

function isOverloaded(err) {
  if (err.response?.status === 503) return true;
  const msg = String(err.response?.data?.error?.message || err.message || '').toLowerCase();
  return msg.includes('overload') || msg.includes('high demand');
}

export const llm = {
  isAvailable() { return !!getApiKey(); },
  provider() { return 'gemini'; },
  model()    { return getModel(); },

  diagnose() {
    const key = getApiKey();
    return {
      provider: 'gemini',
      model: getModel(),
      apiKeyPresent: !!key,
      apiKeyPreview: key ? key.slice(0, 6) + '…' + key.slice(-4) : null,
      baseUrl: getBaseUrl(),
      ready: this.isAvailable(),
    };
  },

  /**
   * @param {object} options
   * @param {string}  [options.responseMimeType] — passa 'application/json' per forzare Gemini
   *   a restituire JSON valido (JSON mode nativo). Elimina il rischio di output troncato/sporco.
   */
  async chat({
    system = '',
    messages = [],
    maxTokens = 1024,
    temperature = 0.4,
    maxRetries = 2,
    fallbackModels = true,
    responseMimeType = null,
  } = {}) {
    if (!this.isAvailable()) {
      const e = new Error('LLM non disponibile: LLM_API_KEY mancante in .env');
      e.code = 'not_configured';
      throw e;
    }

    const callOnce = (modelOverride) =>
      callGemini({ system, messages, maxTokens, temperature, modelOverride, responseMimeType });

    let lastErr;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await callOnce();
      } catch (err) {
        lastErr = err;
        if (!isRetryable(err) || attempt === maxRetries) break;
        const delayMs = 1000 * Math.pow(2, attempt);
        console.warn(`[llm] tentativo ${attempt + 1} fallito (${err.response?.status || err.code}), retry tra ${delayMs}ms`);
        await sleep(delayMs);
      }
    }

    if (fallbackModels && isOverloaded(lastErr)) {
      for (const altModel of FALLBACK_MODELS) {
        if (altModel === getModel()) continue;
        try {
          console.warn(`[llm] modello principale in overload, provo fallback: ${altModel}`);
          return await callOnce(altModel);
        } catch (err) {
          console.warn(`[llm] anche ${altModel} ha fallito: ${err.response?.status || err.message}`);
        }
      }
    }

    throw enrichError(lastErr, getModel());
  },
};

async function callGemini({ system, messages, maxTokens, temperature, modelOverride, responseMimeType }) {
  const model = modelOverride || getModel();
  const url = getBaseUrl() + '/v1beta/models/' + encodeURIComponent(model) + ':generateContent';

  const contents = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const generationConfig = { maxOutputTokens: maxTokens, temperature };
  // JSON mode nativo: Gemini garantisce JSON sintatticamente valido.
  if (responseMimeType) {
    generationConfig.responseMimeType = responseMimeType;
  }

  const body = { contents, generationConfig };
  if (system) body.systemInstruction = { parts: [{ text: system }] };

  const res = await axios.post(url, body, {
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': getApiKey(),
    },
    timeout: 30000,
  });

  const text = res.data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim() || '';
  const finishReason = res.data.candidates?.[0]?.finishReason || null;
  return { text, provider: 'gemini', model, finishReason, raw: res.data, usage: res.data.usageMetadata };
}

function enrichError(err, model) {
  const status = err.response?.status;
  const apiMessage = err.response?.data?.error?.message
    || err.response?.data?.error
    || err.message;

  let out;
  let code = 'unknown';

  if (status === 404) {
    code = 'model_not_found';
    out = new Error(
      `Gemini: modello "${model}" non trovato (404). ` +
      `Usa LLM_MODEL=gemini-2.5-flash (consigliato) oppure gemini-2.5-pro.`
    );
  } else if (status === 503 || isOverloaded(err)) {
    code = 'overloaded';
    out = new Error(`Gemini: modello "${model}" sovraccarico. ${apiMessage}`);
  } else if (status === 429) {
    code = 'rate_limited';
    out = new Error(`Gemini: rate limit superato (HTTP 429). ${apiMessage}`);
  } else if (status === 401 || status === 403) {
    code = 'auth_error';
    out = new Error(`Gemini: API key non valida o senza permessi (HTTP ${status}). ${apiMessage}`);
  } else {
    out = new Error(`Gemini (modello "${model}") ha risposto con errore: ${apiMessage}`);
  }

  out.code = code;
  out.status = status;
  out.provider = 'gemini';
  return out;
}

export function parseJsonReply(text) {
  if (!text) return null;
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = cleaned.search(/[{[]/);
  if (start < 0) return null;
  let depth = 0, end = -1, opened = cleaned[start];
  const closed = opened === '{' ? '}' : ']';
  for (let i = start; i < cleaned.length; i++) {
    if (cleaned[i] === opened) depth++;
    else if (cleaned[i] === closed) { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) return null;
  try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
}