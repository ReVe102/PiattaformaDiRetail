/**
 * Client HTTP verso il servizio AI Python (FastAPI).
 * Se il servizio non è raggiungibile, usa un fallback euristico locale
 * in modo che la demo funzioni anche senza Python attivo.
 */

import axios from 'axios';
import { pipeline, RawImage } from '@xenova/transformers';

const AI_BASE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const AI_TIMEOUT = 5000;

// Variabile per tenere il modello in memoria (Singleton)
let extractor = null;

/**
 * Inizializza il modello CLIP se non è già presente.
 */
async function getExtractor() {
  if (!extractor) {
    console.log("Caricamento modello CLIP (Xenova)...");
    // Usiamo il modello base-patch32 che è leggero e veloce per una demo
    extractor = await pipeline('image-feature-extraction', 'Xenova/clip-vit-base-patch32');
    console.log("✅ Modello CLIP pronto per l'estrazione vettoriale!");
  }
  return extractor;
}

/**
 * Funzione per chiamare l'eventuale servizio Python esterno (opzionale)
 */
export async function callAI(path, payload) {
  try {
    const response = await axios.post(`${AI_BASE_URL}${path}`, payload, {
      timeout: AI_TIMEOUT,
    });
    return { source: 'python-ai', data: response.data };
  } catch (err) {
    console.warn(`[AI fallback] ${path} non raggiungibile (${err.code || err.message})`);
    return { source: 'fallback', data: null };
  }
}

/**
 * Estrae il vettore (embedding) da un'immagine Base64 usando CLIP locale.
 */
export async function getCLIPEmbedding(imageBase64) {
  try {
    const model = await getExtractor();

    // Pulizia della stringa Base64
    const base64Data = imageBase64.includes('base64,')
        ? imageBase64.split('base64,')[1]
        : imageBase64;

    // CONVERSIONE CORRETTA PER XENOVA:
    const buffer = Buffer.from(base64Data, 'base64');

    // Creiamo un oggetto immagine che il modello può leggere senza errori
    const image = await RawImage.fromBlob(new Blob([buffer]));

    // ESTRAZIONE
    const output = await model(image); // Passiamo l'oggetto 'image' invece del buffer

    return Array.from(output.data);
  } catch (error) {
    console.error("Errore durante l'estrazione del vettore CLIP:", error.message);
    return null;
  }
}

/**
 * Formula per calcolare quanto si somigliano due vettori (Somiglianza del Coseno)
 */
export function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] ** 2;
    normB += vecB[i] ** 2;
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
