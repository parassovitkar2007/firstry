import React, { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, Search, AlertCircle } from 'lucide-react';
import { formatINR, type Order, type OrderStatus } from '../shared/types';
import { useStore } from '../context/StoreContext';

const TRACK_STAGES: Array<{ key: OrderStatus; title: string; desc: string }> = [
  { key: 'placed', title: 'Order Placed', desc: 'Received in our cafe queue' },
  { key: 'confirmed', title: 'Order Confirmed', desc: 'Accepted by our barista team' },
  { key: 'preparing', title: 'Preparing', desc: 'Beans grinding, espresso pulling' },
  { key: 'ready', title: 'Ready for Pickup / Out for Delivery', desc: 'Freshly packed and ready' },
  { key: 'completed', title: 'Completed', desc: 'Delivered or picked up — enjoy!' },
];

export function TrackOrderPage() {
  const { trackOrderId, setTrackOrderId, customerToken } = useStore();
  const [inputId, setInputId] = useState(trackOrderId);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchOrder = useCallback(
    async (idToFetch: string) => {
      const clean = idToFetch.trim().toUpperCase();
      if (!clean) return;
      setLoading(true);
      setError('');
      try {
        const headers: Record<string, string> = {};
        if (customerToken) headers.Authorization = `Bearer ${customerToken}`;
        const res = await fetch(`/api/orders/track/${encodeURIComponent(clean)}`, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Order not found.');
        setOrder(data.order);
        setTrackOrderId(clean);
      } catch (err) {
        setOrder(null);
        setError(err instanceof Error ? err.message : 'Unable to fetch order.');
      } finally {
        setLoading(false);
      }
    },
    [customerToken, setTrackOrderId]
  );

  useEffect(() => {
    if (trackOrderId) {
      setInputId(trackOrderId);
      void fetchOrder(trackOrderId);
    }
  }, [trackOrderId, fetchOrder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchOrder(inputId);
  };

  const currentStageIdx = order
    ? TRACK_STAGES.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="animate-fade-up mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
          Live Status
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#3B2418]">
          Track Your Order
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-[#6E6259]">
          Enter your unique order ID (e.g. BB-261230-A1B2) to check real-time preparation progress.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mx-auto mt-8 flex max-w-lg gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6259]" />
          <input
            type="text"
            value={inputId}
            onChange={(e) => setInputId(e.target.value.toUpperCase())}
            placeholder="Enter Order ID"
            className="w-full rounded-lg border border-[#E2D9CB] bg-white py-3 pl-10 pr-4 font-mono text-sm uppercase tracking-wider text-[#29221D] focus:border-[#B87945] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="whitespace-nowrap rounded-lg bg-[#3B2418] px-6 py-3 text-sm font-semibold text-[#F8F4EC] hover:bg-[#6B4226] disabled:opacity-60"
        >
          {loading ? 'Checking...' : 'Track'}
        </button>
      </form>

      {error && (
        <div className="mx-auto mt-6 flex max-w-lg items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {order && (
        <div className="mt-10 rounded-2xl border border-[#E2D9CB] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2D9CB] pb-5">
            <div>
              <div className="text-xs text-[#6E6259]">Order ID</div>
              <div className="font-mono text-2xl font-bold text-[#3B2418]">{order.id}</div>
              <div className="mt-1 text-xs text-[#6E6259]">
                {order.orderType === 'delivery' ? 'Home Delivery' : 'Cafe Pickup'} · Est.{' '}
                {order.estimatedPrepMins} mins · Payment: {order.payment.status.toUpperCase()}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchOrder(order.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2D9CB] px-3.5 py-2 text-xs font-semibold text-[#3B2418] hover:bg-[#F8F4EC]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Status
            </button>
          </div>

          {order.status === 'cancelled' ? (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
              <div className="font-semibold">This order was cancelled.</div>
              {order.cancelReason && <div className="mt-1 text-xs">{order.cancelReason}</div>}
            </div>
          ) : (
            <ol className="mt-8 space-y-6">
              {TRACK_STAGES.map((stage, idx) => {
                const done = idx <= currentStageIdx;
                const current = idx === currentStageIdx;
                const event = order.timeline.find((e) => e.status === stage.key);
                return (
                  <li key={stage.key} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors ${
                          done
                            ? 'border-[#3B2418] bg-[#3B2418] text-[#F8F4EC]'
                            : 'border-[#E2D9CB] bg-white text-[#6E6259]'
                        }`}
                      >
                        {done ? <Check className="h-4 w-4" strokeWidth={2.5} /> : idx + 1}
                      </div>
                      {idx < TRACK_STAGES.length - 1 && (
                        <div
                          className={`mt-1 h-8 w-0.5 ${
                            idx < currentStageIdx ? 'bg-[#3B2418]' : 'bg-[#E2D9CB]'
                          }`}
                        />
                      )}
                    </div>
                    <div className="pb-2">
                      <div
                        className={`text-sm font-semibold ${
                          current
                            ? 'text-[#B87945]'
                            : done
                            ? 'text-[#3B2418]'
                            : 'text-[#6E6259]'
                        }`}
                      >
                        {stage.title}
                      </div>
                      <div className="text-xs text-[#6E6259]">
                        {event?.note || stage.desc}
                        {event && (
                          <span className="ml-2 tabular-nums text-[#6E6259]/80">
                            ·{' '}
                            {new Date(event.timestamp).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          {/* Items summary */}
          <div className="mt-8 border-t border-[#E2D9CB] pt-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6B4226]">
              Items Ordered
            </h2>
            <ul className="mt-3 divide-y divide-[#E2D9CB] text-sm">
              {order.items.map((item, idx) => (
                <li key={`${item.productId}-${idx}`} className="flex justify-between gap-4 py-2.5">
                  <div>
                    <span className="font-medium text-[#29221D]">
                      {item.quantity} × {item.name}
                    </span>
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
            <div className="mt-3 flex justify-between border-t border-[#E2D9CB] pt-3 text-base font-bold text-[#3B2418]">
              <span>Total</span>
              <span className="tabular-nums">{formatINR(order.pricing.total)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
