import { Link, NavLink } from 'react-router-dom';
import { IconSearch, IconUser, IconCart, IconHeart } from './Icons.jsx';
import { useCart } from './CartContext.jsx';
import { useAuth } from './AuthContext.jsx';
import { useNotifications } from './NotificationContext.jsx';
import NotificationBell from './NotificationBell.jsx';

export default function Navbar() {
  const { count, openDrawer } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { pulses } = useNotifications();

  // Quando il backend annuncia un aggiornamento del Per Te animiamo la voce
  // di menu corrispondente (chiave 'per-te' settata dal NotificationContext).
  const perTePulse = pulses?.['per-te'] || 0;

  const primary = [
    { to: '/catalog', label: 'Shop' },
    { to: '/recommendations', label: 'Per Te', pulseKey: 'per-te' },
    { to: '/search', label: 'Trova' },
    { to: '/trends', label: 'Trend' },
  ];

  return (
    <>
      <div className="top-banner">
        Spedizione gratuita oltre € 80 · Campioncini omaggio in ogni ordine
        {' · '}
        {isAuthenticated
          ? <span>Bentornato/a, <strong>{user?.name}</strong></span>
          : <Link to="/register" style={{ color: 'inherit', textDecoration: 'underline' }}>Crea il tuo profilo</Link>}
      </div>
      <header className="navbar">
        <div className="nav-left">
          {primary.map(l => {
            // La chiave include il timestamp del pulse: cosi' React rimonta
            // l'elemento e l'animazione CSS riparte ad ogni nuovo evento.
            const reactKey = l.pulseKey === 'per-te' && perTePulse
              ? `${l.to}-${perTePulse}`
              : l.to;
            return (
              <NavLink
                key={reactKey}
                to={l.to}
                className={({ isActive }) => {
                  const base = isActive ? 'active' : '';
                  const pulse = l.pulseKey && perTePulse ? 'navlink-pulse' : '';
                  return [base, pulse].filter(Boolean).join(' ');
                }}
              >
                {l.label}
              </NavLink>
            );
          })}
        </div>

        <Link to="/" className="logo logo-brand">Essential <span className="logo-ai">AI</span></Link>

        <div className="nav-right">
          <Link to="/search" className="icon-btn" aria-label="Cerca"><IconSearch /></Link>
          {isAuthenticated && <NotificationBell />}
          <Link to={isAuthenticated ? '/account' : '/login'} className="icon-btn" aria-label="Account">
            <IconUser />
          </Link>
          <Link to="/recommendations" className="icon-btn" aria-label="Wishlist"><IconHeart /></Link>
          <button className="icon-btn" aria-label="Carrello" onClick={openDrawer}>
            <IconCart />
            {count > 0 && <span className="cart-count">{count}</span>}
          </button>
        </div>
      </header>
    </>
  );
}
