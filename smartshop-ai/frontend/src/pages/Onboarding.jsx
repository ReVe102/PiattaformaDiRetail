import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../components/AuthContext.jsx';
import { api } from '../api.js';
import { IconSparkle, IconArrowRight } from '../components/Icons.jsx';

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
    question: 'Quale famiglia olfattiva ti attira di più?',
    options: [
      { val: 'floreale', label: 'Floreali · rosa, iris, peonia' },
      { val: 'orientale', label: 'Orientali · ambra, oud, spezie' },
      { val: 'fresco', label: 'Freschi · agrumi, marino, tè' },
      { val: 'legnoso', label: 'Legnosi · vetiver, sandalo, cedro' },
      { val: 'gourmand', label: 'Gourmand · vaniglia, caffè, miele' },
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
    question: 'Quando lo indosserai?',
    options: [
      { val: 'giorno', label: 'Quotidiano, ufficio' },
      { val: 'sera', label: 'Sera e occasioni speciali' },
      { val: 'estate', label: 'Estate e vacanze' },
      { val: 'tutti', label: 'Tutti i giorni, anche varietà' },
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
      setSaving(true);
      try {
        const preferences = {
          gender: next.gender,
          favorite_family: next.family,
          budget: next.budget,
          favorite_occasion: next.occasion,
          favorite_notes: [],
        };
        const res = await api.updateMe({ preferences });
        if (res.user) updateUser(res.user);
      } catch (err) { console.error(err); }
      finally { setSaving(false); navigate('/?welcome=1'); }
    }
  };

  const skip = () => navigate('/');

  if (saving) {
    return (
      <div className="container">
        <div className="auth-card text-center">
          <span className="eyebrow"><IconSparkle width={14} height={14} style={{ verticalAlign: 'middle' }} /> Personalizzazione</span>
          <h2 className="italic mt-2">Sto preparando il tuo profilo olfattivo…</h2>
          <p className="text-muted mt-2">Tra un istante riceverai le prime raccomandazioni.</p>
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
          Ciao {user?.name || 'utente'}, queste informazioni alimentano la consulente olfattiva AI.
        </p>
      </div>
    </div>
  );
}
