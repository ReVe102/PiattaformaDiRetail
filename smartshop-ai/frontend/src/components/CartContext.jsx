import { createContext, useContext, useState, useCallback } from 'react';
import { signalActivity } from './NotificationContext.jsx';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]); // [{ product, qty }]
  const [drawerOpen, setDrawerOpen] = useState(false);

  const add = useCallback((product, qty = 1) => {
    setItems(curr => {
      const idx = curr.findIndex(i => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...curr];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...curr, { product, qty }];
    });
    setDrawerOpen(true);
    // Segnala l'attivita': il Per Te puo' rifare la fetch
    // (un prodotto in carrello cambia la selezione).
    signalActivity('cart', { productId: product?.id });
  }, []);

  const remove = useCallback((productId) => {
    setItems(curr => curr.filter(i => i.product.id !== productId));
  }, []);

  const updateQty = useCallback((productId, qty) => {
    setItems(curr => curr.map(i => i.product.id === productId ? { ...i, qty: Math.max(1, qty) } : i));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);

  return (
    <CartContext.Provider value={{
      items, count, subtotal,
      add, remove, updateQty, clear,
      drawerOpen, openDrawer: () => setDrawerOpen(true), closeDrawer: () => setDrawerOpen(false),
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
