import React, { useState } from 'react';
import { Menu, ShoppingBag, User, X } from 'lucide-react';
import { useStore, type PageRoute } from '../context/StoreContext';

const NAV_LINKS: Array<{ id: PageRoute; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'menu', label: 'Menu' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
  { id: 'track', label: 'Track Order' },
];

export function Navbar() {
  const { route, navigate, cartCount, setCartOpen, settings, customerUser } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const handleNav = (id: PageRoute) => {
    navigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2D9CB] bg-[#F8F4EC]/95 backdrop-blur-md">
      {settings?.promoBanner && !bannerDismissed && route !== 'admin' && (
        <div className="flex items-center justify-between gap-4 bg-[#3B2418] px-4 py-2 text-xs text-[#F8F4EC] md:px-8">
          <p className="mx-auto truncate text-center font-medium">{settings.promoBanner}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="shrink-0 text-[#E2D9CB] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Clean 3-zone Top Bar Contract */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="whitespace-nowrap shrink-0 font-display text-xl font-bold tracking-[0.06em] text-[#3B2418] transition-opacity hover:opacity-80"
        >
          {settings?.cafeName || 'BREW & BEAN'}
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active = route === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`relative whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                  active ? 'text-[#3B2418]' : 'text-[#6E6259] hover:text-[#3B2418]'
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#B87945]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Account & Cart action */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => handleNav('account')}
            className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-[#EFE8DB] ${
              route === 'account' ? 'text-[#3B2418]' : 'text-[#6E6259]'
            }`}
            aria-label="Customer Account"
          >
            <User className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">
              {customerUser ? customerUser.name.split(' ')[0] : 'Account'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#3B2418] px-3.5 text-sm font-medium text-[#F8F4EC] transition-colors hover:bg-[#6B4226]"
            aria-label={`Shopping cart with ${cartCount} items`}
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={1.75} />
            <span className="tabular-nums">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#3B2418] hover:bg-[#EFE8DB] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E2D9CB] bg-[#F8F4EC] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNav(link.id)}
                className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  route === link.id
                    ? 'bg-[#EFE8DB] text-[#3B2418]'
                    : 'text-[#6E6259] hover:bg-[#EFE8DB]/60 hover:text-[#3B2418]'
                }`}
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('account')}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#6E6259] hover:bg-[#EFE8DB]/60 hover:text-[#3B2418]"
            >
              Account
            </button>
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="mt-2 border-t border-[#E2D9CB] px-3 pt-3 text-left text-xs font-medium text-[#6E6259] hover:text-[#3B2418]"
            >
              Admin Dashboard
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
