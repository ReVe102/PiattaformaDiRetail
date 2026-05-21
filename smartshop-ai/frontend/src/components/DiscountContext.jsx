import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { useNotifications } from './NotificationContext.jsx';
import { api } from '../api.js';

/**
 * DiscountContext
 * ----------------------------------------------------------------------
 * Tiene in memoria la mappa degli sconti personali calcolati dall'AI per
 * l'utente loggato. Ogni componente che mostra un prezzo (ProductCard,
 * ProductDetail, CartDrawer, Checkout) puo' chiedere a questo context
 * "questo prodotto ha uno sconto attivo per me?" e applicare il prezzo
 * corretto in modo coerente in tutto il sito.
 *
 * Si rinfresca:
 *   - al mount (utente loggato)
 *   - quando il NotificationContext segnala una nuova attivita' (chat, view, ecc.)
 *   - quando la finestra welcome cambia stato (attivo → scaduto)
 */

const DiscountContext = createContext(null);

export function DiscountProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const { activityTick } = useNotifications();
  const [discounts, setDiscounts] = useState({});       // { p001: { discount_pct, discounted_price, original_price, ... } }
  const [welcomeOffer, setWelcomeOffer] = useState(null);
  const [promoCode, setPromoCode] = useState(null);

  const userId = user?._id || user?.id;

  const fetchDiscounts = useCallback(async () => {
    if (!isAuthenticated || !userId) {
      setDiscounts({});
      setWelcomeOffer(null);
      setPromoCode(null);
      return;
    }
    try {
      const data = await api.personalDiscounts(userId);
      setDiscounts(data.discounts || {});
      setWelcomeOffer(data.welcome_offer || null);
      setPromoCode(data.promo_code || null);
    } catch {
      // silent
    }
  }, [isAuthenticated, userId]);

  useEffect(() => { fetchDiscounts(); }, [fetchDiscounts, activityTick]);

  /** Ritorna lo sconto per un singolo prodotto, o null se non scontato. */
  const getDiscount = useCallback((productId) => {
    if (!productId) return null;
    return discounts[productId] || null;
  }, [discounts]);

  /**
   * Helper: prende un product oggetto e ritorna { isOnSale, originalPrice,
   * finalPrice, discountPct, savings } pronto per la UI.
   */
  const priceFor = useCallback((product) => {
    const original = Number(product?.price) || 0;
    const d = getDiscount(product?.id);
    if (d && welcomeOffer?.active) {
      return {
        isOnSale: true,
        originalPrice: original,
        finalPrice: d.discounted_price,
        discountPct: d.discount_pct,
        savings: d.savings,
      };
    }
    return {
      isOnSale: false,
      originalPrice: original,
      finalPrice: original,
      discountPct: 0,
      savings: 0,
    };
  }, [getDiscount, welcomeOffer]);

  return (
    <DiscountContext.Provider value={{
      discounts, welcomeOffer, promoCode,
      getDiscount, priceFor,
      refresh: fetchDiscounts,
    }}>
      {children}
    </DiscountContext.Provider>
  );
}

export function useDiscounts() {
  const ctx = useContext(DiscountContext);
  if (!ctx) {
    // Fallback "no-op" in caso il provider non sia nell'albero (es. ad
    // alcune pagine indipendenti). Ritorna sempre sconto zero.
    return {
      discounts: {},
      welcomeOffer: null,
      promoCode: null,
      getDiscount: () => null,
      priceFor: (product) => ({
        isOnSale: false,
        originalPrice: Number(product?.price) || 0,
        finalPrice: Number(product?.price) || 0,
        discountPct: 0,
        savings: 0,
      }),
      refresh: () => {},
    };
  }
  return ctx;
}
