import React, { useState } from 'react';
import { Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductImage } from '../components/ProductImage';

export function AboutPage() {
  const { navigate } = useStore();
  return (
    <div className="animate-fade-up">
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
              Our Story
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-[#3B2418] sm:text-5xl">
              Roasted with patience. Poured with intention.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#6E6259]">
              Founded around a single brass-fronted roaster in Mumbai, BREW &amp; BEAN celebrates
              high-elevation Indian specialty estates alongside classic European viennoiserie.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[#6E6259]">
              We work directly with farmers across Chikmagalur, Coorg, and Araku Valley, roasting
              every lot light enough to honor terroir and sweet enough to shine in milk. Our bakery
              ferments dough for forty-eight hours using cultured butter so every croissant arrives
              layered and golden.
            </p>
            <button
              type="button"
              onClick={() => navigate('menu')}
              className="mt-8 rounded-lg bg-[#3B2418] px-7 py-3.5 text-sm font-semibold text-[#F8F4EC] transition-colors hover:bg-[#6B4226]"
            >
              Explore Our Menu
            </button>
          </div>
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-[#EFE8DB]">
              <ProductImage
                src="/src/assets/images/product_pour_over_1798692926579.jpg"
                alt="Single-origin pour over carafe"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-8 border-t border-[#E2D9CB] pt-14 md:grid-cols-3">
          {[
            {
              step: '01. Source',
              body: 'Single-estate micro-lots cupped and scored each harvest season directly with growers at 1,200m–1,500m elevation.',
            },
            {
              step: '02. Roast',
              body: 'Small-batch profiling tailored to each origin’s density and moisture so natural cocoa, citrus, and floral aromatics shine.',
            },
            {
              step: '03. Serve',
              body: 'Filtered water, calibrated burrs, and disciplined recipes ensure every cup tastes balanced in our cafe or at your desk.',
            },
          ].map((item) => (
            <div key={item.step}>
              <h2 className="font-display text-2xl font-semibold text-[#3B2418]">{item.step}</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#6E6259]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const { settings, showToast } = useStore();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send message.');
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
      showToast(data.message || 'Message received!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="animate-fade-up mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
            Get in Touch
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold text-[#3B2418]">
            Visit or write to us
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#6E6259]">
            Questions about wholesale coffee beans, catering orders, private cupping sessions, or
            your online order? Reach out and our team will reply promptly.
          </p>

          <div className="mt-8 space-y-5 border-t border-[#E2D9CB] pt-8 text-sm">
            <div className="flex gap-3.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B87945]" />
              <div>
                <div className="font-semibold text-[#3B2418]">Flagship Cafe</div>
                <div className="mt-0.5 text-[#6E6259]">
                  {settings?.address || '14 Bandra West Heritage Lane, Pali Hill, Mumbai 400050'}
                </div>
              </div>
            </div>
            <div className="flex gap-3.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B87945]" />
              <div>
                <div className="font-semibold text-[#3B2418]">Opening Hours</div>
                <div className="mt-0.5 text-[#6E6259]">
                  {settings?.openingHours || 'Mon – Sun · 7:30 AM – 10:30 PM'}
                </div>
              </div>
            </div>
            <div className="flex gap-3.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#B87945]" />
              <div>
                <div className="font-semibold text-[#3B2418]">Phone</div>
                <div className="mt-0.5 text-[#6E6259]">
                  {settings?.contactPhone || '+91 98200 41200'}
                </div>
              </div>
            </div>
            <div className="flex gap-3.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#B87945]" />
              <div>
                <div className="font-semibold text-[#3B2418]">Email</div>
                <div className="mt-0.5 text-[#6E6259]">
                  {settings?.contactEmail || 'hello@brewandbean.example'}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2D9CB] bg-white p-7 md:p-10 lg:col-span-7">
          <h2 className="font-display text-2xl font-semibold text-[#3B2418]">Send a Message</h2>
          <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                Mobile Number
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                Subject *
              </label>
              <input
                type="text"
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                Message *
              </label>
              <textarea
                rows={5}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-2 rounded-lg bg-[#3B2418] px-6 py-3 text-sm font-semibold text-[#F8F4EC] transition-colors hover:bg-[#6B4226] disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {sending ? 'Sending...' : 'Send Message'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
