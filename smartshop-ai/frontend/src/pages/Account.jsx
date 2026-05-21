import { useEffect, useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../components/AuthContext.jsx';
import { useDiscounts } from '../components/DiscountContext.jsx';
import { useNotifications } from '../components/NotificationContext.jsx';
import { api } from '../api.js';
import {
  IconSparkle, IconArrowRight, IconUser, IconHeart, IconCart,
  IconSearch, IconChat, IconStar, IconLeaf, IconRefresh, IconTag,
  IconClock,
} from '../components/Icons.jsx';

/**
 * Account · pagina profilo utente
 * --------------------------------------------------------------------
 * Pagina identita': chi sono io per Essential AI?
 *
 * Sezioni:
 *   1. Hero: avatar con iniziali + status membership
 *   2. Stat strip: contatori COERENTI fetchati dal backend (acquisti,
 *      profumi esplorati, profumi amati, messaggi chat con Aria)
 *   3. Profilo olfattivo come mood-board (5 micro-card, una per domanda)
 *   4. Note amate vs note evitate (2 colonne visuali)
 *   5. Settings account
 *   6. CTA al Per Te (i prodotti sono li')
 *
 * I contatori vengono dal nuovo endpoint /for-you che restituisce stats
 * cosi' il numero di domande risposte dell'onboarding e' coerente con
 * quello effettivamente compilato.
 */

const FAMILY_META = {
  floreale:   { label: 'Floreale',  emoji: '✿', tint: '#d3a8a0' },
  orientale:  { label: 'Orientale', emoji: '◆', tint: '#854F0B' },
  fresco:     { label: 'Fresco',    emoji: '◯', tint: '#0F6E56' },
  legnoso:    { label: 'Legnoso',   emoji: '▲', tint: '#3C3489' },
  gourmand:   { label: 'Gourmand',  emoji: '●', tint: '#BA7517' },
};

const MOOD_META = {
  elegante: 'Elegante',
  sensuale: 'Sensuale',
  minimal:  'Minimale',
  sicuro:   'Sicuro di se\'',
  creativo: 'Creativo',
};

const OCCASION_META = {
  giorno: 'Quotidiano',
  sera:   'Sera',
  estate: 'Estate',
  tutti:  'Sempre',
};

function avatarInitials(name) {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase();
}

function fmtDate(iso) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return null; }
}

export default function Account() {
  const navigate = useNavigate();
  const { user, logout, isAuthenticated } = useAuth();
  const { welcomeOffer, promoCode } = useDiscounts();
  const { activityTick } = useNotifications();

  // Fetch /for-you per gli stats coerenti (chat messages, # domande risposte)
  const [stats, setStats] = useState(null);
  const userId = user?._id || user?.id;
  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    let cancelled = false;
    api.forYou(userId)
      .then(d => { if (!cancelled) setStats(d.stats); })
      .catch(() => { if (!cancelled) setStats(null); });
    return () => { cancelled = true; };
  }, [isAuthenticated, userId, activityTick]); // si aggiorna real-time

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const prefs = user.preferences || {};
  const family = FAMILY_META[prefs.favorite_family] || null;
  const moodLabel = MOOD_META[prefs.mood] || null;
  const occasionLabel = OCCASION_META[prefs.favorite_occasion] || prefs.favorite_occasion || null;
  const memberSince = fmtDate(user.createdAt);
  const welcomeActive = welcomeOffer?.active;

  // Contatori — usa stats dal backend (coerenti col reale) con fallback al user doc
  const purchasesCount = stats?.purchases ?? (user.purchases || []).length;
  const viewedCount    = stats?.viewed    ?? (user.viewed || []).length;
  const chatCount      = stats?.chat_messages ?? 0;
  const lovedCount     = (prefs.loved_perfumes || []).length;
  const answered       = stats?.onboarding_answered ?? 0;
  const totalQuestions = stats?.onboarding_total ?? 6;

  return (
    <div className="container account-page">

      {/* ─── HERO PROFILO ────────────────────────────────────────── */}
      <section className="account-hero">
        <div className="account-hero-bg" />
        <div className="account-hero-inner">
          <div className="account-avatar">
            <span>{avatarInitials(user.name || user.email)}</span>
          </div>
          <div className="account-hero-text">
            <span className="eyebrow"><IconSparkle width={11} height={11} /> Membro Essential AI</span>
            <h1 className="italic">{user.name || 'Profilo'}</h1>
            <p className="account-hero-meta">
              {user.email}
              {memberSince && <span> · iscritto dal {memberSince}</span>}
            </p>
          </div>

          {welcomeActive && (
            <div className="account-welcome-pill">
              <IconTag width={14} height={14} />
              <div>
                <strong>−{welcomeOffer.discount_pct}% attivo</strong>
                <span>codice {promoCode}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ─── STATS COERENTI ───────────────────────────────────────── */}
      <section className="account-stats">
        <StatCard icon={IconCart}   label="Acquisti"          value={purchasesCount} accent="#3C3489" />
        <StatCard icon={IconSearch} label="Profumi esplorati" value={viewedCount}    accent="#0F6E56" />
        <StatCard icon={IconHeart}  label="Profumi amati"     value={lovedCount}     accent="#993556" />
        <StatCard icon={IconChat}   label="Messaggi con Aria" value={chatCount}      accent="#854F0B" />
      </section>

      {/* ─── PROFILO OLFATTIVO (MOOD BOARD) ───────────────────── */}
      <section className="account-section">
        <div className="account-section-head">
          <div>
            <span className="eyebrow">Mood board</span>
            <h2 className="italic">Il tuo profilo olfattivo</h2>
            <p className="text-muted account-section-sub">
              {answered} su {totalQuestions} risposte dell'onboarding compilate.
              <button className="link-inline" onClick={() => navigate('/onboarding')}>
                {answered < totalQuestions ? 'Completalo' : 'Aggiornalo'}
              </button>
            </p>
          </div>
        </div>

        <div className="account-mood-grid">
          <MoodTile
            label="Genere"
            value={prefs.gender}
            display={prefs.gender ? prefs.gender.charAt(0).toUpperCase() + prefs.gender.slice(1) : null}
          />
          <MoodTile
            label="Famiglia"
            value={prefs.favorite_family}
            display={family ? family.label : null}
            decoration={family ? <span className="mood-symbol" style={{ color: family.tint }}>{family.emoji}</span> : null}
            tint={family?.tint}
          />
          <MoodTile
            label="Budget"
            value={prefs.budget}
            display={prefs.budget ? `Fino a €${prefs.budget}` : null}
          />
          <MoodTile
            label="Occasione"
            value={prefs.favorite_occasion}
            display={occasionLabel}
          />
          <MoodTile
            label="Mood"
            value={prefs.mood}
            display={moodLabel}
          />
          <MoodTile
            label="Note da evitare"
            value={(prefs.avoided_notes || []).length > 0 ? prefs.avoided_notes[0] : null}
            display={(prefs.avoided_notes || []).length > 0 ? prefs.avoided_notes[0] : null}
          />
        </div>
      </section>

      {/* ─── NOTE: PREFERITE vs EVITATE ────────────────────────── */}
      <section className="account-section">
        <div className="account-notes-split">
          <div className="account-notes-col loved">
            <span className="eyebrow"><IconHeart width={11} height={11} /> Ti piacciono</span>
            <h3 className="italic mt-1">Profumi che ami</h3>
            <div className="account-tag-row">
              {(prefs.loved_perfumes || []).length > 0
                ? prefs.loved_perfumes.map(p => (
                    <span key={p} className="account-tag account-tag-loved">{p}</span>
                  ))
                : <p className="text-muted account-empty">Non hai ancora indicato profumi che ami. Aggiungili dall'onboarding per affinare il match.</p>}
            </div>
          </div>

          <div className="account-notes-col avoided">
            <span className="eyebrow">Da evitare</span>
            <h3 className="italic mt-1">Note che non ti convincono</h3>
            <div className="account-tag-row">
              {(prefs.avoided_notes || []).length > 0
                ? prefs.avoided_notes.map(n => (
                    <span key={n} className="account-tag account-tag-avoided">{n}</span>
                  ))
                : <p className="text-muted account-empty">Non hai escluso nessuna nota. Sei aperto/a a tutto.</p>}
            </div>
          </div>
        </div>
      </section>

      {/* ─── CTA AL PER TE ─────────────────────────────────────── */}
      <section className="account-section">
        <div className="account-cta-card">
          <div>
            <span className="eyebrow"><IconSparkle width={11} height={11} /> Le tue raccomandazioni</span>
            <h2 className="italic mt-1">Vedi i profumi che l'AI ha scelto per te</h2>
            <p className="text-muted mt-1">
              In base a queste preferenze, alle tue chat con Aria e ai prodotti che esplori, l'AI seleziona una vetrina personale aggiornata in tempo reale.
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/recommendations')}>
            Apri il Per Te <IconArrowRight width={14} height={14} />
          </button>
        </div>
      </section>

      {/* ─── ACCOUNT ──────────────────────────────────────────── */}
      <section className="account-section">
        <div className="account-settings">
          <div>
            <span className="eyebrow">Impostazioni account</span>
            <h2 className="italic mt-1 mb-2">Account</h2>
            <ul className="account-settings-list">
              <li><span className="lbl">Email</span><span className="val">{user.email}</span></li>
              <li><span className="lbl">Iscritto dal</span><span className="val">{memberSince || '—'}</span></li>
              <li><span className="lbl">ID profilo</span><span className="val mono">{String(user._id || user.id).slice(-10)}</span></li>
            </ul>
            <div className="account-settings-actions">
              <button className="btn btn-outline btn-sm" onClick={() => navigate('/onboarding')}>
                <IconRefresh width={13} height={13} /> Rifai onboarding
              </button>
              <button className="btn btn-outline btn-sm" onClick={() => { logout(); navigate('/'); }}>
                Esci dal profilo
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ─── Componenti supporto ───────────────────────────────────── */

function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="account-stat-card" style={{ borderTopColor: accent }}>
      <span className="account-stat-icon" style={{ background: `${accent}14`, color: accent }}>
        <Icon width={16} height={16} />
      </span>
      <div className="account-stat-body">
        <div className="account-stat-value">{value ?? 0}</div>
        <div className="account-stat-label">{label}</div>
      </div>
    </div>
  );
}

function MoodTile({ label, value, display, decoration, tint, wide }) {
  const empty = !value;
  return (
    <div className={`mood-tile ${empty ? 'empty' : ''} ${wide ? 'wide' : ''}`} style={tint ? { borderLeftColor: tint } : undefined}>
      <span className="mood-tile-label">{label}</span>
      <div className="mood-tile-value">
        {empty ? <span className="text-muted">non specificato</span> : (
          <>
            {decoration}
            <span className="mood-tile-text">{display}</span>
          </>
        )}
      </div>
    </div>
  );
}
