import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  Coffee,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  Shield,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatINR,
  ORDER_STATUS_LABEL,
  PRODUCT_CATEGORIES,
  type ContactMessage,
  type Coupon,
  type DashboardSummary,
  type NewsletterEntry,
  type Order,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type PublicConfig,
  type ShopSettings,
} from '../shared/types';
import { useStore } from '../context/StoreContext';
import { ProductImage } from '../components/ProductImage';

type AdminTab = 'overview' | 'orders' | 'products' | 'coupons' | 'settings' | 'inquiries';

interface AdminStatus {
  adminSetupRequired: boolean;
  adminEnvConfigured: boolean;
  resendEnabled: boolean;
  adminEmail: string;
}

const IMAGE_PRESETS = [
  { label: 'Hot Latte', url: '/src/assets/images/product_hot_latte_1798692924533.jpg' },
  { label: 'Cold Brew', url: '/src/assets/images/product_cold_brew_1798692926117.jpg' },
  { label: 'Pour Over', url: '/src/assets/images/product_pour_over_1798692926579.jpg' },
  { label: 'Tea & Matcha', url: '/src/assets/images/product_tea_matcha_1798692924980.jpg' },
  { label: 'Bakery & Tart', url: '/src/assets/images/product_bakery_croissant_1798692926935.jpg' },
];

export function AdminDashboard() {
  const { adminToken, adminEmail, setAdminSession, logoutAdmin, navigate, refreshCatalog, showToast } =
    useStore();

  const [statusInfo, setStatusInfo] = useState<AdminStatus | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authErr, setAuthErr] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [integrations, setIntegrations] = useState<PublicConfig | null>(null);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [newsletter, setNewsletter] = useState<NewsletterEntry[]>([]);
  const [loading, setLoading] = useState(false);

  // Order filters & selected order
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Product editor modal state
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<{ id: string; name: string } | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [sendingHistory, setSendingHistory] = useState(false);

  // Coupon form
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    type: 'percentage' as 'percentage' | 'fixed',
    value: 10,
    minOrderValue: 300,
    maxDiscount: 200,
    expiresAt: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
  });

  const checkAdminStatus = useCallback(async () => {
    const res = await fetch('/api/admin/status', {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    });
    if (res.ok) {
      const data = (await res.json()) as AdminStatus;
      setStatusInfo(data);
      if (!authEmail && data.adminEmail) setAuthEmail(data.adminEmail);
    }
  }, [adminToken, authEmail]);

  useEffect(() => {
    void checkAdminStatus();
  }, [checkAdminStatus]);

  const loadAllAdminData = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    const headers = { Authorization: `Bearer ${adminToken}` };
    try {
      const [dashRes, ordRes, catRes, cpnRes, setRes, msgRes] = await Promise.all([
        fetch('/api/admin/dashboard', { headers }),
        fetch('/api/admin/orders', { headers }),
        fetch('/api/catalog'),
        fetch('/api/admin/coupons', { headers }),
        fetch('/api/admin/settings', { headers }),
        fetch('/api/admin/messages', { headers }),
      ]);
      if (dashRes.status === 401) {
        setAdminSession(null, null);
        return;
      }
      if (dashRes.ok) setSummary((await dashRes.json()) as DashboardSummary);
      if (ordRes.ok) setOrders(((await ordRes.json()).orders ?? []) as Order[]);
      if (catRes.ok) setProducts(((await catRes.json()).products ?? []) as Product[]);
      if (cpnRes.ok) setCoupons(((await cpnRes.json()).coupons ?? []) as Coupon[]);
      if (setRes.ok) {
        const sd = await setRes.json();
        setSettings(sd.settings as ShopSettings);
        setIntegrations(sd.integrations as PublicConfig);
      }
      if (msgRes.ok) {
        const md = await msgRes.json();
        setMessages(md.messages ?? []);
        setNewsletter(md.newsletter ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [adminToken, setAdminSession]);

  useEffect(() => {
    if (adminToken) void loadAllAdminData();
  }, [adminToken, loadAllAdminData]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErr('');
    setAuthLoading(true);
    try {
      const endpoint = statusInfo?.adminSetupRequired ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail.trim(), password: authPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed.');
      setAdminSession(data.token, data.email);
      setAuthPassword('');
      showToast(
        statusInfo?.adminSetupRequired
          ? 'Admin password claimed and session started.'
          : 'Signed in to Admin Dashboard.'
      );
      void checkAdminStatus();
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        status,
        cancelReason: status === 'cancelled' ? cancelReason.trim() || 'Cancelled by cafe admin' : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not update order.', 'error');
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    if (selectedOrder?.id === orderId) setSelectedOrder(data.order);
    setCancelReason('');
    showToast(`Order ${orderId} marked ${ORDER_STATUS_LABEL[status]}.`);
    void loadAllAdminData();
  };

  const handleRetryEmail = async (orderId: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/retry-email`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Email retry failed.', 'error');
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    if (selectedOrder?.id === orderId) setSelectedOrder(data.order);
    showToast(
      data.resendConfigured
        ? 'Email notification retry completed.'
        : 'RESEND_API_KEY not configured yet on server.',
      data.resendConfigured ? 'success' : 'info'
    );
  };

  const handleSendOrderHistory = async () => {
    if (!adminToken) return;
    setSendingHistory(true);
    try {
      const res = await fetch('/api/admin/orders/send-history-email', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Could not send order history email.', data.resendConfigured === false ? 'info' : 'error');
        return;
      }
      showToast(`Order history (${data.orderCount} orders) emailed to ${data.recipient}.`);
    } catch {
      showToast('Network error sending order history email.', 'error');
    } finally {
      setSendingHistory(false);
    }
  };

  const handleImageUpload = async (file: File) => {
    if (!adminToken) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Please select an image under 2 MB.', 'error');
      return;
    }
    setUploadingImg(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image upload failed.');
      setEditingProduct((prev) => ({ ...prev, imageUrl: data.imageUrl }));
      showToast('Image uploaded successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingProduct) return;
    const isEdit = Boolean(editingProduct.id);
    const url = isEdit ? `/api/admin/products/${editingProduct.id}` : '/api/admin/products';
    const res = await fetch(url, {
      method: isEdit ? 'PATCH' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        ...editingProduct,
        price: Number(editingProduct.price),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to save product.', 'error');
      return;
    }
    setEditingProduct(null);
    showToast(isEdit ? 'Product updated.' : 'Product added to menu.');
    await Promise.all([loadAllAdminData(), refreshCatalog()]);
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    setConfirmDeleteProduct(null);
    if (res.ok) {
      showToast(`Deleted ${name}.`, 'info');
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(newCoupon),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not create coupon.', 'error');
      return;
    }
    setNewCoupon({
      ...newCoupon,
      code: '',
      description: '',
    });
    showToast(`Coupon ${data.coupon.code} created.`);
    void loadAllAdminData();
  };

  const handleToggleCoupon = async (coupon: Coupon) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ active: !coupon.active }),
    });
    if (res.ok) {
      void loadAllAdminData();
      void refreshCatalog();
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/coupons/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      showToast('Coupon deleted.', 'info');
      void loadAllAdminData();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !settings) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        ...settings,
        deliveryFee: Number(settings.deliveryFee),
        freeDeliveryThreshold: Number(settings.freeDeliveryThreshold),
        taxPercent: Number(settings.taxPercent),
        minOrderValue: Number(settings.minOrderValue),
        estimatedPrepMins: Number(settings.estimatedPrepMins),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to save settings.', 'error');
      return;
    }
    setSettings(data.settings);
    await refreshCatalog();
    showToast('Cafe settings updated.');
  };

  // --- Admin Login / First-Run Setup Gate ---
  if (!adminToken) {
    const isSetup = Boolean(statusInfo?.adminSetupRequired);
    return (
      <div className="min-h-screen bg-[#F8F4EC] px-4 py-14">
        <div className="mx-auto max-w-md rounded-2xl border border-[#E2D9CB] bg-white p-8 shadow-sm">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B4226] hover:text-[#3B2418]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Storefront
          </button>

          <div className="mt-6 flex items-center gap-2.5 text-[#3B2418]">
            <Shield className="h-5 w-5 text-[#B87945]" />
            <span className="text-xs font-semibold uppercase tracking-[0.1em]">
              Protected Workspace
            </span>
          </div>

          <h1 className="mt-2 font-display text-3xl font-semibold text-[#3B2418]">
            {isSetup ? 'Claim Admin Access' : 'Admin Sign In'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6E6259]">
            {isSetup
              ? 'First-run setup: create your cafe owner login to manage orders, menu products, coupons, and email notifications. This setup locks permanently once saved.'
              : 'Sign in with your administrator credentials to manage the cafe.'}
          </p>

          <form onSubmit={handleAdminAuth} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B2418]">
                Owner Email
              </label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="owner@brewandbean.example"
                className="w-full rounded-lg border border-[#E2D9CB] px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B2418]">
                {isSetup ? 'Create Admin Password (min 8 chars)' : 'Admin Password'}
              </label>
              <input
                type="password"
                required
                minLength={isSetup ? 8 : 1}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full rounded-lg border border-[#E2D9CB] px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:outline-none"
              />
            </div>
            {authErr && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {authErr}
              </div>
            )}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-lg bg-[#3B2418] py-3 text-sm font-semibold text-[#F8F4EC] hover:bg-[#6B4226] disabled:opacity-60"
            >
              {authLoading
                ? 'Verifying...'
                : isSetup
                ? 'Create Admin Account'
                : 'Sign In to Dashboard'}
            </button>
          </form>

          {!isSetup && statusInfo?.adminEnvConfigured && (
            <p className="mt-4 text-xs text-[#6E6259]">
              Protected via server <code className="font-mono">ADMIN_PASSWORD</code> environment secret.
            </p>
          )}
        </div>
      </div>
    );
  }

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.trim().toLowerCase();
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer.name.toLowerCase().includes(q) ||
        o.customer.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'products', label: 'Products', icon: Coffee },
    { id: 'coupons', label: 'Coupons', icon: Tag },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
    { id: 'inquiries', label: 'Inquiries', icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen bg-[#F5F2EC] lg:flex">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-[#E2D9CB] bg-[#3B2418] text-[#F8F4EC] lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-6 py-5 lg:block">
          <div>
            <div className="font-display text-lg font-bold tracking-[0.06em]">
              BREW &amp; BEAN
            </div>
            <div className="text-xs text-[#E2D9CB]/70">Store Administration</div>
          </div>
          <button
            type="button"
            onClick={() => void logoutAdmin()}
            className="text-xs text-[#E2D9CB] hover:text-white lg:hidden"
          >
            Sign Out
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-4 lg:pb-6">
          {NAV_ITEMS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#6B4226] text-white'
                    : 'text-[#E2D9CB]/85 hover:bg-[#6B4226]/50 hover:text-white'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-[#6B4226]/60 px-6 py-5 text-xs text-[#E2D9CB]/80 lg:block">
          <div className="truncate font-medium text-white">{adminEmail}</div>
          <div className="mt-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-1.5 text-left hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              View Live Storefront
            </button>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="flex items-center gap-1.5 text-left hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-5 sm:p-8 lg:p-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E2D9CB] pb-4">
          <div>
            <p className="text-xs text-[#6E6259]">BREW &amp; BEAN / Admin</p>
            <h1 className="font-display text-2xl font-semibold text-[#3B2418] sm:text-3xl">
              {NAV_ITEMS.find((i) => i.id === tab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2D9CB] bg-white px-3.5 py-2 text-xs font-semibold text-[#3B2418] hover:bg-[#F8F4EC]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {(tab === 'orders' || tab === 'overview') && (
              <button
                type="button"
                disabled={sendingHistory}
                onClick={() => void handleSendOrderHistory()}
                title={`Send order history to ${settings?.ownerEmail || 'owner email'}`}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#3B2418] px-3.5 py-2 text-xs font-semibold text-[#F8F4EC] hover:bg-[#6B4226] disabled:opacity-60"
              >
                <Mail className="h-3.5 w-3.5" />
                {sendingHistory ? 'Sending...' : 'Email Order History'}
              </button>
            )}
            {tab === 'products' && (
              <button
                type="button"
                onClick={() =>
                  setEditingProduct({
                    name: '',
                    category: 'Hot Coffee',
                    price: 220,
                    shortDescription: '',
                    description: '',
                    imageUrl: IMAGE_PRESETS[0].url,
                    available: true,
                    featured: false,
                    bestSeller: false,
                    applicableOptions: {
                      size: true,
                      temperature: true,
                      milk: true,
                      sugar: true,
                      extraShots: true,
                      toppings: true,
                    },
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B2418] px-4 py-2 text-xs font-semibold text-[#F8F4EC] hover:bg-[#6B4226]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Product
              </button>
            )}
          </div>
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && summary && (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {[
                { label: 'Total Revenue', val: formatINR(summary.totalRevenue) },
                { label: 'Total Orders', val: String(summary.totalOrders) },
                { label: "Today's Orders", val: String(summary.todayOrders) },
                { label: 'Pending / Active', val: String(summary.pendingOrders) },
                { label: 'Completed', val: String(summary.completedOrders) },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-[#E2D9CB] bg-white p-5"
                >
                  <div className="text-xs font-medium text-[#6E6259]">{kpi.label}</div>
                  <div className="mt-2 tabular-nums text-2xl font-bold text-[#3B2418]">
                    {kpi.val}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-[#E2D9CB] bg-white p-6 lg:col-span-7">
                <h2 className="font-display text-lg font-semibold text-[#3B2418]">
                  7-Day Revenue
                </h2>
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.revenueByDay}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2D9CB" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6E6259' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#6E6259' }} />
                      <Tooltip
                        formatter={(v) => formatINR(Number(v))}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #E2D9CB',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="revenue" fill="#3B2418" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2D9CB] bg-white p-6 lg:col-span-5">
                <h2 className="font-display text-lg font-semibold text-[#3B2418]">
                  Best-Selling Products
                </h2>
                {summary.bestSellers.length === 0 ? (
                  <p className="mt-4 text-sm text-[#6E6259]">
                    Best-selling analytics will populate once customer orders are placed.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[#E2D9CB] text-sm">
                    {summary.bestSellers.map((p) => (
                      <li key={p.productId} className="flex items-center justify-between py-2.5">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[#29221D]">{p.name}</div>
                          <div className="text-xs text-[#6E6259]">{p.unitsSold} units sold</div>
                        </div>
                        <span className="tabular-nums font-semibold text-[#3B2418]">
                          {formatINR(p.revenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2D9CB] bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#3B2418]">Recent Orders</h2>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-semibold text-[#6B4226] hover:underline"
                >
                  View All
                </button>
              </div>
              {summary.recentOrders.length === 0 ? (
                <p className="mt-4 text-sm text-[#6E6259]">No orders placed yet.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2D9CB] text-xs text-[#6E6259]">
                        <th className="py-2 pr-4">Order ID</th>
                        <th className="py-2 pr-4">Customer</th>
                        <th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2D9CB]">
                      {summary.recentOrders.map((o) => (
                        <tr
                          key={o.id}
                          onClick={() => {
                            setSelectedOrder(o);
                            setTab('orders');
                          }}
                          className="cursor-pointer hover:bg-[#F8F4EC]"
                        >
                          <td className="py-2.5 pr-4 font-mono text-xs font-semibold">{o.id}</td>
                          <td className="py-2.5 pr-4">{o.customer.name}</td>
                          <td className="py-2.5 pr-4 capitalize text-[#6E6259]">{o.orderType}</td>
                          <td className="py-2.5 pr-4 text-xs font-medium text-[#6B4226]">
                            {ORDER_STATUS_LABEL[o.status]}
                          </td>
                          <td className="py-2.5 text-right tabular-nums font-semibold">
                            {formatINR(o.pricing.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6259]" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search by Order ID, customer name, or email..."
                  className="w-full rounded-lg border border-[#E2D9CB] bg-white py-2.5 pl-9 pr-3 text-sm"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="rounded-lg border border-[#E2D9CB] bg-white px-3 py-2.5 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="placed">Order Placed</option>
                <option value="confirmed">Order Confirmed</option>
                <option value="preparing">Preparing</option>
                <option value="ready">Ready / Out for Delivery</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="overflow-hidden rounded-xl border border-[#E2D9CB] bg-white lg:col-span-7">
                {filteredOrders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#6E6259]">
                    No orders match your filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E2D9CB] bg-[#F8F4EC]/60 text-xs text-[#6E6259]">
                        <tr>
                          <th className="px-4 py-3">Order</th>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2D9CB]">
                        {filteredOrders.map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => setSelectedOrder(o)}
                            className={`cursor-pointer hover:bg-[#F8F4EC] ${
                              selectedOrder?.id === o.id ? 'bg-[#F8F4EC]' : ''
                            }`}
                          >
                            <td className="px-4 py-3">
                              <div className="font-mono text-xs font-bold text-[#3B2418]">
                                {o.id}
                              </div>
                              <div className="text-[11px] text-[#6E6259]">
                                {new Date(o.createdAt).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium">{o.customer.name}</div>
                              <div className="text-xs capitalize text-[#6E6259]">{o.orderType}</div>
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold text-[#6B4226]">
                              {ORDER_STATUS_LABEL[o.status]}
                            </td>
                            <td className="px-4 py-3 text-xs uppercase text-[#6E6259]">
                              {o.email.ownerStatus}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums font-semibold">
                              {formatINR(o.pricing.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#E2D9CB] bg-white p-6 lg:col-span-5">
                {!selectedOrder ? (
                  <p className="text-sm text-[#6E6259]">
                    Select an order from the list to view full customizations, manage status, or
                    retry email notifications.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between border-b border-[#E2D9CB] pb-3">
                      <div>
                        <div className="font-mono text-lg font-bold text-[#3B2418]">
                          {selectedOrder.id}
                        </div>
                        <div className="text-xs text-[#6E6259]">
                          {selectedOrder.payment.method.toUpperCase()} · Payment:{' '}
                          <strong className="uppercase">{selectedOrder.payment.status}</strong>
                        </div>
                      </div>
                      <span className="tabular-nums text-lg font-bold text-[#3B2418]">
                        {formatINR(selectedOrder.pricing.total)}
                      </span>
                    </div>

                    <div className="text-xs leading-relaxed text-[#29221D]">
                      <div>
                        <strong>{selectedOrder.customer.name}</strong> ·{' '}
                        {selectedOrder.customer.phone}
                      </div>
                      <div>{selectedOrder.customer.email}</div>
                      {selectedOrder.deliveryAddress && (
                        <div className="mt-1 text-[#6E6259]">
                          Delivery: {selectedOrder.deliveryAddress.line1},{' '}
                          {selectedOrder.deliveryAddress.city} -{' '}
                          {selectedOrder.deliveryAddress.postalCode}
                        </div>
                      )}
                      {selectedOrder.specialInstructions && (
                        <div className="mt-1 text-[#6B4226]">
                          Note: {selectedOrder.specialInstructions}
                        </div>
                      )}
                    </div>

                    <ul className="divide-y divide-[#E2D9CB] border-y border-[#E2D9CB] py-2 text-xs">
                      {selectedOrder.items.map((item, i) => (
                        <li key={i} className="flex justify-between gap-2 py-2">
                          <div>
                            <div className="font-semibold">
                              {item.quantity} × {item.name}
                            </div>
                            {item.customizationSummary && (
                              <div className="text-[#6E6259]">{item.customizationSummary}</div>
                            )}
                          </div>
                          <span className="tabular-nums font-semibold">
                            {formatINR(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {/* Status Transitions */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-[0.06em] text-[#6E6259]">
                        Update Status
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(['confirmed', 'preparing', 'ready', 'completed'] as OrderStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => void handleUpdateOrderStatus(selectedOrder.id, st)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                                selectedOrder.status === st
                                  ? 'border-[#3B2418] bg-[#3B2418] text-white'
                                  : 'border-[#E2D9CB] hover:border-[#B87945]'
                              }`}
                            >
                              {st === 'ready' ? 'Ready / Out' : st.charAt(0).toUpperCase() + st.slice(1)}
                            </button>
                          )
                        )}
                      </div>

                      {selectedOrder.status !== 'cancelled' && selectedOrder.status !== 'completed' && (
                        <div className="flex gap-2 pt-2">
                          <input
                            type="text"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Reason for cancellation"
                            className="flex-1 rounded-lg border border-[#E2D9CB] px-3 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => void handleUpdateOrderStatus(selectedOrder.id, 'cancelled')}
                            className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Email notification status & retry */}
                    <div className="rounded-lg border border-[#E2D9CB] bg-[#F8F4EC] p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#3B2418]">
                            Email Status: Owner ({selectedOrder.email.ownerStatus}) · Customer (
                            {selectedOrder.email.customerStatus})
                          </div>
                          {selectedOrder.email.lastError && (
                            <div className="mt-1 text-[11px] text-amber-900">
                              {selectedOrder.email.lastError}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRetryEmail(selectedOrder.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#3B2418] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#6B4226]"
                        >
                          <Mail className="h-3 w-3" />
                          Retry Email
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS */}
        {tab === 'products' && (
          <div className="overflow-hidden rounded-xl border border-[#E2D9CB] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2D9CB] bg-[#F8F4EC]/60 text-xs text-[#6E6259]">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3">Availability</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2D9CB]">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F8F4EC]/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ProductImage
                            src={p.imageUrl}
                            alt={p.name}
                            className="h-10 w-10 rounded-lg object-cover"
                          />
                          <div>
                            <div className="font-semibold text-[#29221D]">{p.name}</div>
                            <div className="text-[11px] text-[#6E6259]">
                              {p.bestSeller ? 'Best Seller' : p.featured ? 'Featured' : 'Standard'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6E6259]">{p.category}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">
                        {formatINR(p.price)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        {p.available ? 'Available' : 'Sold Out'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(p)}
                          aria-label={`Edit ${p.name}`}
                          className="mr-2 rounded p-1.5 text-[#6B4226] hover:bg-[#EFE8DB]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProduct({ id: p.id, name: p.name })}
                          aria-label={`Delete ${p.name}`}
                          className="rounded p-1.5 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* COUPONS */}
        {tab === 'coupons' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#E2D9CB] bg-white p-5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-[#3B2418]">{c.code}</span>
                      <span className="text-xs text-[#6E6259]">
                        · {c.type === 'percentage' ? `${c.value}%` : `₹${c.value}`} off · Min ₹
                        {c.minOrderValue}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#6E6259]">
                      {c.description} · Expires {c.expiresAt} · Used {c.usageCount}×
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleCoupon(c)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        c.active
                          ? 'border-[#3B2418] bg-[#3B2418] text-white'
                          : 'border-[#E2D9CB] text-[#6E6259]'
                      }`}
                    >
                      {c.active ? 'Active' : 'Inactive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCoupon(c.id)}
                      className="rounded p-1.5 text-red-700 hover:bg-red-50"
                      aria-label="Delete coupon"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateCoupon}
              className="space-y-4 rounded-xl border border-[#E2D9CB] bg-white p-6 lg:col-span-5"
            >
              <h2 className="font-display text-lg font-semibold text-[#3B2418]">Create Coupon</h2>
              <input
                type="text"
                required
                placeholder="Code (e.g. WELCOME15)"
                value={newCoupon.code}
                onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm font-mono uppercase"
              />
              <input
                type="text"
                required
                placeholder="Short description"
                value={newCoupon.description}
                onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
                className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newCoupon.type}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, type: e.target.value as 'percentage' | 'fixed' })
                  }
                  className="rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (₹)</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  value={newCoupon.value}
                  onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })}
                  placeholder="Value"
                  className="rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={0}
                  value={newCoupon.minOrderValue}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, minOrderValue: Number(e.target.value) })
                  }
                  placeholder="Min order ₹"
                  className="rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm tabular-nums"
                />
                <input
                  type="date"
                  required
                  value={newCoupon.expiresAt}
                  onChange={(e) => setNewCoupon({ ...newCoupon, expiresAt: e.target.value })}
                  className="rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#3B2418] py-2.5 text-sm font-semibold text-white hover:bg-[#6B4226]"
              >
                Create Discount Code
              </button>
            </form>
          </div>
        )}

        {/* SETTINGS */}
        {tab === 'settings' && settings && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleSaveSettings}
              className="grid gap-4 rounded-xl border border-[#E2D9CB] bg-white p-6 sm:grid-cols-2 lg:col-span-8"
            >
              <div className="sm:col-span-2">
                <h2 className="font-display text-lg font-semibold text-[#3B2418]">
                  Cafe &amp; Order Settings
                </h2>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Cafe Name</label>
                <input
                  type="text"
                  value={settings.cafeName}
                  onChange={(e) => setSettings({ ...settings, cafeName: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Owner Email (New Order Alerts)
                </label>
                <input
                  type="email"
                  value={settings.ownerEmail}
                  onChange={(e) => setSettings({ ...settings, ownerEmail: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Contact Phone</label>
                <input
                  type="text"
                  value={settings.contactPhone}
                  onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Opening Hours</label>
                <input
                  type="text"
                  value={settings.openingHours}
                  onChange={(e) => setSettings({ ...settings, openingHours: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Cafe Address</label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Announcement Banner</label>
                <input
                  type="text"
                  value={settings.promoBanner}
                  onChange={(e) => setSettings({ ...settings, promoBanner: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Delivery Charge (₹)</label>
                <input
                  type="number"
                  value={settings.deliveryFee}
                  onChange={(e) =>
                    setSettings({ ...settings, deliveryFee: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Free Delivery Above (₹)
                </label>
                <input
                  type="number"
                  value={settings.freeDeliveryThreshold}
                  onChange={(e) =>
                    setSettings({ ...settings, freeDeliveryThreshold: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">GST / Tax (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.taxPercent}
                  onChange={(e) =>
                    setSettings({ ...settings, taxPercent: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Minimum Order Value (₹)</label>
                <input
                  type="number"
                  value={settings.minOrderValue}
                  onChange={(e) =>
                    setSettings({ ...settings, minOrderValue: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Est. Prep Time (minutes)
                </label>
                <input
                  type="number"
                  value={settings.estimatedPrepMins}
                  onChange={(e) =>
                    setSettings({ ...settings, estimatedPrepMins: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Instagram Handle</label>
                <input
                  type="text"
                  value={settings.instagramHandle}
                  onChange={(e) => setSettings({ ...settings, instagramHandle: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div className="pt-2 sm:col-span-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[#3B2418] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#6B4226]"
                >
                  Save Business Settings
                </button>
              </div>
            </form>

            {/* Integrations Checklist */}
            <aside className="space-y-4 lg:col-span-4">
              <div className="rounded-xl border border-[#E2D9CB] bg-white p-6 text-xs leading-relaxed">
                <h3 className="font-display text-lg font-semibold text-[#3B2418]">
                  Connected Services
                </h3>
                <div className="mt-4 space-y-4">
                  <div className="border-b border-[#E2D9CB] pb-3">
                    <div className="font-semibold text-[#29221D]">
                      Resend Email Notifications:{' '}
                      <span className={integrations?.resendEnabled ? 'text-green-700' : 'text-amber-700'}>
                        {integrations?.resendEnabled ? 'Configured' : 'Needs Keys'}
                      </span>
                    </div>
                    <p className="mt-1 text-[#6E6259]">
                      Set <code className="font-mono">RESEND_API_KEY</code> and{' '}
                      <code className="font-mono">RESEND_FROM_EMAIL</code> in server secrets to
                      email every new order to {settings.ownerEmail} and the customer.
                    </p>
                  </div>
                  <div className="border-b border-[#E2D9CB] pb-3">
                    <div className="font-semibold text-[#29221D]">
                      Payment Mode:{' '}
                      <span className="text-[#3B2418]">Cash on Delivery</span>
                    </div>
                    <p className="mt-1 text-[#6E6259]">
                      Cash on Delivery is the only active payment option. Customers pay in cash on
                      delivery or at pickup.
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-[#29221D]">Storage Engine</div>
                    <p className="mt-1 text-[#6E6259]">
                      Persisted securely on the backend in <code className="font-mono">data/store.json</code>{' '}
                      (Firebase setup was skipped).
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* INQUIRIES */}
        {tab === 'inquiries' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-[#E2D9CB] bg-white p-6 lg:col-span-8">
              <h2 className="font-display text-lg font-semibold text-[#3B2418]">
                Contact Messages ({messages.length})
              </h2>
              {messages.length === 0 ? (
                <p className="mt-3 text-sm text-[#6E6259]">No contact inquiries received yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-[#E2D9CB] text-sm">
                  {messages.map((m) => (
                    <li key={m.id} className="py-4">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-[#3B2418]">{m.subject}</span>
                        <span className="text-xs text-[#6E6259]">
                          {new Date(m.createdAt).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                      <div className="text-xs text-[#6E6259]">
                        {m.name} · {m.email} {m.phone ? `· ${m.phone}` : ''}
                      </div>
                      <p className="mt-2 text-sm text-[#29221D]">{m.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-[#E2D9CB] bg-white p-6 lg:col-span-4">
              <h2 className="font-display text-lg font-semibold text-[#3B2418]">
                Newsletter ({newsletter.length})
              </h2>
              <ul className="mt-4 space-y-2 text-xs text-[#29221D]">
                {newsletter.length === 0 ? (
                  <li className="text-[#6E6259]">No subscribers yet.</li>
                ) : (
                  newsletter.map((n) => (
                    <li key={n.id} className="flex justify-between border-b border-[#E2D9CB] pb-1.5">
                      <span>{n.email}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        )}
      </main>

      {/* Product Add/Edit Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#29221D]/60 p-4"
          onClick={() => setEditingProduct(null)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 className="font-display text-2xl font-semibold text-[#3B2418]">
              {editingProduct.id ? 'Edit Product' : 'Add New Product'}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Name *</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name ?? ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Category</label>
                <select
                  value={editingProduct.category ?? 'Hot Coffee'}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      category: e.target.value as ProductCategory,
                    })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Price (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={editingProduct.price ?? ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Short Description</label>
                <input
                  type="text"
                  value={editingProduct.shortDescription ?? ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, shortDescription: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Full Description</label>
                <textarea
                  rows={2}
                  value={editingProduct.description ?? ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#E2D9CB] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Product Image</label>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#3B2418] px-3 py-1.5 text-xs font-semibold text-[#3B2418] hover:bg-[#F8F4EC]">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingImg ? 'Uploading...' : 'Upload Image'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImageUpload(file);
                      }}
                    />
                  </label>
                  {IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setEditingProduct({ ...editingProduct, imageUrl: preset.url })}
                      className="rounded-lg border border-[#E2D9CB] px-2.5 py-1.5 text-[11px] hover:border-[#B87945]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={editingProduct.imageUrl ?? ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                  }
                  placeholder="/src/assets/images/..."
                  className="mt-2 w-full rounded-lg border border-[#E2D9CB] px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-4 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={editingProduct.available !== false}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, available: e.target.checked })
                    }
                  />
                  Available
                </label>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.featured)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, featured: e.target.checked })
                    }
                  />
                  Featured
                </label>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.bestSeller)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, bestSeller: e.target.checked })
                    }
                  />
                  Best Seller
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-lg border border-[#E2D9CB] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#3B2418] px-5 py-2 text-xs font-semibold text-white hover:bg-[#6B4226]"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Product Modal */}
      {confirmDeleteProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#29221D]/60 p-4"
          onClick={() => setConfirmDeleteProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-xl font-semibold text-[#3B2418]">Delete Product?</h3>
            <p className="mt-2 text-sm text-[#6E6259]">
              Remove <strong>{confirmDeleteProduct.name}</strong> from your menu? This cannot be
              undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteProduct(null)}
                className="rounded-lg border border-[#E2D9CB] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleDeleteProduct(confirmDeleteProduct.id, confirmDeleteProduct.name)
                }
                className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
