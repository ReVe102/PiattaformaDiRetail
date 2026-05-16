import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../components/AuthContext.jsx';

export default function Login() {
  const navigate = useNavigate();
  const { login, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      await login({ email, password });
      navigate('/');
    } catch (e) { setErr(e.message); }
  };

  return (
    <div className="container">
      <div className="auth-card">
        <span className="eyebrow">Bentornato/a</span>
        <h1 className="italic mt-2 mb-3">Accedi al tuo profilo.</h1>

        <form onSubmit={submit}>
          <div className="field-group">
            <label>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
          </div>
          <div className="field-group">
            <label>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>

          {err && <div className="auth-error">{err}</div>}

          <button type="submit" className="btn btn-primary btn-block btn-lg mt-2" disabled={loading}>
            {loading ? 'Accesso…' : 'Accedi'}
          </button>
        </form>

        <p className="text-center text-muted mt-3" style={{ fontSize: '0.92rem' }}>
          Non hai un account? <Link to="/register" style={{ color: 'var(--ink)', textDecoration: 'underline' }}>Registrati</Link>
        </p>
      </div>
    </div>
  );
}
