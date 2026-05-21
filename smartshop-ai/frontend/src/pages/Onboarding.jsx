import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../components/AuthContext.jsx';
import { api } from '../api.js';
import { IconSparkle, IconArrowRight } from '../components/Icons.jsx';

/**
 * Onboarding olfattivo · Modulo 4
 * --------------------------------------------------------------------
 * 6 domande mirate per costruire un profilo concreto:
 *   1. gender   — per chi (hard filter sulle raccomandazioni)
 *   2. family   — famiglia olfattiva preferita
 *   3. budget   — budget di riferimento
 *   4. occasion — quando lo indossera'
 *   5. avoid    — nota da evitare
 *   6. mood     — immagine da proiettare
 *
 * Le risposte alimentano direttamente lo scoring del motore di
 * raccomandazione. Il "gender" e' usato anche come HARD FILTER: se
 * l'utente sceglie "donna" non vedra' MAI un profumo solo per uomo
 * tra gli scontati. Lo stesso per "uomo". "unisex" non filtra nulla.
 */

const STEPS = [
  {
    key: 'gender',
    question: 'Per chi sceglieremo le fragranze?',
    options: [
      { val: 'donna', label: 'Per me · Donna' },
      { val: 'uomo', label: 'Per me · Uomo' },
      { val: 'unisex', label: 'Sono aperto/a · Unisex' },
    ],
  },
  {
    key: 'family',
    question: 'Quale famiglia olfattiva ti attira di piu\'?',
    options: [
      { val: 'floreale', label: 'Floreali · rosa, iris, peonia' },
      { val: 'orientale', label: 'Orientali · ambra, oud, spezie' },
      { val: 'fresco', label: 'Freschi · agrumi, marino, te' },
      { val: 'legnoso', label: 'Legnosi · vetiver, sandalo, cedro' },
      { val: 'gourmand', label: 'Gourmand · vaniglia, caffe, miele' },
    ],
  },
  {
    key: 'budget',
    question: 'Budget di riferimento per una bottiglia?',
    options: [
      { val: 100, label: 'Fino a € 100' },
      { val: 150, label: 'Fino a € 150' },
      { val: 250, label: 'Fino a € 250' },
      { val: 500, label: 'Senza limiti, voglio il top' },
    ],
  },
  {
    key: 'occasion',
    question: 'Quando lo indosserai principalmente?',
    options: [
      { val: 'giorno', label: 'Quotidiano · ufficio, citta\'' },
      { val: 'sera', label: 'Sera · cene, eventi, appuntamenti' },
      { val: 'estate', label: 'Estate · spiaggia, vacanze' },
      { val: 'tutti', label: 'Tutti i giorni · cerco varieta\'' },
    ],
  },
  {
    key: 'avoid',
    question: 'C\'e\' una nota che proprio non sopporti?',
    options: [
      { val: 'nessuna', label: 'Nessuna · sono aperto/a a tutto' },
      { val: 'oud', label: 'Oud intenso' },
      { val: 'gourmand_dolce', label: 'Gourmand zuccherino' },
      { val: 'tabacco_cuoio', label: 'Tabacco e cuoio' },
      { val: 'acquatico', label: 'Acquatico/sportivo' },
      { val: 'aldeide', label: 'Aldeidico classico' },
    ],
  },
  {
    key: 'mood',
    question: 'L\'immagine che vuoi proiettare?',
    options: [
      { val: 'elegante', label: 'Elegante · raffinato e riconoscibile' },
      { val: 'sensuale', label: 'Sensuale · magnetico e avvolgente' },
      { val: 'minimal', label: 'Minimale · pulito e discreto' },
      { val: 'sicuro', label: 'Sicuro di se\' · deciso e diretto' },
      { val: 'creativo', label: 'Creativo · unico, fuori dagli schemi' },
    ],
  },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);

  const choose = async (val) => {
    const key = STEPS[step].key;
    const next = { ...answers, [key]: val };
    setAnswers(next);

    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      await finalize(next);
    }
  };

  const finalize = async (final) => {
    setSaving(true);
    try {
      const preferences = {
        gender: final.gender,
        favorite_family: final.family,
        budget: final.budget,
        favorite_occasion: final.occasion,
        avoided_notes: final.avoid && final.avoid !== 'nessuna' ? [final.avoid] : [],
        mood: final.mood,
        favorite_notes: [],
        // numero domande effettivamente risposte (per coerenza dei contatori)
        questions_answered: Object.keys(final).length,
        questions_total: STEPS.length,
      };
      const res = await api.updateMe({ preferences });
      if (res.user) updateUser(res.user);
    } catch (err) { console.error(err); }
    finally { setSaving(false); navigate('/?welcome=1'); }
  };

  const skip = () => finalize(answers);

  if (saving) {
    return (
      <div className="container">
        <div className="auth-card text-center">
          <span className="eyebrow"><IconSparkle width={14} height={14} style={{ verticalAlign: 'middle' }} /> Personalizzazione</span>
          <h2 className="italic mt-2">Sto preparando il tuo profilo olfattivo…</h2>
          <p className="text-muted mt-2">Tra un istante riceverai le prime raccomandazioni con uno sconto del 15% riservato.</p>
        </div>
      </div>
    );
  }

  const current = STEPS[step];

  return (
    <div className="container">
      <div className="auth-card" style={{ maxWidth: '640px' }}>
        <div className="onboarding-progress">
          {STEPS.map((_, i) => (
            <span key={i} className={`onboarding-dot ${i <= step ? 'active' : ''}`} />
          ))}
        </div>
        <span className="eyebrow">Passo {step + 1} di {STEPS.length}</span>
        <h1 className="italic mt-2 mb-3">{current.question}</h1>

        <div className="onboarding-options">
          {current.options.map(opt => (
            <button key={opt.val} className="onboarding-option" onClick={() => choose(opt.val)}>
              <span>{opt.label}</span>
              <IconArrowRight width={16} height={16} />
            </button>
          ))}
        </div>

        <div className="text-center mt-3">
          <button onClick={skip} className="text-muted" style={{ fontSize: '0.85rem', textDecoration: 'underline', background: 'transparent' }}>
            Salta — preferisco esplorare per conto mio
          </button>
        </div>

        <p className="text-muted text-center mt-2" style={{ fontSize: '0.78rem' }}>
          Ciao {user?.name || 'utente'}, queste {STEPS.length} risposte alimentano l'AI di Essential
          per scegliere i tuoi profumi e applicare lo sconto del 15%.
        </p>
      </div>
    </div>
  );
}
