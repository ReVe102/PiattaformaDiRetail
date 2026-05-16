import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { IconSparkle } from '../components/Icons.jsx';

export default function Sentiment() {
  const [text, setText] = useState('Nuit Bohème è il mio profumo distintivo. La scia di ambra e cuoio mi accompagna tutta la sera, ricevo complimenti ovunque vado.');
  const [analysis, setAnalysis] = useState(null);
  const [global, setGlobal] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { api.globalInsights().then(setGlobal).catch(() => setGlobal(null)); }, []);

  const analyze = async () => {
    if (!text.trim()) return;
    setLoading(true);
    try { const res = await api.analyzeSentiment(text); setAnalysis(res); }
    catch { setAnalysis(null); }
    finally { setLoading(false); }
  };

  const examples = [
    'Profumo bellissimo, persistente e raffinato. Vale ogni euro, riceverò complimenti per anni.',
    'Deluso. Apertura aggressiva, dopo un\'ora svanisce completamente. Non lo riacquisterei.',
    'Discreto, classico. Niente di memorabile ma pulito. Buon profumo da ufficio.',
    'L\'oud è incredibile, autentico cambogiano. Edizione limitata da custodire come un tesoro.',
  ];

  const pct = (v) => Math.round((v || 0) * 100);
  const sentiment = analysis?.label || analysis?.sentiment || analysis?.classification;
  const scores = analysis?.scores || { positive: 0, negative: 0, neutral: 0 };

  return (
    <div className="container">
      <section className="module-hero">
        <div>
          <span className="eyebrow">AI Module · 3</span>
          <h1>La voce dei clienti.</h1>
          <p className="meta-line mt-2">Sentiment & Recensioni</p>
        </div>
        <div>
          <p>Ogni recensione viene letta da un modello NLP che classifica sentiment, estrae aspetti (note, persistenza, sillage) e segnala criticità prima che diventino virali.</p>
        </div>
      </section>

      <div className="grid-2">
        <div className="panel">
          <span className="eyebrow">Try it · live demo</span>
          <h3 className="italic mt-2 mb-2">Analizza una recensione</h3>

          <div className="filters mb-2">
            {examples.map((e, i) => (<button key={i} className="chip" onClick={() => setText(e)}>Esempio {i + 1}</button>))}
          </div>

          <textarea value={text} onChange={e => setText(e.target.value)} rows={5} placeholder="Incolla una recensione..." />
          <button className="btn btn-primary mt-2" onClick={analyze} disabled={loading}>
            <IconSparkle width={14} height={14} /> {loading ? 'Analizzo…' : 'Analizza con AI'}
          </button>

          {analysis && (
            <div className="mt-3" style={{ borderTop: '1px solid var(--line)', paddingTop: '1.25rem' }}>
              <div className="eyebrow mb-2">Risultato</div>
              <div className="kpi" style={{ padding: '0.5rem 0', textAlign: 'left' }}>
                <div className="num italic" style={{ textTransform: 'capitalize' }}>{sentiment || '—'}</div>
                <div className="lbl">Etichetta sentiment</div>
              </div>

              <div className="mt-3">
                <div className="sentiment-bar">
                  <span className="lbl">Positivo</span>
                  <div className="track"><div className="fill pos" style={{ width: `${pct(scores.positive)}%` }} /></div>
                  <span className="val">{pct(scores.positive)}%</span>
                </div>
                <div className="sentiment-bar">
                  <span className="lbl">Neutro</span>
                  <div className="track"><div className="fill neu" style={{ width: `${pct(scores.neutral)}%` }} /></div>
                  <span className="val">{pct(scores.neutral)}%</span>
                </div>
                <div className="sentiment-bar">
                  <span className="lbl">Negativo</span>
                  <div className="track"><div className="fill neg" style={{ width: `${pct(scores.negative)}%` }} /></div>
                  <span className="val">{pct(scores.negative)}%</span>
                </div>
              </div>

              {analysis.aspects && (
                <div className="mt-3">
                  <div className="eyebrow mb-1">Aspetti rilevati</div>
                  {Object.entries(analysis.aspects).map(([k, v]) => (<span key={k} className="tag">{k}: {String(v)}</span>))}
                </div>
              )}

              {analysis.keywords && (
                <div className="mt-2">
                  <div className="eyebrow mb-1">Parole chiave</div>
                  {analysis.keywords.map(k => <span key={k} className="tag tag-dark">{k}</span>)}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="panel card-soft">
          <span className="eyebrow">Insights aggregati</span>
          <h3 className="italic mt-2 mb-2">Le tendenze nelle recensioni</h3>

          {!global && <div className="loading">Caricamento…</div>}

          {global && (
            <>
              <div className="grid-3 mb-3">
                <div className="kpi"><div className="num">{pct(global.positive_pct || global.positive || 0.78)}%</div><div className="lbl">Recensioni positive</div></div>
                <div className="kpi"><div className="num">{global.total_reviews || 18}</div><div className="lbl">Recensioni totali</div></div>
                <div className="kpi"><div className="num">{global.avg_rating ? Number(global.avg_rating).toFixed(1) : '4.5'}</div><div className="lbl">Valutazione media</div></div>
              </div>

              {global.top_themes && (
                <div>
                  <div className="eyebrow mb-1">Temi più amati</div>
                  {(global.top_themes || []).map(t => <span key={t} className="tag">{t}</span>)}
                </div>
              )}
              {global.top_concerns && (
                <div className="mt-2">
                  <div className="eyebrow mb-1">Criticità</div>
                  {(global.top_concerns || []).map(t => <span key={t} className="tag tag-dark">{t}</span>)}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
