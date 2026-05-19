import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { api } from '../api.js';

/**
 * NotificationContext
 * ----------------------------------------------------------------------
 * Stato globale delle notifiche dell'utente. Combina:
 *
 *  1. POLLING passivo ogni 20s: per scoprire scadenze imminenti del
 *     welcome offer o aggiornamenti maturati in background.
 *
 *  2. PUSH reattivo via `triggerRefresh()`: ogni volta che l'utente
 *     compie un'azione rilevante (chat con Aria, visualizzazione di
 *     un prodotto, aggiunta al carrello) chiamiamo subito il backend
 *     per ricalcolare il Per Te. Cosi' la sezione "scelti per te" e
 *     la campanella si aggiornano senza ricaricare la pagina.
 *
 *  3. EVENT BUS globale: un semplice `window` event dispatcher cosi'
 *     ogni componente puo' segnalare "ho fatto qualcosa, ricontrolla"
 *     senza accoppiarsi a questo Context.
 *
 * Espone anche un canale `pulse(key)` che le pagine usano per
 * scatenare animazioni una-tantum (titolo "Per Te" che lampeggia,
 * shake della campanella).
 */

const NotificationContext = createContext(null);
const POLL_MS = 20 * 1000;             // poll passivo ogni 20s
const DEBOUNCE_MS = 600;               // raggruppa eventi ravvicinati
const MIN_REFRESH_INTERVAL_MS = 1500;  // anti-flood: non piu' di 1 fetch / 1.5s

/** Nome dell'evento globale pubblicato su `window` per segnalare attivita'. */
export const PROFILE_ACTIVITY_EVENT = 'smartshop:activity';

/**
 * Helper esportato: ogni componente puo' chiamarlo per annunciare
 * un'azione utile alla profilazione senza dover importare il context.
 * Es: `signalActivity('chat')` dopo un messaggio ad Aria.
 */
export function signalActivity(kind = 'generic', detail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(PROFILE_ACTIVITY_EVENT, {
    detail: { kind, ts: Date.now(), ...detail },
  }));
}

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [pulses, setPulses] = useState({}); // { 'per-te': timestamp, 'bell': timestamp }
  const [activityTick, setActivityTick] = useState(0); // i consumer (ForYou, Recommendations) si abbonano a questo
  const previousIdsRef = useRef(new Set());
  const lastFetchRef = useRef(0);
  const debounceTimerRef = useRef(null);

  const userId = user?._id || user?.id;

  const fetchNotifications = useCallback(async () => {
    if (!userId) return;
    lastFetchRef.current = Date.now();
    try {
      const data = await api.notifications(userId);
      const list = data.notifications || [];
      const currentIds = new Set(list.map(n => n.id));
      const newOnes = [...currentIds].filter(id => !previousIdsRef.current.has(id));
      if (previousIdsRef.current.size > 0 && newOnes.length > 0) {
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
      // silent fail
    }
  }, [userId]);

  /**
   * Richiesta di aggiornamento "reattiva" (post-azione utente):
   *  - debounce 600 ms (se l'utente fa piu' azioni in rapida sequenza)
   *  - anti-flood: non rifetcha se sono passati < 1.5s dall'ultima volta
   *  - incrementa `activityTick` cosi' i componenti collegati (ForYouSection,
   *    Recommendations) rifanno il loro fetch /for-you.
   */
  const triggerRefresh = useCallback((reason = 'manual') => {
    if (!isAuthenticated || !userId) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      const elapsed = Date.now() - lastFetchRef.current;
      const wait = Math.max(0, MIN_REFRESH_INTERVAL_MS - elapsed);
      setTimeout(() => {
        fetchNotifications();
        // notifica i consumer (Per Te) di rifare la loro fetch
        setActivityTick(t => t + 1);
      }, wait);
    }, DEBOUNCE_MS);
  }, [isAuthenticated, userId, fetchNotifications]);

  // Polling passivo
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

  // Event bus globale: ascolta tutti gli `smartshop:activity`
  useEffect(() => {
    if (!isAuthenticated) return;
    const handler = (e) => triggerRefresh(e.detail?.kind || 'activity');
    window.addEventListener(PROFILE_ACTIVITY_EVENT, handler);
    return () => window.removeEventListener(PROFILE_ACTIVITY_EVENT, handler);
  }, [isAuthenticated, triggerRefresh]);

  // Riconcilia quando la tab torna in foreground (tab in background salta i polling)
  useEffect(() => {
    if (!isAuthenticated) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') triggerRefresh('visibility');
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [isAuthenticated, triggerRefresh]);

  const markRead = useCallback(async (ids) => {
    if (!userId || !ids || ids.length === 0) return;
    setNotifications(curr => curr.map(n => ids.includes(n.id) ? { ...n, read: true } : n));
    setUnread(curr => Math.max(0, curr - ids.length));
    try {
      await api.markNotificationsRead(userId, ids);
    } catch { /* offline */ }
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
      triggerRefresh,
      activityTick,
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
