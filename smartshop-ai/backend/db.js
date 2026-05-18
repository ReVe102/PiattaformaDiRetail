/**
 * db.js — Connessione MongoDB Atlas e accesso alle collezioni.
 */

import { MongoClient, ObjectId } from 'mongodb';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

let client = null;
let db = null;

// === INIZIALIZZAZIONE DELLA CACHE CONDIVISA ===
export const Cache = {
  products: [],
  reviews: [],
  users: [],
  keywordTracker: {}, // <-- AGGIUNTO QUI: Il dizionario centralizzato in RAM per la Search Analysis
  loadedAt: 0,
};

export async function refreshUsers() {
  if (!db) { Cache.users = []; return; }
  try {
    const users = await db.collection('users').find({}, {
      projection: { passwordHash: 0 },
    }).toArray();
    Cache.users = users.map(u => ({
      ...u,
      id: String(u._id),
      _id: String(u._id),
    }));
  } catch (err) {
    console.error('[DB] refreshUsers errore:', err.message);
  }
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB || 'smartshop';

  if (!uri || uri.includes('USER:PASSWORD')) {
    console.warn('[DB] MONGODB_URI non configurato. Userò i JSON locali come fallback.');
    await loadCatalog();
    return null;
  }

  client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });

  try {
    await client.connect();
    db = client.db(dbName);
    await db.command({ ping: 1 });
    console.log('[DB] Connesso a MongoDB Atlas (' + dbName + ')');
    await ensureIndexes();
    await loadCatalog();
    return db;
  } catch (err) {
    console.error('[DB] Connessione fallita:', err.message);
    console.warn('[DB] Fallback su JSON locali.');
    db = null;
    await loadCatalog();
    return null;
  }
}

async function ensureIndexes() {
  if (!db) return;
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('products').createIndex({ id: 1 }, { unique: true });
  await db.collection('reviews').createIndex({ productId: 1 });
  await db.collection('chat_sessions').createIndex({ userId: 1, updatedAt: -1 });
  console.log('[DB] Indici verificati');
}

export function getDB() { return db; }
export function isConnected() { return !!db; }

export function col(name) {
  if (!db) throw new Error('MongoDB non connesso. Impossibile accedere a "' + name + '".');
  return db.collection(name);
}

export async function loadCatalog() {
  try {
    if (db) {
      Cache.products = await db.collection('products').find({}).toArray();
      Cache.reviews = await db.collection('reviews').find({}).toArray();
      if (Cache.products.length === 0) {
        console.warn('[DB] Catalogo vuoto in MongoDB. Importo i seed JSON…');
        await seedFromJson();
        Cache.products = await db.collection('products').find({}).toArray();
        Cache.reviews = await db.collection('reviews').find({}).toArray();
      }
      await refreshUsers();
    } else {
      const dataDir = join(__dirname, '..', 'data');
      Cache.products = JSON.parse(readFileSync(join(dataDir, 'products.json'), 'utf-8'));
      Cache.reviews = JSON.parse(readFileSync(join(dataDir, 'reviews.json'), 'utf-8'));
    }

    Cache.products = Cache.products.map(p => {
      if (!p.id && p._id) p.id = p._id.toString();
      if (p.imageUrl) p.image = p.imageUrl;
      return p;
    });

    Cache.loadedAt = Date.now();
    console.log('[DB] Cache: ' + Cache.products.length + ' prodotti · ' + Cache.reviews.length + ' recensioni');
  } catch (err) {
    console.error('[DB] loadCatalog errore:', err.message);
  }
}

export async function seedFromJson() {
  if (!db) return;
  const dataDir = join(__dirname, '..', 'data');
  const products = JSON.parse(readFileSync(join(dataDir, 'products.json'), 'utf-8'));
  for (const p of products) {
    await db.collection('products').updateOne({ id: p.id }, { $set: p }, { upsert: true });
  }
  const reviews = JSON.parse(readFileSync(join(dataDir, 'reviews.json'), 'utf-8'));
  for (const r of reviews) {
    await db.collection('reviews').updateOne({ id: r.id }, { $set: r }, { upsert: true });
  }
  console.log('[DB] Seed completato: ' + products.length + ' prodotti, ' + reviews.length + ' recensioni');
}

export { ObjectId };