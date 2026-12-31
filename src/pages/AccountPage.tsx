import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, MapPin, Package, Plus, Trash2, User } from 'lucide-react';
import { formatINR, ORDER_STATUS_LABEL, type Order } from '../shared/types';
import { useStore } from '../context/StoreContext';

export function AccountPage() {
  const { customerToken, customerUser, setCustomerSession, logoutCustomer, navigate, showToast } =
    useStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [authErr, setAuthErr] = useState('');
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState<'orders' | 'addresses' | 'profile'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    line1: '',
    landmark: '',
    city: 'Mumbai',
    postalCode: '',
  });
  const [profileForm, setProfileForm] = useState({ name: '', phone: '' });

  const loadOrders = useCallback(async () => {
    if (!customerToken) return;
    setOrdersLoading(true);
    try {
      const res = await fetch('/api/auth/orders', {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders ?? []);
      }
    } finally {
      setOrdersLoading(false);
    }
  }, [customerToken]);

  useEffect(() => {
    if (customerUser) {
      setProfileForm({ name: customerUser.name, phone: customerUser.phone });
      void loadOrders();
    }
  }, [customerUser, loadOrders]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErr('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login' ? { email: form.email, password: form.password } : form;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed.');
      setCustomerSession(data.token, data.user);
      setForm({ name: '', email: '', phone: '', password: '' });
      showToast(mode === 'login' ? `Welcome back, ${data.user.name}!` : 'Account created!');
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    const res = await fetch('/api/auth/profile', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify(profileForm),
    });
    const data = await res.json();
    if (res.ok) {
      setCustomerSession(customerToken, data.user);
      showToast('Profile updated.');
    } else {
      showToast(data.error || 'Failed to update profile.', 'error');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    const res = await fetch('/api/auth/addresses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify(addrForm),
    });
    const data = await res.json();
    if (res.ok) {
      setCustomerSession(customerToken, data.user);
      setAddrForm({ label: 'Home', line1: '', landmark: '', city: 'Mumbai', postalCode: '' });
      showToast('Delivery address saved.');
    } else {
      showToast(data.error || 'Could not save address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!customerToken) return;
    const res = await fetch(`/api/auth/addresses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const data = await res.json();
    if (res.ok) {
      setCustomerSession(customerToken, data.user);
      showToast('Address removed.', 'info');
    }
  };

  if (!customerUser) {
    return (
      <div className="animate-fade-up mx-auto max-w-md px-4 py-14 sm:py-20">
        <div className="rounded-2xl border border-[#E2D9CB] bg-white p-7 sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
            BREW &amp; BEAN Account
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#3B2418]">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h1>
          <p className="mt-1.5 text-sm text-[#6E6259]">
            Save delivery addresses and revisit your past coffee orders. Guest checkout is always
            available too.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-[#EFE8DB] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setAuthErr('');
              }}
              className={`rounded-md py-2 text-xs font-semibold ${
                mode === 'login' ? 'bg-white text-[#3B2418] shadow-sm' : 'text-[#6E6259]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setAuthErr('');
              }}
              className={`rounded-md py-2 text-xs font-semibold ${
                mode === 'register' ? 'bg-white text-[#3B2418] shadow-sm' : 'text-[#6E6259]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B2418]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-lg border border-[#E2D9CB] px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B2418]">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-lg border border-[#E2D9CB] px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:outline-none"
                  />
                </div>
              </>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B2418]">
                Email Address
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B2418]">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:outline-none"
              />
            </div>
            {authErr && <p className="text-xs font-medium text-red-700">{authErr}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#3B2418] py-3 text-sm font-semibold text-[#F8F4EC] hover:bg-[#6B4226] disabled:opacity-60"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-up mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2D9CB] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
            My Account
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-[#3B2418]">
            Welcome, {customerUser.name}
          </h1>
          <p className="text-sm text-[#6E6259]">{customerUser.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void logoutCustomer()}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E2D9CB] bg-white px-4 py-2 text-xs font-semibold text-[#3B2418] hover:bg-[#F8F4EC]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      <div className="mt-6 flex gap-2 border-b border-[#E2D9CB]">
        {[
          { id: 'orders' as const, label: 'Order History', icon: Package },
          { id: 'addresses' as const, label: 'Saved Addresses', icon: MapPin },
          { id: 'profile' as const, label: 'Profile', icon: User },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-3 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'border-[#3B2418] text-[#3B2418]'
                : 'border-transparent text-[#6E6259] hover:text-[#3B2418]'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="mt-6">
          {ordersLoading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-[#EFE8DB]" />
          ) : orders.length === 0 ? (
            <div className="rounded-2xl border border-[#E2D9CB] bg-white p-12 text-center">
              <p className="font-display text-xl text-[#3B2418]">No orders yet</p>
              <p className="mt-1 text-sm text-[#6E6259]">
                Your past coffee orders and live statuses will appear here.
              </p>
              <button
                type="button"
                onClick={() => navigate('menu')}
                className="mt-5 rounded-lg bg-[#3B2418] px-5 py-2.5 text-xs font-semibold text-[#F8F4EC]"
              >
                Explore Menu
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[#E2D9CB] bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-mono text-sm font-bold text-[#3B2418]">{order.id}</div>
                      <div className="text-xs text-[#6E6259]">
                        {new Date(order.createdAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}{' '}
                        · {ORDER_STATUS_LABEL[order.status]}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="tabular-nums text-base font-bold text-[#3B2418]">
                        {formatINR(order.pricing.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('track', { trackId: order.id })}
                        className="rounded-lg border border-[#3B2418] px-3.5 py-1.5 text-xs font-semibold text-[#3B2418] hover:bg-[#3B2418] hover:text-white"
                      >
                        Track
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 text-xs text-[#6E6259]">
                    {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div className="space-y-3">
            {customerUser.addresses.length === 0 ? (
              <p className="text-sm text-[#6E6259]">No saved delivery addresses yet.</p>
            ) : (
              customerUser.addresses.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start justify-between rounded-xl border border-[#E2D9CB] bg-white p-4"
                >
                  <div className="text-sm">
                    <div className="font-semibold text-[#3B2418]">{a.label}</div>
                    <div className="mt-0.5 text-[#6E6259]">
                      {a.line1}
                      {a.landmark ? `, ${a.landmark}` : ''}, {a.city} - {a.postalCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAddress(a.id)}
                    aria-label="Delete address"
                    className="text-[#6E6259] hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="space-y-3 rounded-2xl border border-[#E2D9CB] bg-white p-6"
          >
            <h2 className="font-display text-lg font-semibold text-[#3B2418]">Add New Address</h2>
            <input
              type="text"
              placeholder="Label (Home, Office)"
              value={addrForm.label}
              onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
              className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Street address & apartment"
              value={addrForm.line1}
              onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
              className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="City"
                value={addrForm.city}
                onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Postal code"
                value={addrForm.postalCode}
                onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B2418] px-4 py-2.5 text-xs font-semibold text-[#F8F4EC]"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Address
            </button>
          </form>
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="mt-6 max-w-md space-y-4 rounded-2xl border border-[#E2D9CB] bg-white p-6"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3B2418]">Full Name</label>
            <input
              type="text"
              required
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="w-full rounded-lg border border-[#E2D9CB] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3B2418]">Mobile Number</label>
            <input
              type="tel"
              required
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="w-full rounded-lg border border-[#E2D9CB] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#3B2418] px-5 py-2.5 text-xs font-semibold text-[#F8F4EC]"
          >
            Save Changes
          </button>
        </form>
      )}
    </div>
  );
}
