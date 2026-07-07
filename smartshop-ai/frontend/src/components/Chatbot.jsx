import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useCart } from './CartContext.jsx';
import { signalActivity } from './NotificationContext.jsx';
import Bottle, { pickVariant } from './Bottle.jsx';
import { IconChat, IconClose, IconSend, IconArrowRight, IconCart } from './Icons.jsx';

const QUICK_STARTS = [
  'Cerco un profumo per la sera',
  'Qualcosa di fresco per l\'estate',
  'Una rosa elegante per regalo',
  'Voglio un oud lussuoso',
  'Profumo unisex sotto €100',
];

const STAGE_LABEL = {
  accoglienza:    'Benvenuto',
  esplorazione:   'Ti sto ascoltando',
  abbinamento:    'Selezione per te',
  approfondimento:'Approfondiamo',
  chiusura:       'Pronta per chiudere',
  fallback:       'Suggerimenti',
};

const CTA_LABEL = {
  scopri:    'Dettagli',
  aggiungi:  'Vedi scheda',
  confronta: 'Confronta',
};

// ── Helper: URL completo immagini backend ─────────────────────────────────
function getFullImageUrl(path) {
  if (!path) return null;
  return path.startsWith('http') ? path : `http://localhost:4100${path}`;
}

// ── Sanitizzazione difensiva del reply ────────────────────────────────────
function decodeEscapes(s) {
  if (typeof s !== 'string') return s;
  return s
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\"/g, '"')
    .replace(/\\\//g, '/')
    .replace(/\\\\/g, '\\');
}

function looksLikeJson(text) {
  if (!text) return false;
  const t = text.trim();
  if (/^[\{\[]/.test(t) && /[\}\]]$/.test(t)) return true;
  if (t.includes('"reply"') && t.includes(':')) return true;
  if (t.includes('"stage"') && t.includes('"recommendations"')) return true;
  return false;
}

function sanitizeReplyText(text) {
  if (!text) return '';
  let s = String(text);
  s = s.replace(/```(?:json)?\s*/gi, '').replace(/```\s*$/g, '').trim();
  const m = s.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (m) s = m[1];
  s = decodeEscapes(s);
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  s = s.trim();
  if (looksLikeJson(s)) {
    return 'Dammi solo un dettaglio in più e ti suggerisco subito 2-3 fragranze: cerchi per il giorno o per la sera?';
  }
  return s;
}

// ── Rendering elegante del messaggio bot ──────────────────────────────────
// - rimuove ID prodotto tipo "(p001)" o "[p012]" dal testo
// - trasforma **bold** e *italic* in <strong>/<em>
// - spezza in paragrafi e riconosce liste numerate/puntate
function renderInline(text, keyPrefix) {
  const parts = [];
  const regex = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  let last = 0;
  let match;
  let i = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const raw = match[0];
    if (raw.startsWith('**')) {
      parts.push(<strong key={`${keyPrefix}-s${i++}`}>{raw.slice(2, -2)}</strong>);
    } else {
      parts.push(<em key={`${keyPrefix}-e${i++}`}>{raw.slice(1, -1)}</em>);
    }
    last = regex.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function formatAssistantMessage(raw) {
  if (!raw) return null;
  const cleaned = String(raw)
    .replace(/\s*\(\s*p\d{2,}\s*\)/gi, '')
    .replace(/\s*\[\s*p\d{2,}\s*\]/gi, '')
    .replace(/\bpID:\s*p\d+/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim();

  const paragraphs = cleaned.split(/\n\s*\n+/);
  return paragraphs.map((para, pi) => {
    const trimmed = para.trim();
    if (!trimmed) return null;
    const lines = trimmed.split(/\n/).map(l => l.trim()).filter(Boolean);

    const isNumbered = lines.length > 1 && lines.every(l => /^\d+[.)]\s+/.test(l));
    const isBullet   = lines.length > 1 && lines.every(l => /^[-*•]\s+/.test(l));

    if (isNumbered) {
      return (
        <ol key={pi} className="chat-msg-list">
          {lines.map((l, li) => (
            <li key={li}>{renderInline(l.replace(/^\d+[.)]\s+/, ''), `p${pi}-l${li}`)}</li>
          ))}
        </ol>
      );
    }
    if (isBullet) {
      return (
        <ul key={pi} className="chat-msg-list">
          {lines.map((l, li) => (
            <li key={li}>{renderInline(l.replace(/^[-*•]\s+/, ''), `p${pi}-l${li}`)}</li>
          ))}
        </ul>
      );
    }
    return (
      <p key={pi} className="chat-msg-p">
        {lines.map((l, li) => (
          <span key={li}>
            {renderInline(l, `p${pi}-l${li}`)}
            {li < lines.length - 1 && <br />}
          </span>
        ))}
      </p>
    );
  }).filter(Boolean);
}

// ── Foto prodotto: immagine reale + fallback Bottle SVG ───────────────────
function ProductMiniImage({ product }) {
  const [imgFailed, setImgFailed] = useState(false);
  const url = getFullImageUrl(product.imageUrl);
  const showImage = url && !imgFailed;

  return (
    <div className="mini-img" style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--paper-warm)',
      padding: showImage ? '5px' : '0',
    }}>
      {showImage ? (
        <img
          src={url}
          alt={product.name}
          onError={() => setImgFailed(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            mixBlendMode: 'multiply',
          }}
        />
      ) : (
        <Bottle
          swatches={product.swatches || ['#1a1a1a', '#888', '#ccc']}
          variant={pickVariant(product.category, product.subcategory, product.badge)}
          name={product.name}
        />
      )}
    </div>
  );
}

export default function Chatbot() {
  const navigate = useNavigate();
  const { add } = useCart();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [context, setContext] = useState({});
  const [serverFollowUps, setServerFollowUps] = useState([]);
  const [currentStage, setCurrentStage] = useState(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        from: 'bot',
        text: 'Ciao, sono Aria, la tua consulente olfattiva e sono qui per aiutarti. Stai cercando qualcosa per te o per qualcun altro? E che mood hai in mente?',
        stage: 'accoglienza',
      }]);
    }
  }, [open]);

  useEffect(() => {
    if (bodyRef.current) {
      requestAnimationFrame(() => {
        bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
      });
    }
  }, [messages, busy]);

  const reset = () => {
    setMessages([]);
    setContext({});
    setInput('');
    setServerFollowUps([]);
    setCurrentStage(null);
  };

  const send = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    if (/^(reset|ricomincia|nuova\s+chat)/i.test(trimmed)) {
      reset();
      setTimeout(() => {
        setMessages([{ from: 'bot', text: 'Ricominciamo. Dimmi pure: cosa cerchi?', stage: 'accoglienza' }]);
      }, 300);
      return;
    }

    const userMsg = { from: 'user', text: trimmed };
    setMessages(m => [...m, userMsg]);
    setInput('');
    setBusy(true);
    setServerFollowUps([]);

    const t0 = Date.now();
    try {
      const res = await api.chatbot({
        message: trimmed,
        context,
        history: messages.slice(-10).map(m => ({ from: m.from, text: m.text })),
      });
      if (res.contextUpdated) setContext(res.contextUpdated);

      const elapsed = Date.now() - t0;
      if (elapsed < 700) await new Promise(r => setTimeout(r, 700 - elapsed));

      const safeText = sanitizeReplyText(res.reply) || 'Ho qualche idea per te. Vuoi orientarti su una famiglia precisa?';

      const reply = {
        from: 'bot',
        text: safeText,
        products: res.products || res.recommendations || [],
        stage: res.stage,
      };
      setMessages(m => [...m, reply]);
      setCurrentStage(res.stage || null);
      if (Array.isArray(res.followUps)) setServerFollowUps(res.followUps);

      // Avvisa il NotificationContext: il backend ha appena ricevuto un
      // messaggio dell'utente e probabilmente ha aggiornato il chat_context.
      // Cosi' la sezione "Per Te" rifa la fetch senza ricaricare la pagina.
      signalActivity('chat', { stage: res.stage });
    } catch (err) {
      setMessages(m => [...m, { from: 'bot', text: 'Mi spiace, ho avuto un problema tecnico. Riprova fra qualche istante.' }]);
    } finally {
      setBusy(false);
    }
  };

  const openProduct = (id) => {
    setOpen(false);
    navigate(`/product/${id}`);
  };

  const addAndConfirm = (p) => {
    add(p);
    setMessages(m => [...m, {
      from: 'bot',
      text: `Aggiunto al carrello: ${p.name}. Vuoi che ti suggerisca un campioncino complementare o vediamo la scheda completa?`,
      stage: currentStage,
    }]);
    setServerFollowUps(['Suggeriscimi un campioncino', 'Vedi scheda completa', 'Continuiamo a esplorare']);
  };

  const fallbackSuggestions = (() => {
    if (messages.length <= 1) return QUICK_STARTS.slice(0, 3);
    if (!context.family) return ['Floreale', 'Orientale', 'Fresco', 'Legnoso'];
    if (!context.gender) return ['Per donna', 'Per uomo', 'Unisex'];
    if (!context.budget) return ['€100', '€150', '€200', '€300'];
    if (!context.occasions || context.occasions.length === 0) return ['Da giorno', 'Da sera', 'Speciale'];
    if (!context.preferred_notes || context.preferred_notes.length === 0) return ['Vaniglia', 'Rosa', 'Oud', 'Bergamotto'];
    return null;
  })();

  const dynamicSuggestions = serverFollowUps.length > 0
    ? serverFollowUps
    : fallbackSuggestions;

  return (
    <>
      <button className="chat-fab" onClick={() => setOpen(o => !o)} aria-label={open ? 'Chiudi chat' : 'Apri chat'}>
        {open ? <IconClose /> : <IconChat />}
      </button>

      {open && (
        <div className="chat-window" role="dialog" aria-label="Consulente olfattivo">
          <div className="chat-header">
            <div>
              <div className="title">Aria · Consulente Olfattiva</div>
              <div className="sub">
                · Online
                {currentStage && STAGE_LABEL[currentStage] && (
                  <span className="chat-stage-badge"> · {STAGE_LABEL[currentStage]}</span>
                )}
              </div>
            </div>
            <button className="chat-close" onClick={() => setOpen(false)} aria-label="Chiudi">
              <IconClose />
            </button>
          </div>

          <div className="chat-body" ref={bodyRef}>
            {messages.map((m, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: m.from === 'user' ? 'flex-end' : 'flex-start', width: '100%' }}>
                <div className={`chat-msg ${m.from} ${m.from === 'bot' ? 'chat-msg-rich' : ''}`}>
                  {m.from === 'bot' ? formatAssistantMessage(m.text) : m.text}
                </div>

                {m.products && m.products.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', width: '100%' }}>
                    {m.products.slice(0, 3).map(p => {
                      const cta = p._cta || 'scopri';
                      const isAddPrimary = cta === 'aggiungi';
                      return (
                        <div
                          key={p.id}
                          className="product-mini-card chat-product-card"
                          onClick={() => openProduct(p.id)}
                          role="link"
                          tabIndex={0}
                          onKeyDown={(e) => { if (e.key === 'Enter') openProduct(p.id); }}
                          style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'stretch' }}
                        >
                          <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', width: '100%' }}>
                            <ProductMiniImage product={p} />

                            <div className="mini-info" style={{ flex: 1, minWidth: 0 }}>
                              <div className="mini-name italic">{p.name}</div>
                              <div className="mini-price">{p.brand} · €{Number(p.price).toFixed(0)} · {p.ml}ml</div>
                            </div>
                          </div>

                          {p._reason && (
                            <div className="chat-product-reason">
                              « {p._reason} »
                            </div>
                          )}

                          {/* ── Azioni eleganti con icone ── */}
                          <div className="chat-product-actions" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="chat-cta chat-cta-primary"
                              onClick={() => openProduct(p.id)}
                            >
                              <span>{CTA_LABEL[cta] || 'Dettagli'}</span>
                              <IconArrowRight width={14} height={14} />
                            </button>

                            {isAddPrimary ? (
                              <button
                                type="button"
                                className="chat-cta chat-cta-accent"
                                onClick={() => addAndConfirm(p)}
                              >
                                <IconCart width={14} height={14} />
                                <span>Aggiungi</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="chat-cta chat-cta-ghost"
                                onClick={() => addAndConfirm(p)}
                                aria-label="Aggiungi al carrello"
                                title="Aggiungi al carrello"
                              >
                                <IconCart width={15} height={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {busy && (
              <div className="chat-msg bot typing">
                <span className="dot"></span><span className="dot"></span><span className="dot"></span>
              </div>
            )}
          </div>

          {dynamicSuggestions && dynamicSuggestions.length > 0 && !busy && (
            <div className="chat-suggestions">
              {dynamicSuggestions.map(s => (
                <button key={s} onClick={() => send(s)}>{s}</button>
              ))}
              {messages.length > 1 && (
                <button onClick={reset} style={{ marginLeft: 'auto', color: 'var(--muted)' }}>↻ Ricomincia</button>
              )}
            </div>
          )}

          <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input
              type="text"
              placeholder="Scrivi qui..."
              value={input}
              onChange={e => setInput(e.target.value)}
              aria-label="Messaggio"
              disabled={busy}
            />
            <button type="submit" aria-label="Invia" disabled={busy || !input.trim()}>
              <IconSend />
            </button>
          </form>
        </div>
      )}
    </>
  );
}