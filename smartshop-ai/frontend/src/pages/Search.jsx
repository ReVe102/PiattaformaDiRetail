import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom'; // 🚀 Aggiunto useSearchParams
import { api } from '../api.js';
import ProductCard from '../components/ProductCard.jsx';
import { IconSearch, IconMic, IconCamera, IconSparkle, IconClose } from '../components/Icons.jsx';

const MODES = [
  { value: 'text', label: 'Testo', icon: IconSearch },
  { value: 'voice', label: 'Voce', icon: IconMic },
  { value: 'image', label: 'Immagine', icon: IconCamera },
  { value: 'describe', label: 'Descrizione', icon: IconSparkle },
];

const TEXT_PROMPTS = ['Chanel', 'Dior', 'Tom Ford', 'Paco Rabanne', 'Giorgio Armani'];

const DESCRIBE_PROMPTS = [
  'Voglio sentirmi misteriosa e seducente per una serata speciale',
  'Cerco un profumo fresco e agrumato che ricordi l\'estate al mare',
  'Qualcosa di elegante e sobrio per andare in ufficio di giorno',
  'Un profumo caldo e dolce che mi avvolga come una coperta in inverno'
];

function useSpeechRecognition() {
  const recognitionRef = useRef(null);
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setSupported(false); return; }
    setSupported(true);
    const rec = new SR();
    rec.lang = 'it-IT';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let txt = '';
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
      setTranscript(txt);
    };
    rec.onerror = (e) => { setError(e.error); setListening(false); };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    return () => { try { rec.stop(); } catch {} };
  }, []);

  const start = () => {
    if (!recognitionRef.current) return;
    setTranscript(''); setError(null); setListening(true);
    try { recognitionRef.current.start(); } catch (e) { setListening(false); }
  };
  const stop = () => {
    if (recognitionRef.current) recognitionRef.current.stop();
    setListening(false);
  };

  return { supported, listening, transcript, error, start, stop, setTranscript };
}

function resizeAndConvertToJpeg(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxSize = 800;
      let w = img.width, h = img.height;
      if (w > maxSize || h > maxSize) {
        if (w > h) { h = Math.round(h * maxSize / w); w = maxSize; }
        else { w = Math.round(w * maxSize / h); h = maxSize; }
      }
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.src = dataUrl;
  });
}


function extractDominantColors(imgEl) {
  const canvas = document.createElement('canvas');
  const w = 80, h = 80;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imgEl, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const buckets = {};
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    if (a < 200) continue;
    const rb = Math.floor(r / 40) * 40;
    const gb = Math.floor(g / 40) * 40;
    const bb = Math.floor(b / 40) * 40;
    const key = `${rb},${gb},${bb}`;
    buckets[key] = (buckets[key] || 0) + 1;
  }
  const sorted = Object.entries(buckets).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return sorted.map(([k]) => {
    const [r, g, b] = k.split(',').map(Number);
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  });
}

function describeColors(colors) {
  const keywords = [];
  for (const c of colors) {
    const r = parseInt(c.slice(1, 3), 16);
    const g = parseInt(c.slice(3, 5), 16);
    const b = parseInt(c.slice(5, 7), 16);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max - min < 30) {
      if (max < 80) keywords.push('nero scuro');
      else if (max < 180) keywords.push('grigio');
      else keywords.push('bianco crema');
    } else if (r > g && r > b) keywords.push(g > 100 ? 'oro dorato' : 'rosa');
    else if (g > r && g > b) keywords.push('verde');
    else if (b > r && b > g) keywords.push('azzurro blu');
    else if (r > 150 && g > 100 && b < 80) keywords.push('marrone cuoio');
  }
  return keywords.join(' ');
}

export default function Search() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams(); // 🚀 Hook per intercettare i parametri URL
  const [mode, setMode] = useState('text');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [intent, setIntent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageColors, setImageColors] = useState([]);
  const fileInputRef = useRef(null);
  const [found, setFound] = useState(true);
  const [foundMessage, setFoundMessage] = useState(null);

  const speech = useSpeechRecognition();

  useEffect(() => {
    if (mode === 'voice' && speech.transcript) setQuery(speech.transcript);
  }, [speech.transcript, mode]);

  const run = async (text = query) => {
    if (mode !== 'image' && !text) return;
    if (mode === 'image' && !imagePreview) return;

    setLoading(true);
    setResults(null);
    setIntent(null);
    try {
      let res;
      if (mode === 'text') res = await api.searchText(text);
      else if (mode === 'voice') res = await api.searchVoice(text);
      else if (mode === 'describe') res = await api.searchDescribe(text);
      else if (mode === 'image') {
        const colorDesc = describeColors(imageColors);
        res = await api.searchImage({ imageBase64: imagePreview, description: text || colorDesc, hint: colorDesc, colors: imageColors });
      }
      setResults(res.results || res.items || []);
      setIntent(res.intent || res.detected_attributes || res.parsed || null);

      if (mode === 'text' || mode === 'voice' || mode === 'describe') {
        api.analyzeSentiment(text).catch(() => {
          /* Chiamata silente: se fallisce non interrompe l'esperienza utente */
        });
      }

      if (mode === 'image') {
        setFound(res.found ?? true);
        setFoundMessage(res.message || null);

        if (res.found && res.results?.length > 0) {
          navigate(`/product/${res.results[0].id}`);
          return;
        }
      }
    } catch (err) {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  // 🚀 INTERCETTAZIONE AUTOMATICA KEYWORD DALLA DASHBOARD DEI TREND
  useEffect(() => {
    const urlQuery = searchParams.get('query');
    if (urlQuery) {
      setMode('text');            // Forza la modalità su testo
      setQuery(urlQuery);         // Pre-compila l'input box grafico
      run(urlQuery);              // Lancia la chiamata API in automatico al caricamento
    }
  }, [searchParams]);

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      const jpegUrl = await resizeAndConvertToJpeg(dataUrl);
      setImagePreview(jpegUrl);
      const img = new Image();
      img.onload = () => setImageColors(extractDominantColors(img));
      img.src = jpegUrl;
    };
    reader.readAsDataURL(file);
  };

  const onFileChange = (e) => { const f = e.target.files?.[0]; if (f) handleFile(f); };
  const onDrop = (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) handleFile(f); };

  const placeholders = {
    text: 'Cerca per brand o nome',
    voice: 'tieni premuto sul microfono e pronuncia il brand...',
    describe: 'Inserisci il nome del brand o della maison...',
    image: 'carica una foto del flacone o del look',
  };

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">AI Module · 2</span>
          <h1>Trova il tuo profumo.</h1>
          <p className="meta-line mt-2">Ricerca per Brand e Nome</p>
        </div>
        <div>
          <p>Seleziona una modalità e digita, pronuncia o scatta una foto per cercare all'interno del catalogo delle nostre esclusive maison di profumeria artigianale e internazionale.</p>
        </div>
      </section>

      <div className="filters">
        {MODES.map(m => {
          const Icon = m.icon;
          return (
            <button key={m.value} className={`chip ${mode === m.value ? 'active' : ''}`} onClick={() => { setMode(m.value); setResults(null); setQuery(''); }}>
              <Icon width={14} height={14} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }}/> {m.label}
            </button>
          );
        })}
      </div>

      {mode === 'text' && (
        <div className="search-pill mt-2">
          <input type="text" placeholder={placeholders.text} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && run()} />
          <button className="btn btn-primary" onClick={() => run()}>
            <IconSearch width={14} height={14} /> Cerca
          </button>
        </div>
      )}

      {mode === 'voice' && (
        <div className="voice-search">
          {!speech.supported ? (
            <div className="empty">
              <IconMic width={32} height={32} />
              <h3 className="italic mt-2 mb-1">Browser non supportato</h3>
              <p className="text-muted">La ricerca vocale richiede Chrome, Edge o Safari su connessione HTTPS.</p>
            </div>
          ) : (
            <>
              <button className={`mic-btn ${speech.listening ? 'listening' : ''}`} onClick={() => speech.listening ? speech.stop() : speech.start()}>
                <IconMic width={28} height={28} />
              </button>
              <p className="mt-2 text-center" style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: '1.1rem' }}>
                {speech.listening ? 'Ti sto ascoltando…' : speech.transcript ? `"${speech.transcript}"` : 'Clicca il microfono e pronuncia un brand'}
              </p>
              {speech.error && <p className="text-muted text-center mt-1" style={{ fontSize: '0.85rem' }}>Errore: {speech.error}</p>}
              {speech.transcript && !speech.listening && (
                <div className="text-center mt-3">
                  <button className="btn btn-primary" onClick={() => run(speech.transcript)}>
                    <IconSearch width={14} height={14} /> Cerca con questa trascrizione
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {mode === 'image' && (
        <div className="image-search">
          {!imagePreview ? (
            <label className="image-dropzone" onDragOver={e => e.preventDefault()} onDrop={onDrop}>
              <input type="file" accept="image/*" ref={fileInputRef} onChange={onFileChange} style={{ display: 'none' }} />
              <IconCamera width={40} height={40} />
              <h3 className="italic mt-2 mb-1">Carica una foto</h3>
              <p className="text-muted">del flacone o della confezione per identificare il brand match</p>
              <p className="text-muted mt-1" style={{ fontSize: '0.78rem' }}>Click qui o trascina un'immagine</p>
            </label>
          ) : (
            <div className="image-preview-wrap">
              <div className="image-preview">
                <img src={imagePreview} alt="Anteprima" />
                <button className="img-close" onClick={() => { 
                  setImagePreview(null); 
                  setImageColors([]);
                  setResults(null);
                  setIntent(null);
                  setFound(true);
                  setFoundMessage(null);
                }} aria-label="Rimuovi">
                  <IconClose />
                </button>
              </div>
              {imageColors.length > 0 && (
                <div className="image-meta">
                  <span className="eyebrow">Colori dominanti rilevati</span>
                  <div className="swatches mt-1">
                    {imageColors.map((c, i) => <span key={i} className="swatch" style={{ background: c, width: '24px', height: '24px' }} />)}
                  </div>
                  <p className="text-muted mt-1" style={{ fontSize: '0.85rem' }}>
                    Hint inferito: <em>{describeColors(imageColors)}</em>
                  </p>
                  <button className="btn btn-primary mt-2" onClick={() => run()}>
                    <IconSearch width={14} height={14} /> Trova match olfattivi
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {mode === 'describe' && (
        <div className="search-pill mt-2">
          <input type="text" placeholder={placeholders.describe} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && run()} />
          <button className="btn btn-primary" onClick={() => run()}>
            <IconSparkle width={14} height={14} /> Cerca
          </button>
        </div>
      )}

      {(mode === 'text' || mode === 'voice') && (
        <div className="filters mt-3">
          <span className="eyebrow" style={{ marginRight: '0.5rem' }}>Esempi:</span>
          {TEXT_PROMPTS.map(p => (<button key={p} className="chip" onClick={() => { setQuery(p); run(p); }}>{p}</button>))}
        </div>
      )}
      {mode === 'describe' && (
        <div className="filters mt-3">
          <span className="eyebrow" style={{ marginRight: '0.5rem' }}>Esempi Maison:</span>
          {DESCRIBE_PROMPTS.map(p => (<button key={p} className="chip" onClick={() => { setQuery(p); run(p); }}>{p}</button>))}
        </div>
      )}

      {loading && <div className="loading mt-4">Ricerca in corso nel catalogo…</div>}

      {intent && (
        <div className="panel mt-4">
          <span className="eyebrow">Filtri estratti</span>
          <div className="grid-3 mt-2">
            {Object.entries(intent).filter(([k, v]) => v && (!Array.isArray(v) || v.length > 0)).slice(0, 6).map(([k, v]) => (
              <div key={k}>
                <div className="eyebrow">{k}</div>
                <div className="italic" style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>{Array.isArray(v) ? v.join(', ') : String(v)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {results && mode === 'image' && !found && (
        <div style={{
          background: 'var(--paper-warm)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--radius)',
          padding: '1rem 1.5rem',
          marginBottom: '1.5rem',
          fontSize: '0.92rem',
          color: 'var(--ink-soft)',
          fontStyle: 'italic',
          fontFamily: 'var(--font-display)'
        }}>
          {foundMessage}
        </div>
      )}
      
      {results && results.length > 0 && (
        <section className="section">
          <div className="section-header">
            <div className="title-block">
              <span className="eyebrow">{results.length} risultati trovati</span>
              <h2 className="italic">Fragranze Consigliate</h2>
            </div>
          </div>
          <div className="product-grid">
            {results.map(p => (<ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.id}`)} />))}
          </div>
        </section>
      )}

      {results && results.length === 0 && !loading && (
        <div className="empty mt-4">Nessun prodotto corrispondente trovato. Prova con un altro brand.</div>
      )}
    </div>
  );
}