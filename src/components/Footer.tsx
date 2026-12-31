import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { settings, navigate, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not subscribe.');
      setEmail('');
      showToast(data.message || 'Subscribed to our roastery notes.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t border-[#E2D9CB] bg-[#3B2418] text-[#F8F4EC]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-4">
          <div className="font-display text-2xl font-bold tracking-[0.06em]">
            {settings?.cafeName || 'BREW & BEAN'}
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#E2D9CB]/85">
            Small-batch specialty coffee roasted for clarity, warmth, and everyday ritual. Fresh
            laminated bakery pulled from our ovens daily.
          </p>
        </div>

        <div className="md:col-span-2">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-[#B87945]">
            Explore
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[#E2D9CB]">
            <li>
              <button type="button" onClick={() => navigate('menu')} className="hover:text-white">
                Our Menu
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('about')} className="hover:text-white">
                Our Story
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('track')} className="hover:text-white">
                Track Order
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('contact')} className="hover:text-white">
                Contact Us
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-[#B87945]">
            Visit &amp; Hours
          </h3>
          <div className="mt-4 space-y-2 text-sm leading-relaxed text-[#E2D9CB]">
            <p>{settings?.address || '14 Bandra West Heritage Lane, Pali Hill, Mumbai 400050'}</p>
            <p>{settings?.openingHours || 'Mon – Sun · 7:30 AM – 10:30 PM'}</p>
            <p>{settings?.contactPhone || '+91 98200 41200'}</p>
            <p>{settings?.contactEmail || 'hello@brewandbean.example'}</p>
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-[#B87945]">
            Roastery Notes
          </h3>
          <p className="mt-4 text-sm text-[#E2D9CB]/85">
            Seasonal micro-lots and bakery releases, sent once a month.
          </p>
          <form onSubmit={handleSubscribe} className="mt-3 flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email"
              className="min-w-0 flex-1 rounded-lg border border-[#6B4226] bg-[#29221D]/40 px-3 py-2 text-xs text-[#F8F4EC] placeholder:text-[#E2D9CB]/50 focus:border-[#B87945] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="whitespace-nowrap rounded-lg bg-[#B87945] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#a66b3a]"
            >
              Join
            </button>
          </form>
        </div>
      </div>

      <div className="border-t border-[#6B4226]/50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-[#E2D9CB]/75 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} {settings?.cafeName || 'BREW & BEAN'}. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span>{settings?.instagramHandle || '@brewandbean.roasters'}</span>
            <button
              type="button"
              onClick={() => navigate('owner')}
              className="underline-offset-4 hover:text-white hover:underline"
            >
              Owner Portal
            </button>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="underline-offset-4 hover:text-white hover:underline"
            >
              Admin Dashboard
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
