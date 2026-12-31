import React, { useState } from 'react';
import { ArrowRight, Coffee, Clock, Award, Leaf } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';

const HERO_IMG = '/src/assets/images/hero_coffee_pour_1798692923897.jpg';
const IMG_HOT = '/src/assets/images/product_hot_latte_1798692924533.jpg';
const IMG_COLD = '/src/assets/images/product_cold_brew_1798692926117.jpg';
const IMG_POUR = '/src/assets/images/product_pour_over_1798692926579.jpg';
const IMG_TEA = '/src/assets/images/product_tea_matcha_1798692924980.jpg';
const IMG_BAKERY = '/src/assets/images/product_bakery_croissant_1798692926935.jpg';

const COLLECTIONS = [
  {
    title: 'Single-Origin Pour Overs',
    subtitle: 'Hand-poured seasonal micro-lots from Chikmagalur and Araku Valley.',
    category: 'Specialty Coffee' as const,
    image: IMG_POUR,
  },
  {
    title: 'Cold Brews & Iced Signatures',
    subtitle: 'Eighteen-hour steep for velvety dark chocolate notes and low acidity.',
    category: 'Cold Coffee' as const,
    image: IMG_COLD,
  },
  {
    title: 'Artisanal Bakery',
    subtitle: '48-hour fermented croissants and 70% dark chocolate tarts baked daily.',
    category: 'Bakery' as const,
    image: IMG_BAKERY,
  },
];

const TESTIMONIALS = [
  {
    quote:
      'The V60 pour-over from Ratnagiri Estate genuinely rivals the best cafes I visited in Tokyo. Clean, floral, and never bitter.',
    author: 'Rohan Deshmukh',
    role: 'Architect, Bandra West',
  },
  {
    quote:
      'Our studio orders iced lattes and butter croissants every Friday morning. Packaging keeps drinks cold and pastries crisp every single time.',
    author: 'Meera Krishnan',
    role: 'Creative Director, Mumbai',
  },
  {
    quote:
      'Ordering took under a minute, customization is exact down to oat milk and sugar level, and the live tracker told me precisely when to walk over.',
    author: 'Siddharth Nair',
    role: 'Product Manager, Pali Hill',
  },
];

export function HomePage() {
  const { products, navigate, catalogLoading, activeCoupons, showToast, settings } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const bestSellers = products.filter((p) => p.bestSeller && p.available).slice(0, 6);
  const displayBestSellers = bestSellers.length > 0 ? bestSellers : products.slice(0, 6);

  const handleNewsletter = async (e: React.FormEvent) => {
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
      if (!res.ok) throw new Error(data.error || 'Subscription failed.');
      setEmail('');
      showToast(data.message || 'Welcome to BREW & BEAN!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to subscribe.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-up">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#29221D]">
        <div className="relative h-[540px] w-full sm:h-[600px] lg:h-[660px]">
          <img
            src={HERO_IMG}
            alt="Barista pouring latte art at BREW & BEAN"
            className="h-full w-full object-cover object-center"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#29221D]/90 via-[#29221D]/55 to-[#29221D]/15" />

          <div className="absolute inset-0 mx-auto flex max-w-7xl flex-col justify-center px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#E2D9CB]">
                Small-Batch Specialty Roastery &amp; Bakery
              </p>
              <h1 className="text-balance mt-4 font-display text-4xl font-semibold leading-[1.1] text-[#F8F4EC] sm:text-5xl lg:text-6xl">
                Your Daily Dose of Happiness.
              </h1>
              <p className="mt-5 max-w-md text-base leading-relaxed text-[#E2D9CB]/95">
                Hand-roasted single-origin espressos, silky pour-overs, and warm laminated pastries
                crafted fresh to order and delivered across the city.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('menu')}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#B87945] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#a66b3a]"
                >
                  Explore Our Menu
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('about')}
                  className="whitespace-nowrap rounded-lg border border-[#F8F4EC]/40 px-6 py-3.5 text-sm font-medium text-[#F8F4EC] transition-colors hover:bg-[#F8F4EC]/10"
                >
                  Our Craft
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Best Sellers */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-[#E2D9CB] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
              Guest Favorites
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[#3B2418] sm:text-4xl">
              Best-Selling Creations
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('menu', { category: 'All' })}
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-[#6B4226] transition-colors hover:text-[#3B2418]"
          >
            View Full Menu
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {catalogLoading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-96 animate-pulse rounded-2xl bg-[#EFE8DB]" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
            {displayBestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Featured Coffee Collections */}
      <section className="border-y border-[#E2D9CB] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
              Curated Menus
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[#3B2418] sm:text-4xl">
              Featured Collections
            </h2>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {COLLECTIONS.map((col) => (
              <button
                key={col.title}
                type="button"
                onClick={() => navigate('menu', { category: col.category })}
                className="group flex flex-col text-left"
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#EFE8DB]">
                  <ProductImage
                    src={col.image}
                    alt={col.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold text-[#3B2418] group-hover:text-[#6B4226]">
                  {col.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6E6259]">{col.subtitle}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[#B87945]">
                  Explore {col.category}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Special Offers + Why Choose Us */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl bg-[#3B2418] p-8 text-[#F8F4EC] md:p-12 lg:col-span-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
                Seasonal Offers
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold leading-tight">
                Elevated coffee, thoughtful perks.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#E2D9CB]/90">
                Apply any active code directly in your shopping cart or at checkout for instant
                savings on handcrafted beverages and freshly baked goods.
              </p>
            </div>

            <div className="mt-8 space-y-3 border-t border-[#6B4226] pt-6">
              {(activeCoupons.length > 0
                ? activeCoupons.slice(0, 3)
                : [
                    { code: 'BREW10', description: '10% off orders above ₹400', minOrderValue: 400 },
                    { code: 'FIRSTCUP', description: '₹80 off your first order', minOrderValue: 300 },
                  ]
              ).map((c) => (
                <div
                  key={c.code}
                  className="flex items-center justify-between gap-4 border-b border-[#6B4226]/50 pb-3 last:border-0 last:pb-0"
                >
                  <div>
                    <div className="font-mono text-sm font-semibold tracking-wider text-[#F8F4EC]">
                      {c.code}
                    </div>
                    <div className="text-xs text-[#E2D9CB]/80">{c.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('menu')}
                    className="whitespace-nowrap rounded-md border border-[#B87945] px-3 py-1.5 text-xs font-medium text-[#F8F4EC] transition-colors hover:bg-[#B87945]"
                  >
                    Order Now
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
            {[
              {
                icon: Coffee,
                title: 'Freshly Roasted Weekly',
                desc: 'We roast 100% specialty Arabica in small batches every Tuesday so beans reach your cup within days of peak degassing.',
              },
              {
                icon: Leaf,
                title: 'Direct Estate Sourcing',
                desc: 'Ethically traced micro-lots from Chikmagalur, Coorg, and Araku Valley partnering directly with multi-generation growers.',
              },
              {
                icon: Award,
                title: 'Precision Extraction',
                desc: 'Every espresso shot is weighed, timed, and calibrated each morning for balanced sweetness and clean aroma.',
              },
              {
                icon: Clock,
                title: 'Crafted On Demand',
                desc: 'Made only when your order arrives — choose pickup or insulated delivery with live step-by-step tracking.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex flex-col justify-between rounded-2xl border border-[#E2D9CB] bg-white p-7"
              >
                <item.icon className="h-6 w-6 text-[#B87945]" strokeWidth={1.6} />
                <div className="mt-6">
                  <h3 className="font-display text-xl font-semibold text-[#3B2418]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6E6259]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="border-t border-[#E2D9CB] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
              Community
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-[#3B2418] sm:text-4xl">
              From Our Regulars
            </h2>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <blockquote
                key={t.author}
                className="flex flex-col justify-between rounded-2xl border border-[#E2D9CB] bg-[#F8F4EC]/60 p-7"
              >
                <p className="font-display text-lg leading-relaxed text-[#29221D]">
                  “{t.quote}”
                </p>
                <footer className="mt-6 border-t border-[#E2D9CB] pt-4">
                  <div className="text-sm font-semibold text-[#3B2418]">{t.author}</div>
                  <div className="text-xs text-[#6E6259]">{t.role}</div>
                </footer>
              </blockquote>
            ))}
          </div>

          {/* Editorial Social Gallery */}
          <div className="mt-20">
            <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#3B2418]">
                  Inside the Roastery
                </h3>
                <p className="mt-1 text-sm text-[#6E6259]">
                  Daily pours and bakery bakes · {settings?.instagramHandle || '@brewandbean.roasters'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('menu')}
                className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6B4226] hover:text-[#3B2418]"
              >
                Shop the Menu
              </button>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[IMG_HOT, IMG_COLD, IMG_POUR, IMG_TEA, IMG_BAKERY].map((src, i) => (
                <div
                  key={src}
                  className="aspect-square overflow-hidden rounded-xl bg-[#EFE8DB]"
                >
                  <ProductImage
                    src={src}
                    alt={`BREW & BEAN gallery moment ${i + 1}`}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Newsletter Strip */}
          <div className="mt-20 rounded-2xl border border-[#E2D9CB] bg-[#F8F4EC] px-6 py-10 text-center sm:px-12">
            <h3 className="font-display text-2xl font-semibold text-[#3B2418] sm:text-3xl">
              Letters from the Roastery
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#6E6259]">
              Receive early invitations to seasonal micro-lot drops, brewing workshops, and quiet
              member offers.
            </p>
            <form
              onSubmit={handleNewsletter}
              className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="flex-1 rounded-lg border border-[#E2D9CB] bg-white px-4 py-3 text-sm text-[#29221D] placeholder:text-[#6E6259]/70 focus:border-[#B87945] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="whitespace-nowrap rounded-lg bg-[#3B2418] px-6 py-3 text-sm font-semibold text-[#F8F4EC] transition-colors hover:bg-[#6B4226] disabled:opacity-60"
              >
                {submitting ? 'Joining...' : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
