import { useMemo } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../components/AuthContext.jsx';
import { useDiscounts } from '../components/DiscountContext.jsx';
import {
  IconSparkle, IconArrowRight, IconUser, IconHeart, IconCart,
  IconSearch, IconChat, IconStar, IconLeaf, IconRefresh, IconTag,
  IconClock,
} from '../components/Icons.jsx';

/**
 * Account · pagina profilo utente
 * --------------------------------------------------------------------
 * Niente raccomandazioni di prodotti qui (quelle vivono in /recommendations).
 * Questa e' la pagina identita': chi sono io per Esential AI?
 *
 * Sezioni:
 *   1. Hero: avatar con iniziali + segment badge + status membership
 *   2. Stat strip: acquisti, visti, carrello, sconto attivo (se in finestra)
 *   3. Profilo olfattivo come mood-board (6 micro-card)
 *   4. Note amate vs note evitate (2 colonne visuali)
 *   5. Sezione account (email, gestione, esci)
 *   6. CTA al Per Te (i prodotti sono li')
 */

const FAMILY_META = {
  floreale:   { label: 'Floreale',  emoji: '✿', tint: '#d3a8a0' },
  orientale:  { label: 'Orientale', emoji: '◆', tint: '#854F0B' },
  fresco:     { label: 'Fresco',    emoji: '◯', tint: '#0F6E56' },
  legnoso:    { label: 'Legnoso',   emoji: '▲', tint: '#3C3489' },
  gourmand:   { label: 'Gourmand',  emoji: '●', tint: '#BA7517' },
};

const SEASON_META = {
  primavera: { label: 'Primavera', tint: '#8a9b78' },
  estate:    { label: 'Estate',    tint: '#c8a96a' },
  autunno:   { label: 'Autunno',   tint: '#854F0B' },
  inverno:   { label: 'Inverno',   tint: '#3C3489' },
};

const SILLAGE_META = {
  discreta: { label: 'Discreta', dots: 1 },
  media:    { label: 'Media',    dots: 2 },
  intensa:  { label: 'Intensa',  dots: 3 },
};

const MOOD_META = {
  elegante: 'Elegante',
  sensuale: 'Sensuale',
  minimal:  'Minimale',
  sicuro:   'Sicuro di se\'',
  creativo: 'Creativo',
};

/** Genera 2 iniziali colorate per l'avatar. */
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

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const prefs = user.preferences || {};
  const stats = {
    purchases: (user.purchases || []).length,
    viewed: (user.viewed || []).length,
    cart: (user.cart || []).length,
    loved: (prefs.loved_perfumes || []).length,
  };

  const family = FAMILY_META[prefs.favorite_family] || null;
  const season = SEASON_META[prefs.favorite_season] || null;
  const sillage = SILLAGE_META[prefs.sillage] || null;
  const moodLabel = MOOD_META[prefs.mood] || null;
  const memberSince = fmtDate(user.createdAt);

  const welcomeActive = welcomeOffer?.active;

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
            <span className="eyebrow"><IconSparkle width={11} height={11} /> Membro Esential AI</span>
            <h1 className="italic">{user.name || 'Profilo'}</h1>
            <p className="account-hero-meta">
              {user.email}
              {memberSince && <span> · iscritto dal {memberSince}</span>}
            </p>
          </div>

          {/* Box sconto attivo se nella finestra 24h */}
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

      {/* ─── STATS ─────────────────────────────────────────────── */}
      <section className="account-stats">
        <StatCard icon={IconCart}   label="Acquisti"        value={stats.purchases} accent="#3C3489" />
        <StatCard icon={IconSearch} label="Profumi esplorati" value={stats.viewed} accent="#0F6E56" />
        <StatCard icon={IconHeart}  label="Profumi amati"   value={stats.loved}   accent="#993556" />
        <StatCard icon={IconChat}   label="Chat con Aria"   value={user.chat_context && Object.keys(user.chat_context).length > 0 ? '✓' : '—'} accent="#854F0B" />
      </section>

      {/* ─── PROFILO OLFATTIVO (MOOD BOARD) ───────────────────── */}
      <section className="account-section">
        <div className="account-section-head">
          <div>
            <span className="eyebrow">Mood board</span>
            <h2 className="italic">Il tuo profilo olfattivo</h2>
            <p className="text-muted account-section-sub">
              Composto dalle {Object.keys(prefs).filter(k => prefs[k]).length} risposte dell'onboarding.
              <button className="link-inline" onClick={() => navigate('/onboarding')}>Aggiornalo</button>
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
            display={prefs.favorite_occasion ? prefs.favorite_occasion.charAt(0).toUpperCase() + prefs.favorite_occasion.slice(1) : null}
          />
          <MoodTile
            label="Stagione"
            value={prefs.favorite_season}
            display={season ? season.label : null}
            tint={season?.tint}
          />
          <MoodTile
            label="Sillage"
            value={prefs.sillage}
            display={sillage ? sillage.label : null}
            decoration={sillage ? (
              <div className="sillage-dots">
                {[1, 2, 3].map(n => (
                  <span key={n} className={`sillage-dot ${n <= sillage.dots ? 'active' : ''}`} />
                ))}
              </div>
            ) : null}
          />
          <MoodTile
            label="Mood"
            value={prefs.mood}
            display={moodLabel}
            wide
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
