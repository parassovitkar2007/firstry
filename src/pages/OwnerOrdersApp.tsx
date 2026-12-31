import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coffee,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  ORDER_STATUS_LABEL,
  formatINR,
  type Order,
  type OrderStatus,
} from '../shared/types';
import { useStore } from '../context/StoreContext';

interface OwnerStatusResponse {
  ownerEmail: string;
  cafeName: string;
  resendEnabled: boolean;
  adminEnvConfigured: boolean;
  adminSetupRequired: boolean;
  authenticated: boolean;
}

interface OwnerOrdersSummary {
  total: number;
  placed: number;
  confirmed: number;
  preparing: number;
  ready: number;
  completed: number;
  cancelled: number;
  totalRevenue: number;
}

type FilterStatus = 'all' | OrderStatus;

const STATUS_FILTERS: Array<{ id: FilterStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'placed', label: 'Placed' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const NEXT_ACTION: Partial<
  Record<OrderStatus, { next: OrderStatus; label: string }>
> = {
  placed: { next: 'confirmed', label: 'Confirm Order' },
  confirmed: { next: 'preparing', label: 'Start Preparing' },
  preparing: { next: 'ready', label: 'Mark Ready' },
  ready: { next: 'completed', label: 'Complete Order' },
};

function statusDotClass(status: OrderStatus): string {
  switch (status) {
    case 'placed':
      return 'bg-[#B87945]';
    case 'confirmed':
      return 'bg-sky-600';
    case 'preparing':
      return 'bg-amber-600';
    case 'ready':
      return 'bg-emerald-600';
    case 'completed':
      return 'bg-[#3B2418]';
    case 'cancelled':
      return 'bg-red-600';
    default:
      return 'bg-stone-400';
  }
}

function statusTextClass(status: OrderStatus): string {
  switch (status) {
    case 'placed':
      return 'text-[#9A5D2B]';
    case 'confirmed':
      return 'text-sky-800';
    case 'preparing':
      return 'text-amber-800';
    case 'ready':
      return 'text-emerald-800';
    case 'completed':
      return 'text-[#3B2418]';
    case 'cancelled':
      return 'text-red-700';
    default:
      return 'text-stone-700';
  }
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatTimeOnly(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

function emailStateLabel(status: Order['email']['ownerStatus']): {
  label: string;
  cls: string;
} {
  switch (status) {
    case 'sent':
      return { label: 'Delivered', cls: 'text-emerald-700' };
    case 'failed':
      return { label: 'Failed', cls: 'text-red-700' };
    case 'not_configured':
      return { label: 'Email not configured', cls: 'text-amber-700' };
    default:
      return { label: 'Pending', cls: 'text-[#6B4226]' };
  }
}

export function OwnerOrdersApp() {
  const {
    ownerToken,
    ownerEmail,
    setOwnerSession,
    logoutOwner,
    navigate,
    showToast,
  } = useStore();

  const [statusMeta, setStatusMeta] = useState<OwnerStatusResponse | null>(null);
  const [loginEmail, setLoginEmail] = useState('psjain17032007@gmail.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<OwnerOrdersSummary>({
    total: 0,
    placed: 0,
    confirmed: 0,
    preparing: 0,
    ready: 0,
    completed: 0,
    cancelled: 0,
    totalRevenue: 0,
  });
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [liveSync, setLiveSync] = useState(true);
  const [resendEnabled, setResendEnabled] = useState(false);

  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [retryingEmailId, setRetryingEmailId] = useState<string | null>(null);
  const [sendingHistory, setSendingHistory] = useState(false);

  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/owner/status')
      .then((res) => res.json())
      .then((data: OwnerStatusResponse) => {
        if (!active) return;
        setStatusMeta(data);
        if (data.ownerEmail) setLoginEmail(data.ownerEmail);
        setResendEnabled(Boolean(data.resendEnabled));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchOrders = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!ownerToken) return;
      if (opts?.silent) setRefreshing(true);
      else setLoadingOrders(true);
      setLoadError(null);

      try {
        const res = await fetch('/api/owner/orders', {
          headers: { Authorization: `Bearer ${ownerToken}` },
        });
        if (res.status === 401) {
          setOwnerSession(null, null);
          setAuthError('Your owner session has expired. Please sign in again.');
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load orders.');

        const incoming: Order[] = Array.isArray(data.orders) ? data.orders : [];

        // Notify owner on newly received orders during background polling
        if (knownOrderIdsRef.current) {
          const newOrders = incoming.filter(
            (o) => !knownOrderIdsRef.current!.has(o.id)
          );
          if (newOrders.length === 1) {
            showToast(
              `New order ${newOrders[0].id} · ${formatINR(newOrders[0].pricing.total)}`,
              'info'
            );
          } else if (newOrders.length > 1) {
            showToast(`${newOrders.length} new orders received.`, 'info');
          }
        }
        knownOrderIdsRef.current = new Set(incoming.map((o) => o.id));

        setOrders(incoming);
        if (data.summary) setSummary(data.summary);
        if (typeof data.resendEnabled === 'boolean') {
          setResendEnabled(data.resendEnabled);
        }
        setLastSyncedAt(new Date().toISOString());

        setSelectedOrderId((prev) => {
          if (prev && incoming.some((o) => o.id === prev)) return prev;
          return incoming[0]?.id ?? null;
        });
      } catch (err) {
        if (!opts?.silent) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to fetch orders.'
          );
        }
      } finally {
        setLoadingOrders(false);
        setRefreshing(false);
      }
    },
    [ownerToken, setOwnerSession, showToast]
  );

  useEffect(() => {
    if (!ownerToken) {
      knownOrderIdsRef.current = null;
      return;
    }
    void fetchOrders();
  }, [ownerToken, fetchOrders]);

  useEffect(() => {
    if (!ownerToken || !liveSync) return;
    const timer = window.setInterval(() => {
      void fetchOrders({ silent: true });
    }, 10000);
    return () => window.clearInterval(timer);
  }, [ownerToken, liveSync, fetchOrders]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/owner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim().toLowerCase(),
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to sign in.');
        return;
      }
      setLoginPassword('');
      setOwnerSession(data.token, data.email);
      showToast('Signed in to Owner Orders Portal.');
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    payload: {
      status: OrderStatus;
      cancelReason?: string;
      paymentStatus?: Order['payment']['status'];
      note?: string;
    }
  ) => {
    if (!ownerToken) return;
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch(`/api/owner/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update order.');

      setShowCancelForm(false);
      setCancelReason('');
      showToast(
        `${orderId} updated to ${ORDER_STATUS_LABEL[payload.status]}.`
      );
      await fetchOrders({ silent: true });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Order update failed.',
        'error'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleRetryEmail = async (orderId: string) => {
    if (!ownerToken) return;
    setRetryingEmailId(orderId);
    try {
      const res = await fetch(
        `/api/owner/orders/${encodeURIComponent(orderId)}/retry-email`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not resend emails.');
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? data.order : o))
      );
      showToast(
        data.resendConfigured
          ? `Order email retried for ${orderId}.`
          : 'Email service is not configured yet.',
        data.resendConfigured ? 'success' : 'info'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to retry email.',
        'error'
      );
    } finally {
      setRetryingEmailId(null);
    }
  };

  const handleSendHistoryEmail = async () => {
    if (!ownerToken) return;
    setSendingHistory(true);
    try {
      const res = await fetch('/api/owner/orders/send-history-email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not email order history.');
      }
      showToast(
        `Sent ${data.orderCount} order${data.orderCount === 1 ? '' : 's'} to ${data.recipient}.`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to send order history.',
        'error'
      );
    } finally {
      setSendingHistory(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer.name.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q) ||
        o.customer.email.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const selectedOrder = useMemo(() => {
    if (!selectedOrderId) return filteredOrders[0] ?? null;
    return (
      filteredOrders.find((o) => o.id === selectedOrderId) ??
      orders.find((o) => o.id === selectedOrderId) ??
      filteredOrders[0] ??
      null
    );
  }, [filteredOrders, orders, selectedOrderId]);

  useEffect(() => {
    setShowCancelForm(false);
    setCancelReason('');
  }, [selectedOrder?.id]);

  // --- Sign-In Gate ---
  if (!ownerToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F4EC] px-4 py-12 text-[#29221D]">
        <div className="w-full max-w-md rounded-2xl border border-[#E2D9CB] bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#3B2418] text-[#F8F4EC]">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-xl font-bold tracking-[0.04em] text-[#3B2418]">
                {statusMeta?.cafeName || 'BREW & BEAN'}
              </p>
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-[#B87945]">
                Owner Orders Portal
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-[#E2D9CB] bg-[#F8F4EC]/70 px-4 py-3 text-xs leading-relaxed text-[#6B4226]">
            <div className="flex items-center gap-2 font-semibold text-[#3B2418]">
              <Lock className="h-3.5 w-3.5 text-[#B87945]" />
              <span>Restricted to Cafe Owner</span>
            </div>
            <p className="mt-1">
              This dedicated orders workspace only accepts sign-in from{' '}
              <span className="font-semibold text-[#3B2418]">
                {statusMeta?.ownerEmail || 'psjain17032007@gmail.com'}
              </span>
              .
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="owner-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[#6B4226]"
              >
                Owner Email
              </label>
              <input
                id="owner-email"
                type="email"
                required
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="owner@example.com"
                className="w-full rounded-xl border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm text-[#29221D] focus:border-[#6B4226] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="owner-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[#6B4226]"
              >
                Owner Password
              </label>
              <div className="relative">
                <input
                  id="owner-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter owner password"
                  className="w-full rounded-xl border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 pr-10 text-sm text-[#29221D] focus:border-[#6B4226] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B4226] hover:text-[#3B2418]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B2418] px-4 py-3 text-sm font-semibold text-[#F8F4EC] transition-colors hover:bg-[#6B4226] disabled:opacity-60"
            >
              {authLoading ? 'Signing in…' : 'Open Orders Portal'}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E2D9CB] pt-4 text-center">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B4226] hover:text-[#3B2418]"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Return to Storefront</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const nextAction = selectedOrder ? NEXT_ACTION[selectedOrder.status] : undefined;
  const isUpdatingSelected = selectedOrder
    ? updatingOrderId === selectedOrder.id
    : false;
  const isRetryingSelected = selectedOrder
    ? retryingEmailId === selectedOrder.id
    : false;

  const filterCount = (id: FilterStatus): number => {
    if (id === 'all') return summary.total;
    return summary[id];
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F4EC] text-[#29221D]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2D9CB] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#3B2418] text-[#F8F4EC]">
              <Coffee className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <h1 className="font-display text-lg font-bold tracking-[0.04em] text-[#3B2418] whitespace-nowrap">
                  {statusMeta?.cafeName || 'BREW & BEAN'}
                </h1>
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#B87945] whitespace-nowrap">
                  Orders
                </span>
              </div>
              <p className="truncate text-xs text-[#6B4226]">
                {ownerEmail || statusMeta?.ownerEmail || 'psjain17032007@gmail.com'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveSync((prev) => !prev)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                liveSync
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-[#E2D9CB] bg-white text-[#6B4226]'
              }`}
              title="Toggle 10-second live order sync"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  liveSync ? 'bg-emerald-600' : 'bg-stone-400'
                }`}
              />
              <span>{liveSync ? 'Live 10s' : 'Paused'}</span>
            </button>

            <button
              type="button"
              onClick={() => void fetchOrders({ silent: true })}
              disabled={refreshing || loadingOrders}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2D9CB] bg-white px-3 py-2 text-xs font-medium text-[#3B2418] transition-colors hover:border-[#B87945] hover:bg-[#F8F4EC] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSendHistoryEmail()}
              disabled={sendingHistory}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#3B2418] px-3.5 py-2 text-xs font-semibold text-[#F8F4EC] transition-colors hover:bg-[#6B4226] disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sendingHistory ? 'Sending…' : 'Email History'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('home')}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2D9CB] bg-white px-3 py-2 text-xs font-medium text-[#6B4226] transition-colors hover:text-[#3B2418]"
            >
              <Store className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Storefront</span>
            </button>

            <button
              type="button"
              onClick={() => void logoutOwner()}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2D9CB] bg-white px-3 py-2 text-xs font-medium text-[#6B4226] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* Compact KPI Strip */}
        <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#E2D9CB] bg-white sm:grid-cols-5">
          {[
            { label: 'New Orders', value: String(summary.placed), accent: 'text-[#B87945]' },
            { label: 'Preparing', value: String(summary.confirmed + summary.preparing), accent: 'text-amber-700' },
            { label: 'Ready', value: String(summary.ready), accent: 'text-emerald-700' },
            { label: 'Completed', value: String(summary.completed), accent: 'text-[#3B2418]' },
            {
              label: 'Total Revenue',
              value: formatINR(summary.totalRevenue),
              accent: 'text-[#3B2418]',
            },
          ].map((stat, idx) => (
            <div
              key={stat.label}
              className={`px-4 py-3.5 ${
                idx > 0 ? 'border-t border-[#E2D9CB] sm:border-l sm:border-t-0' : ''
              } ${idx === 4 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B4226]">
                {stat.label}
              </p>
              <p
                className={`mt-1 text-xl font-bold tabular-nums sm:text-2xl ${stat.accent}`}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </section>

        {/* Filter & Search Bar */}
        <section className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#3B2418] bg-[#3B2418] text-[#F8F4EC]'
                      : 'border-[#E2D9CB] bg-white text-[#6B4226] hover:border-[#B87945] hover:text-[#3B2418]'
                  }`}
                >
                  <span>{f.label}</span>
                  <span
                    className={`tabular-nums ${
                      active ? 'text-[#E2D9CB]' : 'text-[#9C8A7A]'
                    }`}
                  >
                    {filterCount(f.id)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            {lastSyncedAt && (
              <span className="hidden whitespace-nowrap text-[11px] text-[#6B4226] tabular-nums xl:inline">
                Updated {formatTimeOnly(lastSyncedAt)}
              </span>
            )}
            <div className="relative flex-1 md:w-72 md:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B4226]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order ID, name, phone…"
                className="w-full rounded-lg border border-[#E2D9CB] bg-white py-2 pl-9 pr-3 text-xs text-[#29221D] placeholder:text-[#9C8A7A] focus:border-[#6B4226] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {loadError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {loadError}
          </div>
        )}

        {/* Split Orders Workspace */}
        <section className="grid flex-1 grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* Left: Order List */}
          <div
            className={`flex flex-col overflow-hidden rounded-xl border border-[#E2D9CB] bg-white lg:col-span-5 ${
              mobileShowDetail ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[#E2D9CB] px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#6B4226]">
                Incoming Orders
              </h2>
              <span className="text-xs text-[#6B4226] tabular-nums">
                {filteredOrders.length} shown
              </span>
            </div>

            {loadingOrders && orders.length === 0 ? (
              <div className="flex flex-1 items-center justify-center p-10 text-sm text-[#6B4226]">
                Loading orders…
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                <ShoppingBag className="h-8 w-8 text-[#B87945]/70" />
                <p className="mt-3 font-display text-base font-semibold text-[#3B2418]">
                  No orders found
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#6B4226]">
                  {orders.length === 0
                    ? 'New customer orders placed on the storefront will appear here automatically.'
                    : 'Try clearing your search or switching the status filter.'}
                </p>
              </div>
            ) : (
              <div className="max-h-[calc(100vh-290px)] min-h-[360px] divide-y divide-[#E2D9CB] overflow-y-auto">
                {filteredOrders.map((order) => {
                  const isSelected = selectedOrder?.id === order.id;
                  const itemCount = order.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0
                  );
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrderId(order.id);
                        setMobileShowDetail(true);
                      }}
                      className={`flex w-full flex-col gap-2 border-l-4 px-4 py-3.5 text-left transition-colors ${
                        isSelected
                          ? 'border-l-[#3B2418] bg-[#F8F4EC]'
                          : 'border-l-transparent bg-white hover:bg-[#F8F4EC]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-bold tracking-tight text-[#3B2418] tabular-nums">
                            {order.id}
                          </span>
                          <p className="truncate text-xs font-medium text-[#29221D]">
                            {order.customer.name}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-[#3B2418] tabular-nums">
                          {formatINR(order.pricing.total)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <span
                            className={`h-2 w-2 rounded-full ${statusDotClass(
                              order.status
                            )}`}
                          />
                          <span className={statusTextClass(order.status)}>
                            {order.status === 'ready'
                              ? 'Ready'
                              : ORDER_STATUS_LABEL[order.status]}
                          </span>
                        </span>

                        <span className="inline-flex items-center gap-2 text-[#6B4226] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            {order.orderType === 'delivery' ? (
                              <Truck className="h-3 w-3" />
                            ) : (
                              <ShoppingBag className="h-3 w-3" />
                            )}
                            {order.orderType === 'delivery' ? 'Delivery' : 'Pickup'}
                          </span>
                          <span>·</span>
                          <span>
                            {itemCount} item{itemCount === 1 ? '' : 's'}
                          </span>
                          <span>·</span>
                          <span>{formatDateTime(order.createdAt)}</span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Detailed Order Sheet */}
          <div
            className={`flex flex-col overflow-hidden rounded-xl border border-[#E2D9CB] bg-white lg:col-span-7 ${
              mobileShowDetail ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {!selectedOrder ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
                <Coffee className="h-8 w-8 text-[#B87945]/70" />
                <p className="mt-3 font-display text-lg font-semibold text-[#3B2418]">
                  Select an order to inspect
                </p>
                <p className="mt-1 text-xs text-[#6B4226]">
                  Full customer contact details, customizations, and fulfillment
                  controls appear here.
                </p>
              </div>
            ) : (
              <div className="flex h-full flex-col">
                {/* Detail Header */}
                <div className="border-b border-[#E2D9CB] px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setMobileShowDetail(false)}
                    className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#6B4226] hover:text-[#3B2418] lg:hidden"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to orders</span>
                  </button>

                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-display text-2xl font-bold text-[#3B2418] tabular-nums">
                          {selectedOrder.id}
                        </h2>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusTextClass(
                            selectedOrder.status
                          )}`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${statusDotClass(
                              selectedOrder.status
                            )}`}
                          />
                          {ORDER_STATUS_LABEL[selectedOrder.status]}
                        </span>
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6B4226]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Placed {formatDateTime(selectedOrder.createdAt)}
                        </span>
                        <span>·</span>
                        <span>
                          {selectedOrder.orderType === 'delivery'
                            ? 'Delivery'
                            : 'Pickup'}{' '}
                          ({selectedOrder.preferredTime})
                        </span>
                        <span>·</span>
                        <span className="font-medium text-[#3B2418]">
                          Cash on Delivery ·{' '}
                          {selectedOrder.payment.status === 'paid'
                            ? 'Paid'
                            : 'Payment Pending'}
                        </span>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B4226]">
                        Order Total
                      </p>
                      <p className="text-2xl font-bold text-[#3B2418] tabular-nums">
                        {formatINR(selectedOrder.pricing.total)}
                      </p>
                    </div>
                  </div>

                  {/* Workflow Controls */}
                  {selectedOrder.status !== 'cancelled' && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E2D9CB] pt-3.5">
                      {nextAction && (
                        <button
                          type="button"
                          disabled={isUpdatingSelected}
                          onClick={() =>
                            void handleUpdateOrder(selectedOrder.id, {
                              status: nextAction.next,
                            })
                          }
                          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#3B2418] px-4 py-2 text-xs font-semibold text-[#F8F4EC] transition-colors hover:bg-[#6B4226] disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {isUpdatingSelected
                              ? 'Updating…'
                              : nextAction.label}
                          </span>
                        </button>
                      )}

                      {selectedOrder.payment.status !== 'paid' && (
                        <button
                          type="button"
                          disabled={isUpdatingSelected}
                          onClick={() =>
                            void handleUpdateOrder(selectedOrder.id, {
                              status: selectedOrder.status,
                              paymentStatus: 'paid',
                              note: 'Cash collected by owner',
                            })
                          }
                          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60"
                        >
                          <span>Mark Cash Paid</span>
                        </button>
                      )}

                      {selectedOrder.status !== 'completed' && (
                        <button
                          type="button"
                          disabled={isUpdatingSelected}
                          onClick={() => setShowCancelForm((prev) => !prev)}
                          className="ml-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel Order</span>
                        </button>
                      )}
                    </div>
                  )}

                  {showCancelForm && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleUpdateOrder(selectedOrder.id, {
                          status: 'cancelled',
                          cancelReason:
                            cancelReason.trim() || 'Cancelled by cafe owner',
                        });
                      }}
                      className="mt-3 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50/70 p-3 sm:flex-row"
                    >
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Optional cancellation reason…"
                        className="min-w-0 flex-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs text-[#29221D] focus:border-red-400 focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={isUpdatingSelected}
                          className="whitespace-nowrap rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                        >
                          Confirm Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCancelForm(false)}
                          className="whitespace-nowrap rounded-lg border border-[#E2D9CB] bg-white px-3 py-1.5 text-xs font-medium text-[#6B4226]"
                        >
                          Keep
                        </button>
                      </div>
                    </form>
                  )}

                  {selectedOrder.status === 'cancelled' &&
                    selectedOrder.cancelReason && (
                      <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                        <span className="font-semibold">Cancelled:</span>{' '}
                        {selectedOrder.cancelReason}
                      </div>
                    )}
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
                  {/* Customer & Fulfillment */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#E2D9CB] bg-[#F8F4EC]/45 p-4">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B4226]">
                        Customer Details
                      </h3>
                      <p className="mt-2 text-sm font-semibold text-[#3B2418]">
                        {selectedOrder.customer.name}
                      </p>
                      <div className="mt-2 space-y-1.5 text-xs">
                        <a
                          href={`tel:${selectedOrder.customer.phone}`}
                          className="flex items-center gap-2 text-[#6B4226] hover:text-[#3B2418] hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#B87945]" />
                          <span className="tabular-nums">
                            {selectedOrder.customer.phone}
                          </span>
                        </a>
                        <a
                          href={`mailto:${selectedOrder.customer.email}`}
                          className="flex items-center gap-2 break-all text-[#6B4226] hover:text-[#3B2418] hover:underline"
                        >
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#B87945]" />
                          <span>{selectedOrder.customer.email}</span>
                        </a>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E2D9CB] bg-[#F8F4EC]/45 p-4">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B4226]">
                        {selectedOrder.orderType === 'delivery'
                          ? 'Delivery Address'
                          : 'Pickup Details'}
                      </h3>
                      {selectedOrder.orderType === 'delivery' &&
                      selectedOrder.deliveryAddress ? (
                        <div className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-[#29221D]">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B87945]" />
                          <div>
                            <p className="font-medium">
                              {selectedOrder.deliveryAddress.line1}
                            </p>
                            {selectedOrder.deliveryAddress.landmark && (
                              <p className="text-[#6B4226]">
                                Landmark:{' '}
                                {selectedOrder.deliveryAddress.landmark}
                              </p>
                            )}
                            <p className="text-[#6B4226]">
                              {selectedOrder.deliveryAddress.city}{' '}
                              {selectedOrder.deliveryAddress.postalCode}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs leading-relaxed text-[#6B4226]">
                          Customer will pick up at the cafe counter.
                          <br />
                          Preferred time:{' '}
                          <span className="font-medium text-[#3B2418]">
                            {selectedOrder.preferredTime}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {selectedOrder.specialInstructions && (
                    <div className="rounded-xl border border-[#B87945]/40 bg-[#F8F4EC] px-4 py-3 text-xs">
                      <span className="font-semibold uppercase tracking-[0.05em] text-[#9A5D2B]">
                        Special Instructions:
                      </span>{' '}
                      <span className="text-[#29221D]">
                        {selectedOrder.specialInstructions}
                      </span>
                    </div>
                  )}

                  {/* Items Table */}
                  <div className="overflow-hidden rounded-xl border border-[#E2D9CB]">
                    <div className="border-b border-[#E2D9CB] bg-[#F8F4EC]/60 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B4226]">
                      Ordered Items ({selectedOrder.items.length})
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#E2D9CB] text-[11px] text-[#6B4226]">
                            <th className="px-4 py-2 font-medium">Item</th>
                            <th className="px-3 py-2 text-right font-medium">
                              Qty
                            </th>
                            <th className="px-3 py-2 text-right font-medium">
                              Price
                            </th>
                            <th className="px-4 py-2 text-right font-medium">
                              Total
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2D9CB]">
                          {selectedOrder.items.map((item, idx) => (
                            <tr key={`${item.productId}-${idx}`}>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-[#3B2418]">
                                  {item.name}
                                </p>
                                {item.customizationSummary && (
                                  <p className="mt-0.5 text-[11px] text-[#6B4226]">
                                    {item.customizationSummary}
                                  </p>
                                )}
                              </td>
                              <td className="px-3 py-3 text-right font-medium tabular-nums">
                                {item.quantity}
                              </td>
                              <td className="px-3 py-3 text-right text-[#6B4226] tabular-nums">
                                {formatINR(item.unitPrice)}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold text-[#3B2418] tabular-nums">
                                {formatINR(item.lineTotal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Totals */}
                    <div className="space-y-1.5 border-t border-[#E2D9CB] bg-[#F8F4EC]/40 px-4 py-3 text-xs">
                      <div className="flex justify-between text-[#6B4226]">
                        <span>Subtotal</span>
                        <span className="tabular-nums">
                          {formatINR(selectedOrder.pricing.subtotal)}
                        </span>
                      </div>
                      {selectedOrder.pricing.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>
                            Discount
                            {selectedOrder.pricing.discountCode
                              ? ` (${selectedOrder.pricing.discountCode})`
                              : ''}
                          </span>
                          <span className="tabular-nums">
                            −{formatINR(selectedOrder.pricing.discountAmount)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-[#6B4226]">
                        <span>Tax ({selectedOrder.pricing.taxRate}%)</span>
                        <span className="tabular-nums">
                          {formatINR(selectedOrder.pricing.taxAmount)}
                        </span>
                      </div>
                      {selectedOrder.pricing.deliveryFee > 0 && (
                        <div className="flex justify-between text-[#6B4226]">
                          <span>Delivery Fee</span>
                          <span className="tabular-nums">
                            {formatINR(selectedOrder.pricing.deliveryFee)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-[#E2D9CB] pt-2 text-sm font-bold text-[#3B2418]">
                        <span>Total (Cash on Delivery)</span>
                        <span className="tabular-nums">
                          {formatINR(selectedOrder.pricing.total)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Email Notification Status */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2D9CB] px-4 py-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#3B2418]">
                        Order Email Notifications
                      </p>
                      <p className="text-[#6B4226]">
                        Owner:{' '}
                        <span
                          className={`font-semibold ${
                            emailStateLabel(selectedOrder.email.ownerStatus).cls
                          }`}
                        >
                          {emailStateLabel(selectedOrder.email.ownerStatus).label}
                        </span>
                        <span className="mx-2 text-[#E2D9CB]">|</span>
                        Customer:{' '}
                        <span
                          className={`font-semibold ${
                            emailStateLabel(selectedOrder.email.customerStatus)
                              .cls
                          }`}
                        >
                          {
                            emailStateLabel(selectedOrder.email.customerStatus)
                              .label
                          }
                        </span>
                        {!resendEnabled && (
                          <span className="ml-2 text-amber-700">
                            (Resend inactive)
                          </span>
                        )}
                      </p>
                      {selectedOrder.email.lastError && (
                        <p className="text-[11px] text-red-700">
                          Last error: {selectedOrder.email.lastError}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isRetryingSelected}
                      onClick={() => void handleRetryEmail(selectedOrder.id)}
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2D9CB] bg-white px-3 py-1.5 text-xs font-medium text-[#3B2418] hover:border-[#B87945] hover:bg-[#F8F4EC] disabled:opacity-60"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>
                        {isRetryingSelected ? 'Sending…' : 'Retry Email'}
                      </span>
                    </button>
                  </div>

                  {/* Timeline */}
                  {selectedOrder.timeline.length > 0 && (
                    <div>
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B4226]">
                        Status History
                      </h3>
                      <ol className="mt-2.5 space-y-2 border-l border-[#E2D9CB] pl-4">
                        {selectedOrder.timeline.map((ev, idx) => (
                          <li key={`${ev.timestamp}-${idx}`} className="relative text-xs">
                            <span
                              className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white ${statusDotClass(
                                ev.status
                              )}`}
                            />
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="font-semibold text-[#3B2418]">
                                {ev.label}
                              </span>
                              <span className="text-[11px] text-[#6B4226] tabular-nums">
                                {formatDateTime(ev.timestamp)}
                              </span>
                            </div>
                            {ev.note && (
                              <p className="mt-0.5 text-[11px] text-[#6B4226]">
                                {ev.note}
                              </p>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
