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

/**
 * useSpeechRecognition
 * --------------------------------------------------------------------
 * Wrapper della Web Speech API. Gestisce:
 *  - errori utente-friendly tradotti in italiano
 *  - check HTTPS (l'API esige protocollo sicuro, eccetto localhost)
 *  - idempotenza start/stop (no DOMException "InvalidStateError")
 *  - reset trascrizione/errore quando si avvia una nuova sessione
 *  - auto-stop dopo 10s di silenzio (safety net)
 *  - separazione tra trascrizione "interim" (provvisoria) e "final"
 *  - flag isFinalized per sapere quando la trascrizione e' affidabile
 */

const ERROR_MESSAGES = {
  'no-speech':           'Non ho sentito nulla. Avvicina il microfono e riprova parlando piu\' forte.',
  'aborted':             null, // niente messaggio: e' uno stop voluto dall'utente
  'audio-capture':       'Microfono non disponibile. Verifica che sia collegato e che nessun\'altra app lo stia usando.',
  'not-allowed':         'Hai negato il permesso al microfono. Clicca l\'icona del lucchetto nella barra dell\'indirizzo e abilita "Microfono".',
  'service-not-allowed': 'Il browser blocca il servizio di riconoscimento. Verifica i permessi del sito.',
  'network':             'Il servizio di trascrizione (Google) non risponde. Verifica la connessione internet.',
  'bad-grammar':         'Non sono riuscito a interpretare la frase. Riprova.',
  'language-not-supported': 'L\'italiano non e\' supportato dal tuo browser per la trascrizione.',
};

function useSpeechRecognition() {
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const [supported, setSupported] = useState(false);
  const [secureContext, setSecureContext] = useState(true);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);
  const [errorCode, setErrorCode] = useState(null); // per UI di recovery
  const [isFinalized, setIsFinalized] = useState(false);
  const [permission, setPermission] = useState('unknown'); // 'granted' | 'denied' | 'prompt' | 'unknown'

  useEffect(() => {
    // 1. Verifica HTTPS (necessaria per Web Speech API in produzione)
    const isSecure =
      typeof window !== 'undefined' &&
      (window.isSecureContext ||
       window.location.hostname === 'localhost' ||
       window.location.hostname === '127.0.0.1');
    setSecureContext(isSecure);
    if (!isSecure) {
      setSupported(false);
      console.warn('[VoiceSearch] Pagina non sicura: la Web Speech API richiede HTTPS o localhost.');
      return;
    }

    // 2. Verifica supporto API
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSupported(false);
      console.warn('[VoiceSearch] Web Speech API non supportata in questo browser.');
      return;
    }
    setSupported(true);

    // 3. Verifica stato permesso microfono (se l'API Permissions e' disponibile)
    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      navigator.permissions.query({ name: 'microphone' })
        .then(status => {
          setPermission(status.state); // 'granted' | 'denied' | 'prompt'
          console.log('[VoiceSearch] Stato permesso microfono:', status.state);
          status.onchange = () => {
            setPermission(status.state);
            console.log('[VoiceSearch] Permesso cambiato:', status.state);
          };
        })
        .catch(err => {
          // Alcuni browser non supportano "microphone" come nome - silenzioso
          console.debug('[VoiceSearch] navigator.permissions.query non supportato per microfono:', err?.message);
        });
    }

    const rec = new SR();
    rec.lang = 'it-IT';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (e) => {
      let finalTxt = '';
      let interimTxt = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        if (result.isFinal) finalTxt += result[0].transcript;
        else interimTxt += result[0].transcript;
      }
      if (finalTxt) {
        setTranscript(prev => (prev + ' ' + finalTxt).trim());
        setIsFinalized(true);
        console.log('[VoiceSearch] Trascrizione finale:', finalTxt);
      }
      setInterim(interimTxt);
      resetSilenceTimer();
    };

    rec.onerror = (e) => {
      const code = e.error || 'unknown';
      const msg = ERROR_MESSAGES[code];
      console.error('[VoiceSearch] Errore Web Speech:', code, e);
      if (code !== 'aborted') {
        setError(msg || `Errore inatteso (${code}). Controlla la console.`);
        setErrorCode(code);
      }
      setListening(false);
      clearSilenceTimer();
    };

    rec.onstart  = () => { setError(null); setErrorCode(null); console.log('[VoiceSearch] Start'); };
    rec.onaudiostart = () => console.log('[VoiceSearch] Audio captured');
    rec.onspeechstart = () => console.log('[VoiceSearch] Speech detected');
    rec.onend    = () => { setListening(false); clearSilenceTimer(); console.log('[VoiceSearch] End'); };

    recognitionRef.current = rec;
    return () => {
      try { rec.stop(); } catch {}
      clearSilenceTimer();
    };
  }, []);

  const clearSilenceTimer = () => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  };

  // Auto-stop di sicurezza se la sessione resta attiva oltre 10s senza speech
  const resetSilenceTimer = () => {
    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(() => {
      try { recognitionRef.current?.stop(); } catch {}
    }, 10000);
  };

  /**
   * Pre-richiede esplicitamente il permesso del microfono via getUserMedia.
   * In questo modo:
   *   - se il permesso non e' mai stato chiesto, Chrome mostra il prompt nativo
   *   - se e' stato negato, otteniamo un errore chiaro PRIMA di partire con SR
   *   - se e' concesso, la successiva chiamata a SR.start() non lancia errori
   *
   * Necessario perche' rec.start() in alcuni casi (specie su macOS) parte ma
   * non riceve mai onaudiostart, restando bloccato con un silente NotAllowedError.
   */
  const ensureMicPermission = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      // browser troppo vecchio, andiamo avanti col tentativo SR
      return { ok: true, reason: 'no-media-devices-api' };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Rilascia subito: ci serve solo confermare il permesso
      stream.getTracks().forEach(t => t.stop());
      setPermission('granted');
      console.log('[VoiceSearch] Permesso microfono OK');
      return { ok: true };
    } catch (err) {
      console.error('[VoiceSearch] getUserMedia errore:', err?.name, err?.message);
      let userMsg;
      let code = 'unknown';
      switch (err?.name) {
        case 'NotAllowedError':
        case 'PermissionDeniedError':
          userMsg = ERROR_MESSAGES['not-allowed'];
          code = 'not-allowed';
          setPermission('denied');
          break;
        case 'NotFoundError':
        case 'DevicesNotFoundError':
          userMsg = 'Nessun microfono rilevato sul dispositivo.';
          code = 'audio-capture';
          break;
        case 'NotReadableError':
        case 'TrackStartError':
          userMsg = 'Il microfono e\' usato da un\'altra applicazione (Zoom, Teams, Discord...). Chiudila e riprova.';
          code = 'audio-capture';
          break;
        case 'OverconstrainedError':
        case 'ConstraintNotSatisfiedError':
          userMsg = 'Il microfono non supporta i requisiti richiesti.';
          code = 'audio-capture';
          break;
        case 'TypeError':
          userMsg = 'Browser non in modalita\' sicura. Apri il sito su HTTPS o localhost.';
          code = 'security';
          break;
        default:
          userMsg = `Impossibile accedere al microfono (${err?.name || 'errore sconosciuto'}).`;
      }
      return { ok: false, code, message: userMsg };
    }
  };

  const start = async () => {
    if (!recognitionRef.current) return;
    if (listening) return; // idempotente: gia' in ascolto

    setTranscript('');
    setInterim('');
    setError(null);
    setErrorCode(null);
    setIsFinalized(false);

    // Step 1: garantisci il permesso del microfono PRIMA di avviare SR.
    // Questo risolve il caso "non parte e non c'e' errore visibile".
    const permResult = await ensureMicPermission();
    if (!permResult.ok) {
      setError(permResult.message);
      setErrorCode(permResult.code);
      return;
    }

    // Step 2: avvia il riconoscimento
    try {
      recognitionRef.current.start();
      setListening(true);
      resetSilenceTimer();
    } catch (e) {
      if (e?.name === 'InvalidStateError') {
        // L'engine non si e' ancora resettato dallo stop precedente: retry breve
        setTimeout(() => {
          try {
            recognitionRef.current.start();
            setListening(true);
            resetSilenceTimer();
          } catch (e2) {
            setListening(false);
            setError(`Impossibile avviare il microfono (${e2?.name || 'errore'}). Aggiorna la pagina.`);
            setErrorCode('start-failed');
          }
        }, 250);
      } else {
        setListening(false);
        setError(`Impossibile avviare il microfono (${e?.name || 'errore'}).`);
        setErrorCode('start-failed');
        console.error('[VoiceSearch] start() fallito:', e);
      }
    }
  };

  const stop = () => {
    clearSilenceTimer();
    try { recognitionRef.current?.stop(); } catch {}
  };

  // Reset esplicito (es. al cambio modalita')
  const reset = () => {
    stop();
    setTranscript('');
    setInterim('');
    setError(null);
    setIsFinalized(false);
  };

  return {
    supported, secureContext, listening, permission,
    transcript, interim, isFinalized,
    error, errorCode,
    start, stop, reset,
    setTranscript,
  };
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
  const autoSearchedRef = useRef(false);

  // Aggiorna query col transcript ufficiale (final) o coi pezzi interim live.
  useEffect(() => {
    if (mode !== 'voice') return;
    const live = speech.transcript || speech.interim;
    if (live) setQuery(live);
  }, [speech.transcript, speech.interim, mode]);

  // ★ AUTO-SEARCH: appena il riconoscimento finisce e abbiamo una
  // trascrizione finale, lanciamo la ricerca senza far cliccare nulla.
  // autoSearchedRef previene doppie esecuzioni quando React rifa il render.
  useEffect(() => {
    if (mode !== 'voice') return;
    if (!speech.transcript || speech.listening) return;
    if (autoSearchedRef.current) return;
    autoSearchedRef.current = true;
    run(speech.transcript);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speech.transcript, speech.listening, mode]);

  // Reset speech (e flag auto-search) al cambio modalita'
  useEffect(() => {
    if (mode !== 'voice') {
      speech.reset();
    }
    autoSearchedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Reset del flag auto-search quando l'utente riavvia il microfono
  useEffect(() => {
    if (speech.listening) autoSearchedRef.current = false;
  }, [speech.listening]);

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
          {!speech.secureContext ? (
            <div className="empty">
              <IconMic width={32} height={32} />
              <h3 className="italic mt-2 mb-1">Connessione non sicura</h3>
              <p className="text-muted">
                La ricerca vocale richiede HTTPS. Apri il sito su un dominio sicuro
                oppure usa localhost in sviluppo.
              </p>
            </div>
          ) : !speech.supported ? (
            <div className="empty">
              <IconMic width={32} height={32} />
              <h3 className="italic mt-2 mb-1">Browser non supportato</h3>
              <p className="text-muted">
                La ricerca vocale richiede <strong>Chrome, Edge o Safari</strong>.
                Firefox attualmente non implementa la Web Speech API.
              </p>
            </div>
          ) : (
            <>
              <button
                className={`mic-btn ${speech.listening ? 'listening' : ''}`}
                onClick={() => speech.listening ? speech.stop() : speech.start()}
                aria-label={speech.listening ? 'Ferma ascolto' : 'Avvia ascolto'}
              >
                <IconMic width={28} height={28} />
              </button>

              {/* Stato in tempo reale: ascolto / trascrizione interim / finale */}
              <p className="mt-2 text-center voice-status">
                {speech.listening
                  ? (speech.interim
                      ? <em className="voice-interim">"{speech.interim}"</em>
                      : <em>Ti sto ascoltando…</em>)
                  : speech.transcript
                    ? <strong>"{speech.transcript}"</strong>
                    : <em>Clicca il microfono e pronuncia un brand o un nome</em>}
              </p>

              {/* Stato dopo la trascrizione: ricerca automatica in corso o terminata */}
              {speech.transcript && !speech.listening && (
                <div className="voice-auto-status mt-2">
                  {loading
                    ? <span className="voice-auto-loading"><span className="voice-auto-dot" /> Sto cercando nel catalogo…</span>
                    : <span className="voice-auto-done">Risultati basati sulla tua voce</span>}
                </div>
              )}

              {/* Errori user-friendly con istruzioni dettagliate per il fix */}
              {speech.error && (
                <div className="voice-error mt-2">
                  <strong>Microfono · {speech.errorCode || 'errore'}</strong>
                  <span>{speech.error}</span>
                  {speech.errorCode === 'not-allowed' && (
                    <ol className="voice-error-help">
                      <li>Cerca l'icona del <strong>lucchetto</strong> nella barra dell'indirizzo</li>
                      <li>Clicca su "Impostazioni sito" o "Permessi"</li>
                      <li>Imposta <strong>Microfono → Consenti</strong></li>
                      <li>Ricarica la pagina e riprova</li>
                    </ol>
                  )}
                  {speech.errorCode === 'audio-capture' && (
                    <ol className="voice-error-help">
                      <li>Verifica che il microfono sia collegato e acceso</li>
                      <li>Chiudi altre app che lo usano (Zoom, Teams, Discord, OBS…)</li>
                      <li>Su Windows: <em>Impostazioni → Privacy → Microfono</em> e abilita per il browser</li>
                      <li>Su macOS: <em>Impostazioni → Privacy → Microfono</em> e abilita Chrome/Safari</li>
                    </ol>
                  )}
                  {speech.errorCode === 'network' && (
                    <ol className="voice-error-help">
                      <li>Il riconoscimento usa i server Google: serve internet attivo</li>
                      <li>Disattiva eventuali VPN/proxy aziendali che bloccano *.google.com</li>
                      <li>Riprova tra qualche secondo</li>
                    </ol>
                  )}
                </div>
              )}

              {/* Stato permesso microfono visibile se non concesso */}
              {!speech.error && speech.permission === 'denied' && (
                <div className="voice-warning mt-2">
                  Il browser ha memorizzato un rifiuto del microfono. Sblocca dal lucchetto in alto a sinistra prima di cliccare il bottone.
                </div>
              )}

              {/* Sola azione manuale: ripartire da capo */}
              {speech.transcript && !speech.listening && (
                <div className="text-center mt-3 voice-actions">
                  <button
                    className="btn btn-outline btn-sm"
                    onClick={() => speech.reset()}
                  >
                    <IconMic width={13} height={13} /> Riprova con un'altra ricerca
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