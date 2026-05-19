import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { api } from '../api.js';

/**
 * NotificationContext
 * ----------------------------------------------------------------------
 * Stato globale delle notifiche dell'utente. Polla il backend ogni 60s
 * per far apparire dinamicamente nuovi avvisi (sconti, aggiornamenti del
 * Per Te, scadenze in arrivo) senza dover ricaricare la pagina.
 *
 * Espone anche un canale `pulse(key)` che le pagine usano per chiedere
 * un'animazione una-tantum su elementi correlati (es. la voce di menu
 * "Per Te" si illumina quando arriva una nuova notifica).
 */

const NotificationContext = createContext(null);
const POLL_MS = 60 * 1000;

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [pulses, setPulses] = useState({}); // { 'per-te': timestamp }
  const previousIdsRef = useRef(new Set());

  const userId = user?._id || user?.id;

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await api.notifications(userId);
      const list = data.notifications || [];
      // Trigger pulse se sono comparse notifiche nuove rispetto al fetch precedente
      const currentIds = new Set(list.map(n => n.id));
      const newOnes = [...currentIds].filter(id => !previousIdsRef.current.has(id));
      if (previousIdsRef.current.size > 0 && newOnes.length > 0) {
        // C'e' qualcosa di nuovo: pulsa il "Per Te" e la campanella
        setPulses(prev => ({
          ...prev,
          'per-te': Date.now(),
          'bell': Date.now(),
        }));
      }
      previousIdsRef.current = currentIds;
      setNotifications(list);
      setUnread(data.unread || 0);
    } catch {
      // silent fail: la campanella resta come prima
    }
  }, [userId]);

  // Polling
  useEffect(() => {
    if (!isAuthenticated || !userId) {
      setNotifications([]);
      setUnread(0);
      previousIdsRef.current = new Set();
      return;
    }
    fetchNotifications();
    const t = setInterval(fetchNotifications, POLL_MS);
    return () => clearInterval(t);
  }, [isAuthenticated, userId, fetchNotifications]);

  const markRead = useCallback(async (ids) => {
    if (!userId || !ids || ids.length === 0) return;
    setNotifications(curr => curr.map(n => ids.includes(n.id) ? { ...n, read: true } : n));
    setUnread(curr => Math.max(0, curr - ids.length));
    try {
      await api.markNotificationsRead(userId, ids);
    } catch { /* offline: lo stato locale resta comunque marcato */ }
  }, [userId]);

  const markAllRead = useCallback(() => {
    const ids = notifications.filter(n => !n.read).map(n => n.id);
    if (ids.length > 0) markRead(ids);
  }, [notifications, markRead]);

  const pulse = useCallback((key) => {
    setPulses(prev => ({ ...prev, [key]: Date.now() }));
  }, []);

  return (
    <NotificationContext.Provider value={{
      notifications, unread,
      open, setOpen,
      markRead, markAllRead,
      pulse, pulses,
      refresh: fetchNotifications,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications deve essere dentro NotificationProvider');
  return ctx;
}
