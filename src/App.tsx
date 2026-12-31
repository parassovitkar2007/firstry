import React from 'react';
import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { AboutPage, ContactPage } from './pages/AboutContactPages';
import { CheckoutPage } from './pages/CheckoutPage';
import { ConfirmationPage } from './pages/ConfirmationPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { OwnerOrdersApp } from './pages/OwnerOrdersApp';

function ToastShelf() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[60] flex max-w-sm flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon =
          t.tone === 'error' ? AlertCircle : t.tone === 'info' ? Info : CheckCircle2;
        const toneCls =
          t.tone === 'error'
            ? 'border-red-300 bg-red-50 text-red-900'
            : t.tone === 'info'
            ? 'border-[#E2D9CB] bg-white text-[#3B2418]'
            : 'border-[#3B2418] bg-[#3B2418] text-[#F8F4EC]';
        return (
          <div
            key={t.id}
            className={`animate-fade-up flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${toneCls}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function AppShell() {
  const { route } = useStore();

  if (route === 'admin') {
    return (
      <>
        <AdminDashboard />
        <ToastShelf />
      </>
    );
  }

  if (route === 'owner') {
    return (
      <>
        <OwnerOrdersApp />
        <ToastShelf />
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F4EC] text-[#29221D]">
      <Navbar />
      <main className="flex-1">
        {route === 'home' && <HomePage />}
        {route === 'menu' && <MenuPage />}
        {route === 'about' && <AboutPage />}
        {route === 'contact' && <ContactPage />}
        {route === 'checkout' && <CheckoutPage />}
        {route === 'confirmation' && <ConfirmationPage />}
        {route === 'track' && <TrackOrderPage />}
        {route === 'account' && <AccountPage />}
      </main>
      <Footer />
      <ProductModal />
      <CartDrawer />
      <ToastShelf />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
