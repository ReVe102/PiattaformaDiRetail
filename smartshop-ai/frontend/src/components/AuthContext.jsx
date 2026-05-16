import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const AuthContext = createContext(null);
const STORAGE_KEY = 'smartshop_auth';

function loadStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}

function saveStored(payload) {
  if (payload) localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  else localStorage.removeItem(STORAGE_KEY);
}

export function AuthProvider({ children }) {
  const initial = loadStored();
  const [token, setToken] = useState(initial?.token || null);
  const [user, setUser] = useState(initial?.user || null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.user) setUser(d.user); else logout(); })
      .catch(() => {});
    // eslint-disable-next-line
  }, []);

  const register = useCallback(async ({ email, password, name }) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registrazione fallita');
      setToken(data.token);
      setUser(data.user);
      saveStored({ token: data.token, user: data.user });
      return data;
    } finally { setLoading(false); }
  }, []);

  const login = useCallback(async ({ email, password }) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login fallito');
      setToken(data.token);
      setUser(data.user);
      saveStored({ token: data.token, user: data.user });
      return data;
    } finally { setLoading(false); }
  }, []);

  const logout = useCallback(() => {
    setToken(null); setUser(null); saveStored(null);
  }, []);

  const updateUser = useCallback((patch) => {
    const next = { ...user, ...patch };
    setUser(next);
    saveStored({ token, user: next });
  }, [user, token]);

  return (
    <AuthContext.Provider value={{
      token, user, loading,
      isAuthenticated: !!token,
      register, login, logout, updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere dentro AuthProvider');
  return ctx;
}
