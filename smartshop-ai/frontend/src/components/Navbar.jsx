import { Link, NavLink } from 'react-router-dom';
import { IconSearch, IconUser, IconCart, IconHeart } from './Icons.jsx';
import { useCart } from './CartContext.jsx';
import { useAuth } from './AuthContext.jsx';

export default function Navbar() {
  const { count, openDrawer } = useCart();
  const { user, isAuthenticated } = useAuth();

  const primary = [
    { to: '/catalog', label: 'Shop' },
    { to: '/recommendations', label: 'Per Te' },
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
          {primary.map(l => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => isActive ? 'active' : ''}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <Link to="/" className="logo">smartshop</Link>

        <div className="nav-right">
          <Link to="/search" className="icon-btn" aria-label="Cerca"><IconSearch /></Link>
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
