import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs'; // Aggiunto fs per il controllo esistenza

import { connectDB, isConnected, Cache } from './db.js';
import { llm } from './llm.js';

import authRouter, { authMiddleware } from './routes/auth.js';
import productsRouter from './routes/products.js';
import recommendRouter from './routes/recommend.js';
import searchRouter from './routes/search.js';
import sentimentRouter from './routes/sentiment.js';
import marketingRouter from './routes/marketing.js';
import trendsRouter from './routes/trends.js';
import pricingRouter from './routes/pricing.js';
import shopRouter from './routes/shop.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Definiamo correttamente il percorso delle immagini
// Torniamo indietro da 'backend' ed entriamo in 'frontend/public/images'
const imagesPath = join(__dirname, '..', 'frontend', 'public', 'images');

const app = express();
const PORT = process.env.PORT || 4100;

export { Cache };
export const DB = new Proxy({}, {
  get(_t, prop) {
    if (prop === 'products') return Cache.products;
    if (prop === 'reviews')  return Cache.reviews;
    if (prop === 'users')    return Cache.users;
    return undefined;
  },
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// --- LOGICA IMMAGINI (PRIMA DI AUTHMIDDLEWARE) ---
app.use('/images', (req, res, next) => {
  const fullPath = join(imagesPath, req.path);
  // Questi log appariranno nel terminale quando il sito chiede una foto
  console.log(`Richiesta: ${req.path} -> Verifica in: ${fullPath}`);

  if (!fs.existsSync(fullPath)) {
    console.log(`FILE NON TROVATO FISICAMENTE`);
  } else {
    console.log(`FILE TROVATO`);
  }
  next();
}, express.static(imagesPath));

app.use((req, _res, next) => {
  console.log('[' + new Date().toISOString() + '] ' + req.method + ' ' + req.path);
  next();
});

// Middleware di autenticazione - PROTEGGE SOLO LE API, NON LE IMMAGINI
app.use(authMiddleware);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'smartshop-backend',
    version: '2.0.0',
    db: isConnected() ? 'mongodb-connected' : 'json-fallback',
    gemini: llm.isAvailable() ? llm.model() : 'disabled',
    gemini_diagnose: llm.diagnose(),
    catalog_size: Cache.products.length,
    reviews_count: Cache.reviews.length,
  });
});

app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/recommend', recommendRouter);
app.use('/api/search', searchRouter);
app.use('/api/sentiment', sentimentRouter);
app.use('/api/marketing', marketingRouter);
app.use('/api/trends', trendsRouter);
app.use('/api/pricing', pricingRouter);
app.use('/api/shop', shopRouter);

app.use((err, _req, res, _next) => {
  console.error('[ERRORE]', err.stack || err.message);
  res.status(500).json({ error: err.message });
});

(async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log('\n  SmartShop AI Backend in ascolto su http://localhost:' + PORT);
    console.log('  Immagini servite da: ' + imagesPath);
  });
})();
