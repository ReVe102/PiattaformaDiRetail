import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { IconInstagram, IconTikTok, IconPinterest, IconArrowRight } from './Icons.jsx';
import { useAuth } from './AuthContext.jsx';

export default function Footer() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [email, setEmail] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!email.includes('@')) return;
    // L'unico modo di ottenere il -15% e' creare un account: instradiamo
    // l'utente verso la registrazione, pre-compilando l'email.
    navigate(`/register?email=${encodeURIComponent(email)}&from=newsletter`);
  };

  return (
    <footer className="site-footer-v2">
      {/* La newsletter con sconto compare solo per i NON loggati: chi e' gia'
          registrato non deve essere ingannato da un'offerta che non riguarda lui. */}
      {!isAuthenticated && (
        <div className="footer-newsletter">
          <div className="footer-news-text">
            <h2>Crea il profilo,<br/>−15% riservato.</h2>
            <p className="text-muted mt-2">
              Inserisci la tua email per attivare il tuo profilo Essential AI e ricevere
              uno <strong>sconto del 15%</strong> sui profumi scelti dall'AI per te (valido 24 ore).
            </p>
          </div>
          <form className="footer-news-form" onSubmit={submit}>
            <input type="email" placeholder="La tua email" value={email} onChange={e => setEmail(e.target.value)} required aria-label="Email" />
            <button type="submit" aria-label="Iscriviti">
              <IconArrowRight />
            </button>
          </form>
          <div className="footer-social-icons">
            <a href="#" aria-label="Instagram"><IconInstagram /></a>
            <a href="#" aria-label="TikTok"><IconTikTok /></a>
            <a href="#" aria-label="Pinterest"><IconPinterest /></a>
          </div>
        </div>
      )}

      <div className="footer-cols">
        <div className="footer-col">
          <h4>Shop</h4>
          <ul>
            <li><Link to="/catalog">Tutti i profumi</Link></li>
            <li><Link to="/catalog?category=floreale">Floreali</Link></li>
            <li><Link to="/catalog?category=orientale">Orientali</Link></li>
            <li><Link to="/catalog?category=fresco">Freschi</Link></li>
            <li><Link to="/catalog?category=legnoso">Legnosi</Link></li>
            <li><Link to="/catalog?category=gourmand">Gourmand</Link></li>
            <li><Link to="/recommendations">Set scoperta</Link></li>
            <li><a href="#">Refill</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4>About</h4>
          <ul>
            <li><a href="#">La nostra storia</a></li>
            <li><a href="#">I profumieri</a></li>
            <li><a href="#">Sostenibilità</a></li>
            <li><a href="#">Refill & Riciclo</a></li>
            <li><a href="#">Programma fedeltà</a></li>
            <li><Link to="/?focus=for-you">Sconto di benvenuto</Link></li>
          </ul>
        </div>

        <div className="footer-col">
          <h4>Help</h4>
          <ul>
            <li><a href="#">Contattaci</a></li>
            <li><a href="#">FAQ</a></li>
            <li><a href="#">Spedizioni & Resi</a></li>
            <li><a href="#">Account</a></li>
            <li><a href="#">Termini & Condizioni</a></li>
            <li><a href="#">Privacy & GDPR</a></li>
            <li><a href="#">Accessibilità</a></li>
            <li><a href="#">Cookie Preferences</a></li>
          </ul>
        </div>

        <div className="footer-brand-block">
          <div className="footer-access-note">
            <strong>b<sup>•</sup></strong>
            <p>Usiamo il font <em>Atkinson Hyperlegible</em> del Braille Institute per rendere la lettura più accessibile a chi ha disabilità visive.</p>
          </div>
          <div className="footer-logo-handwritten brand-wordmark">Essential <span className="ai">AI</span></div>
        </div>
      </div>

      <div className="footer-bottom-v2">
        <span>© 2026 Essential AI · MVP dimostrativo</span>
        <span>Italia · React · Node · Python</span>
      </div>
    </footer>
  );
}
