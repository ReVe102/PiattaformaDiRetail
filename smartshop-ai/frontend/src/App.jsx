import { Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './components/AuthContext.jsx';
import { CartProvider } from './components/CartContext.jsx';
import { NotificationProvider } from './components/NotificationContext.jsx';
import { DiscountProvider } from './components/DiscountContext.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import Chatbot from './components/Chatbot.jsx';
import CartDrawer from './components/CartDrawer.jsx';

import Home from './pages/Home.jsx';
import Catalog from './pages/Catalog.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Recommendations from './pages/Recommendations.jsx';
import Search from './pages/Search.jsx';
import Sentiment from './pages/Sentiment.jsx';
import Trends from './pages/Trends.jsx';
import Pricing from './pages/Pricing.jsx';
import ShopIntelligence from './pages/ShopIntelligence.jsx';
import Checkout from './pages/Checkout.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Account from './pages/Account.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

function Shell() {
  const { pathname } = useLocation();
  const isCheckout = pathname === '/checkout';
  const isAuth = pathname === '/login' || pathname === '/register' || pathname === '/onboarding';
  const hideChrome = isCheckout;

  return (
    <>
      <ScrollToTop />
      {!hideChrome && <Navbar />}

      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/recommendations" element={<Recommendations />} />
          <Route path="/search" element={<Search />} />
          <Route path="/sentiment" element={<Sentiment />} />
          <Route path="/trends" element={<Trends />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/shop-intelligence" element={<ShopIntelligence />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/account" element={<Account />} />
        </Routes>
      </main>

      {!hideChrome && !isAuth && <Footer />}
      {!hideChrome && <Chatbot />}
      <CartDrawer />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <DiscountProvider>
          <CartProvider>
            <Shell />
          </CartProvider>
        </DiscountProvider>
      </NotificationProvider>
    </AuthProvider>
  );
}
