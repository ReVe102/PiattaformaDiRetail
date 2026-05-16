import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../components/AuthContext.jsx';
import { IconSparkle } from '../components/Icons.jsx';

export default function Register() {
  const navigate = useNavigate();
  const { register, loading } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      await register({ name, email, password });
      navigate('/onboarding');
    } catch (e) { setErr(e.message); }
  };

  return (
    <div className="container">
      <div className="auth-card">
        <span className="eyebrow"><IconSparkle width={14} height={14} style={{ verticalAlign: 'middle' }} /> Crea il tuo profilo</span>
        <h1 className="italic mt-2 mb-1">Una boutique che ti conosce.</h1>
        <p className="text-muted mb-3">
          Registrati per ricevere raccomandazioni personalizzate, salvare la wishlist e parlare con la nostra consulente olfattiva AI che ricorda i tuoi gusti.
        </p>

        <form onSubmit={submit}>
          <div className="field-group">
            <label>Come ti chiami?</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Sofia" />
          </div>
          <div className="field-group">
            <label>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="field-group">
            <label>Password (min 8 caratteri)</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required />
          </div>

          {err && <div className="auth-error">{err}</div>}

          <button type="submit" className="btn btn-primary btn-block btn-lg mt-2" disabled={loading}>
            {loading ? 'Creazione…' : 'Crea il mio profilo'}
          </button>
        </form>

        <p className="text-muted text-center mt-2" style={{ fontSize: '0.78rem' }}>
          Continuando accetti la nostra <a href="#" style={{ textDecoration: 'underline' }}>Privacy Policy</a>.
        </p>

        <p className="text-center text-muted mt-3" style={{ fontSize: '0.92rem' }}>
          Hai già un account? <Link to="/login" style={{ color: 'var(--ink)', textDecoration: 'underline' }}>Accedi</Link>
        </p>
      </div>
    </div>
  );
}
