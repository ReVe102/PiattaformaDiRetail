import fs from 'fs';
import path from 'path';
import { MongoClient } from 'mongodb';
import { pipeline } from '@xenova/transformers';

const MONGO_URI = 'mongodb+srv://demo_user:demo2024@cluster0.r74htue.mongodb.net/smartshop?authSource=admin';
const PERCORSO_FILE_JSON = './data/products.json';

async function main() {
    console.log("🚀 Caricamento del modello AI visivo (CLIP)...");
    // Usiamo patch32 che è più leggero e veloce per una demo
    const extractor = await pipeline('image-feature-extraction', 'Xenova/clip-vit-base-patch32');

    console.log("📄 Lettura del file JSON...");
    let profumi = [];
    try {
        const rawData = fs.readFileSync(PERCORSO_FILE_JSON, 'utf-8');
        profumi = JSON.parse(rawData);
    } catch (err) {
        console.error("❌ ERRORE: Non trovo il file JSON:", err.message);
        return;
    }

    console.log(`🔍 Trovati ${profumi.length} profumi nel file. Inizio elaborazione...`);

    const client = new MongoClient(MONGO_URI);
    try {
        await client.connect();
        const db = client.db('smartshop');
        const productsCollection = db.collection('products');

        for (const profumo of profumi) {
            profumo._id = profumo.id;

            if (!profumo.imageUrl) {
                console.log(`Skippato ${profumo.name}: nessuna immagine trovata.`);
                continue;
            }

            console.log(`Generazione vettore per: ${profumo.name}...`);
            try {
                let embedding;

                if (profumo.imageUrl.startsWith('http')) {
                    // Immagine esterna
                    const output = await extractor(profumo.imageUrl);
                    embedding = Array.from(output.data);
                } else {
                    // --- CORREZIONE PERCORSO LOCALE ---
                    // 1. Puliamo l'URL da eventuali virgolette o spazi
                    const cleanUrl = profumo.imageUrl.replace(/"/g, '').trim();

                    // 2. Costruiamo il percorso puntando alla cartella 'public' nella root
                    const localPath = path.join(process.cwd(), 'frontend', 'public', cleanUrl);

                    if (!fs.existsSync(localPath)) {
                        throw new Error(`File non trovato in: ${localPath}`);
                    }

                    const output = await extractor(localPath);
                    embedding = Array.from(output.data);
                }

                profumo.image_embedding = embedding;
                console.log(`Vettore generato con successo!`);
            } catch (err) {
                console.error(`Errore con l'immagine di ${profumo.name}:`, err.message);
            }
        }

        console.log("Salvataggio in MongoDB...");
        await productsCollection.deleteMany({});
        await productsCollection.insertMany(profumi);
        
        console.log("📄 Lettura del file recensioni...");
        const rawReviews = fs.readFileSync('./data/reviews.json', 'utf-8'); // Verifica se si chiama review.json o reviews.json
        const recensioni = JSON.parse(rawReviews);
        
        console.log(`🔍 Trovate ${recensioni.length} recensioni. Salvataggio in MongoDB...`);
        const reviewsCollection = db.collection('reviews');
        await reviewsCollection.deleteMany({});
        await reviewsCollection.insertMany(recensioni);

        console.log("FINITO! Tutto salvato su MongoDB con vettori AI.");
    } catch (err) {
        console.error("Errore MongoDB:", err.message);
    } finally {
        await client.close();
    }
}

main();