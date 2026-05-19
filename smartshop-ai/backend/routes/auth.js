/**
 * /api/auth — Registrazione, login, /me, update profilo.
 * Salva utenti in MongoDB collezione `users`. Password: bcrypt. Sessione: JWT.
 */

import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { col, isConnected, ObjectId, refreshUsers } from '../db.js';

const router = express.Router();

// === CONTATORE GLOBALE IN RAM PER I BADGE "DI TENDENZA" ===
export const viewTracker = {};

const JWT_SECRET = () => process.env.JWT_SECRET || 'dev-only-change-me';
const JWT_EXPIRES = () => process.env.JWT_EXPIRES_IN || '7d';

function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), email: user.email, name: user.name },
    JWT_SECRET(),
    { expiresIn: JWT_EXPIRES() }
  );
}

function publicUser(u) {
  if (!u) return null;
  const { passwordHash, ...rest } = u;
  return { ...rest, _id: String(rest._id) };
}

export async function authMiddleware(req, _res, next) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return next();
  const token = auth.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET());
    req.userId = payload.sub;
    if (isConnected()) {
      const user = await col('users').findOne({ _id: new ObjectId(payload.sub) });
      if (user) req.user = publicUser(user);
    } else {
      req.user = { _id: payload.sub, email: payload.email, name: payload.name };
    }
  } catch {}
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Non autenticato' });
  next();
}

router.post('/register', async (req, res) => {
  if (!isConnected()) return res.status(503).json({ error: 'Database non connesso. Configura MONGODB_URI.' });
  const { email, password, name } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email e password obbligatorie' });
  if (password.length < 8) return res.status(400).json({ error: 'Password troppo corta (min 8 caratteri)' });

  const lower = String(email).toLowerCase().trim();
  const existing = await col('users').findOne({ email: lower });
  if (existing) return res.status(409).json({ error: 'Email già registrata' });

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date();
  const userDoc = {
    email: lower,
    passwordHash,
    name: name || lower.split('@')[0],
    createdAt: now,
    preferences: { categories: [], brands: [], favorite_notes: [], budget: null, gender: null },
    purchases: [],
    viewed: [],
    cart: [],
    segment: null,
    chat_context: {},
    // Modulo 4 · 1-to-1 marketing: la finestra di sconto del 15% parte
    // esattamente alla registrazione e dura 24h.
    welcome_offer_started_at: now,
    notifications_read: [],
    last_for_you_signature: null,
  };

  const result = await col('users').insertOne(userDoc);
  const user = { ...userDoc, _id: result.insertedId };
  const token = signToken(user);
  refreshUsers().catch(() => {});
  res.status(201).json({ token, user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  if (!isConnected()) return res.status(503).json({ error: 'Database non connesso. Configura MONGODB_URI.' });
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email e password obbligatorie' });

  const user = await col('users').findOne({ email: String(email).toLowerCase().trim() });
  if (!user) return res.status(401).json({ error: 'Credenziali non valide' });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Credenziali non valide' });

  const token = signToken(user);
  res.json({ token, user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post('/track-view', requireAuth, async (req, res) => {
  const { productId } = req.body || {};
  if (!productId) return res.status(400).json({ error: 'productId mancante' });

  // 1. INCREMENTIAMO IL CONTATORE IN MEMORIA RAM (Valido anche se Mongo è offline)
  viewTracker[productId] = (viewTracker[productId] || 0) + 1;
  console.log(`[TREND] Prodotto ${productId} cliccato. Visualizzazioni totali: ${viewTracker[productId]}/10`);

  // 2. Continua a salvare lo storico dell'utente su MongoDB
  if (isConnected()) {
    try {
      await col('users').updateOne({ _id: new ObjectId(req.userId) }, { $pull: { viewed: productId } });
      await col('users').updateOne({ _id: new ObjectId(req.userId) }, {
        $push: { viewed: { $each: [productId], $position: 0, $slice: 30 } },
      });
    } catch (err) {
      console.error("Errore salvataggio viewed su Mongo:", err.message);
    }
  }

  // Rispondiamo passando anche il numero attuale di click per sicurezza/debug
  res.json({ ok: true, views: viewTracker[productId] });
});

router.patch('/me', requireAuth, async (req, res) => {
  if (!isConnected()) return res.status(503).json({ error: 'Database non connesso' });
  const allowed = ['name', 'preferences', 'cart', 'viewed', 'purchases', 'segment', 'chat_context'];
  const update = {};
  for (const k of allowed) if (k in req.body) update[k] = req.body[k];
  if (Object.keys(update).length === 0) return res.status(400).json({ error: 'Nessun campo da aggiornare' });
  await col('users').updateOne({ _id: new ObjectId(req.userId) }, { $set: update });
  const u = await col('users').findOne({ _id: new ObjectId(req.userId) });
  res.json({ user: publicUser(u) });
});

export { requireAuth };
export default router;