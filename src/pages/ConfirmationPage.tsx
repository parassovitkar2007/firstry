import React from 'react';
import { Check, Clock, Mail, MapPin, ArrowRight } from 'lucide-react';
import { formatINR } from '../shared/types';
import { useStore } from '../context/StoreContext';

export function ConfirmationPage() {
  const { lastPlacedOrder, navigate } = useStore();

  if (!lastPlacedOrder) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#3B2418]">No recent order found</h1>
        <p className="mt-2 text-sm text-[#6E6259]">
          Track an existing order by ID or browse our menu to place a fresh order.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('track')}
            className="rounded-lg border border-[#3B2418] px-5 py-2.5 text-sm font-semibold text-[#3B2418]"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => navigate('menu')}
            className="rounded-lg bg-[#3B2418] px-5 py-2.5 text-sm font-semibold text-[#F8F4EC]"
          >
            Explore Menu
          </button>
        </div>
      </div>
    );
  }

  const o = lastPlacedOrder;

  return (
    <div className="animate-fade-up mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:py-20">
      <div className="rounded-2xl border border-[#E2D9CB] bg-white p-7 shadow-sm sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="animate-scale-check flex h-16 w-16 items-center justify-center rounded-full bg-[#3B2418] text-[#F8F4EC]">
            <Check className="h-8 w-8" strokeWidth={2.5} />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
            Order Confirmed
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#3B2418] sm:text-4xl">
            Thank you, {o.customer.name.split(' ')[0]}.
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#6E6259]">
            We’ve logged your order and sent it straight to the espresso bar. Keep your unique order
            ID handy to track live preparation updates.
          </p>
          <div className="mt-5 rounded-xl border border-[#E2D9CB] bg-[#F8F4EC] px-6 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6E6259]">
              Order ID
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold tracking-wider text-[#3B2418]">
              {o.id}
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4 border-y border-[#E2D9CB] py-5 text-sm sm:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B87945]" />
            <div>
              <div className="text-xs text-[#6E6259]">Estimated Prep</div>
              <div className="font-semibold text-[#3B2418]">~{o.estimatedPrepMins} minutes</div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B87945]" />
            <div>
              <div className="text-xs text-[#6E6259]">Fulfillment</div>
              <div className="font-semibold capitalize text-[#3B2418]">
                {o.orderType === 'delivery' ? 'Home Delivery' : 'Cafe Pickup'}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#B87945]" />
            <div>
              <div className="text-xs text-[#6E6259]">Payment Status</div>
              <div className="font-semibold uppercase text-[#3B2418]">{o.payment.status}</div>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6B4226]">
            Itemized Receipt
          </h2>
          <ul className="mt-3 divide-y divide-[#E2D9CB] text-sm">
            {o.items.map((item, idx) => (
              <li key={`${item.productId}-${idx}`} className="flex justify-between gap-4 py-3">
                <div>
                  <div className="font-medium text-[#29221D]">
                    {item.quantity} × {item.name}
                  </div>
                  {item.customizationSummary && (
                    <div className="text-xs text-[#6E6259]">{item.customizationSummary}</div>
                  )}
                </div>
                <span className="tabular-nums font-semibold text-[#3B2418]">
                  {formatINR(item.lineTotal)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-1.5 border-t border-[#E2D9CB] pt-4 text-sm">
            <div className="flex justify-between text-[#6E6259]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(o.pricing.subtotal)}</span>
            </div>
            {o.pricing.discountAmount > 0 && (
              <div className="flex justify-between text-[#6B4226]">
                <span>Discount ({o.pricing.discountCode})</span>
                <span className="tabular-nums">-{formatINR(o.pricing.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#6E6259]">
              <span>GST ({o.pricing.taxRate}%)</span>
              <span className="tabular-nums">{formatINR(o.pricing.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-[#6E6259]">
              <span>Delivery</span>
              <span className="tabular-nums">
                {o.pricing.deliveryFee > 0 ? formatINR(o.pricing.deliveryFee) : 'Free'}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#E2D9CB] pt-2.5 text-base font-bold text-[#3B2418]">
              <span>Total</span>
              <span className="tabular-nums">{formatINR(o.pricing.total)}</span>
            </div>
          </div>
        </div>

        {o.email.ownerStatus !== 'sent' && (
          <div className="mt-6 rounded-xl border border-[#E2D9CB] bg-[#F8F4EC] px-4 py-3 text-xs text-[#6E6259]">
            Order saved securely in the database. Automated email notifications are queued (add{' '}
            <code className="font-mono">RESEND_API_KEY</code> on the server or retry from the Admin
            Dashboard).
          </div>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => navigate('track', { trackId: o.id })}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B2418] px-6 py-3 text-sm font-semibold text-[#F8F4EC] hover:bg-[#6B4226]"
          >
            Track Order Live
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('menu')}
            className="rounded-lg border border-[#E2D9CB] px-6 py-3 text-sm font-medium text-[#3B2418] hover:bg-[#F8F4EC]"
          >
            Continue Browsing
          </button>
        </div>
      </div>
    </div>
  );
}
