import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  computeItemUnitPrice,
  type CartItem,
  type CustomerProfile,
  type Order,
  type OrderType,
  type Product,
  type ProductCategory,
  type PublicConfig,
  type SelectedCustomization,
  type ShopSettings,
} from '../shared/types';

export type PageRoute =
  | 'home'
  | 'menu'
  | 'about'
  | 'contact'
  | 'track'
  | 'account'
  | 'checkout'
  | 'confirmation'
  | 'admin'
  | 'owner';

function resolveInitialRoute(): PageRoute {
  if (typeof window === 'undefined') return 'home';
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view')?.toLowerCase();
  if (pathname === '/owner' || view === 'owner') return 'owner';
  if (pathname === '/admin' || view === 'admin') return 'admin';
  return 'home';
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export interface AppliedCoupon {
  code: string;
  description: string;
  discountAmount: number;
  minOrderValue: number;
}

interface CatalogResponse {
  categories: ProductCategory[];
  products: Product[];
  settings: Omit<ShopSettings, 'ownerEmail'>;
  activeCoupons: Array<{ code: string; description: string; minOrderValue: number }>;
}

const CART_STORAGE_KEY = 'brew_and_bean_cart_v1';

interface StoreContextValue {
  route: PageRoute;
  navigate: (page: PageRoute, opts?: { category?: ProductCategory | 'All'; trackId?: string }) => void;
  selectedMenuCategory: ProductCategory | 'All';
  setSelectedMenuCategory: (cat: ProductCategory | 'All') => void;
  trackOrderId: string;
  setTrackOrderId: (id: string) => void;
  lastPlacedOrder: Order | null;
  setLastPlacedOrder: (order: Order | null) => void;

  // Catalog
  categories: ProductCategory[];
  products: Product[];
  settings: Omit<ShopSettings, 'ownerEmail'> | null;
  activeCoupons: Array<{ code: string; description: string; minOrderValue: number }>;
  publicConfig: PublicConfig | null;
  catalogLoading: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;

  // Product Customization Modal
  activeProduct: Product | null;
  openProductModal: (product: Product) => void;
  closeProductModal: () => void;

  // Cart (persisted in localStorage)
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  orderType: OrderType;
  setOrderType: (t: OrderType) => void;
  appliedCoupon: AppliedCoupon | null;
  applyCoupon: (code: string) => Promise<{ ok: boolean; error?: string }>;
  clearCoupon: () => void;
  addToCart: (product: Product, customization: SelectedCustomization, quantity: number) => void;
  updateCartQuantity: (cartKey: string, delta: number) => void;
  removeFromCart: (cartKey: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartPricing: {
    subtotal: number;
    discountAmount: number;
    taxRate: number;
    taxAmount: number;
    deliveryFee: number;
    total: number;
    freeDeliveryRemaining: number;
  };

  // Auth tokens kept strictly in React memory (never localStorage)
  customerToken: string | null;
  customerUser: CustomerProfile | null;
  setCustomerSession: (token: string | null, user: CustomerProfile | null) => void;
  logoutCustomer: () => Promise<void>;

  adminToken: string | null;
  adminEmail: string | null;
  setAdminSession: (token: string | null, email: string | null) => void;
  logoutAdmin: () => Promise<void>;

  ownerToken: string | null;
  ownerEmail: string | null;
  setOwnerSession: (token: string | null, email: string | null) => void;
  logoutOwner: () => Promise<void>;

  // Toasts
  toasts: ToastMessage[];
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function makeCartKey(productId: string, customization: SelectedCustomization): string {
  const sortedToppings = [...(customization.toppings ?? [])].sort().join(',');
  return [
    productId,
    customization.size ?? '',
    customization.temperature ?? '',
    customization.milk ?? '',
    customization.sugar ?? '',
    customization.extraShots ?? 0,
    sortedToppings,
  ].join('|');
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<PageRoute>(() => resolveInitialRoute());
  const [selectedMenuCategory, setSelectedMenuCategory] = useState<ProductCategory | 'All'>('All');
  const [trackOrderId, setTrackOrderId] = useState('');
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);

  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Omit<ShopSettings, 'ownerEmail'> | null>(null);
  const [activeCoupons, setActiveCoupons] = useState<
    Array<{ code: string; description: string; minOrderValue: number }>
  >([]);
  const [publicConfig, setPublicConfig] = useState<PublicConfig | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [orderType, setOrderType] = useState<OrderType>('pickup');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);

  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<CustomerProfile | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist cart only (never auth tokens)
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [catRes, cfgRes] = await Promise.all([
        fetch('/api/catalog'),
        fetch('/api/config/public'),
      ]);
      if (!catRes.ok) throw new Error('Unable to load menu catalog.');
      const catData = (await catRes.json()) as CatalogResponse;
      setCategories(catData.categories);
      setProducts(catData.products);
      setSettings(catData.settings);
      setActiveCoupons(catData.activeCoupons ?? []);

      if (cfgRes.ok) {
        setPublicConfig((await cfgRes.json()) as PublicConfig);
      }
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Network error loading menu.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(resolveInitialRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback(
    (page: PageRoute, opts?: { category?: ProductCategory | 'All'; trackId?: string }) => {
      if (opts?.category) setSelectedMenuCategory(opts.category);
      if (opts?.trackId !== undefined) setTrackOrderId(opts.trackId);
      setRoute(page);
      setCartOpen(false);
      try {
        const nextPath = page === 'owner' ? '/owner' : page === 'admin' ? '/admin' : '/';
        if (window.location.pathname !== nextPath || window.location.search) {
          window.history.pushState({ page }, '', nextPath);
        }
      } catch {
        // ignore history errors inside restricted frames
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const openProductModal = useCallback((product: Product) => setActiveProduct(product), []);
  const closeProductModal = useCallback(() => setActiveProduct(null), []);

  const addToCart = useCallback(
    (product: Product, customization: SelectedCustomization, quantity: number) => {
      if (!product.available) {
        showToast(`${product.name} is currently sold out.`, 'error');
        return;
      }
      const qty = Math.max(1, Math.min(25, Math.floor(quantity)));
      const unitPrice = computeItemUnitPrice(product, customization);
      const cartKey = makeCartKey(product.id, customization);

      setCart((prev) => {
        const existing = prev.find((i) => i.cartKey === cartKey);
        if (existing) {
          return prev.map((i) =>
            i.cartKey === cartKey ? { ...i, quantity: Math.min(25, i.quantity + qty) } : i
          );
        }
        return [
          ...prev,
          {
            cartKey,
            productId: product.id,
            name: product.name,
            category: product.category,
            imageUrl: product.imageUrl,
            basePrice: product.price,
            unitPrice,
            quantity: qty,
            customization,
          },
        ];
      });
      showToast(`Added ${qty} × ${product.name} to cart.`);
    },
    [showToast]
  );

  const updateCartQuantity = useCallback((cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
  }, []);

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0),
    [cart]
  );

  // Re-validate coupon if subtotal drops below minimum
  useEffect(() => {
    if (appliedCoupon && subtotal < appliedCoupon.minOrderValue) {
      setAppliedCoupon(null);
    }
  }, [appliedCoupon, subtotal]);

  const applyCoupon = useCallback(
    async (code: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/coupons/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, subtotal }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Invalid coupon code.' };
        }
        setAppliedCoupon({
          code: data.code,
          description: data.description,
          discountAmount: data.discountAmount,
          minOrderValue: data.minOrderValue,
        });
        showToast(`Coupon ${data.code} applied!`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to validate coupon right now.' };
      }
    },
    [subtotal, showToast]
  );

  const clearCoupon = useCallback(() => setAppliedCoupon(null), []);

  const cartPricing = useMemo(() => {
    const taxRate = settings?.taxPercent ?? 5;
    const baseDeliveryFee = settings?.deliveryFee ?? 49;
    const freeThreshold = settings?.freeDeliveryThreshold ?? 599;
    const discountAmount = appliedCoupon ? Math.min(appliedCoupon.discountAmount, subtotal) : 0;
    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round((discountedSubtotal * taxRate) / 100);
    const deliveryFee =
      orderType === 'delivery' && subtotal > 0 && subtotal < freeThreshold ? baseDeliveryFee : 0;
    const total = Math.max(0, Math.round(discountedSubtotal + taxAmount + deliveryFee));
    const freeDeliveryRemaining = Math.max(0, freeThreshold - subtotal);

    return {
      subtotal,
      discountAmount,
      taxRate,
      taxAmount,
      deliveryFee,
      total,
      freeDeliveryRemaining,
    };
  }, [subtotal, settings, appliedCoupon, orderType]);

  const cartCount = useMemo(() => cart.reduce((acc, i) => acc + i.quantity, 0), [cart]);

  const setCustomerSession = useCallback((token: string | null, user: CustomerProfile | null) => {
    setCustomerToken(token);
    setCustomerUser(user);
  }, []);

  const logoutCustomer = useCallback(async () => {
    if (customerToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customerToken}` },
      }).catch(() => {});
    }
    setCustomerToken(null);
    setCustomerUser(null);
    showToast('Signed out of your account.', 'info');
  }, [customerToken, showToast]);

  const setAdminSession = useCallback((token: string | null, email: string | null) => {
    setAdminToken(token);
    setAdminEmail(email);
  }, []);

  const logoutAdmin = useCallback(async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
    setAdminEmail(null);
    showToast('Admin session ended.', 'info');
  }, [adminToken, showToast]);

  const setOwnerSession = useCallback((token: string | null, email: string | null) => {
    setOwnerToken(token);
    setOwnerEmail(email);
  }, []);

  const logoutOwner = useCallback(async () => {
    if (ownerToken) {
      await fetch('/api/owner/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken}` },
      }).catch(() => {});
    }
    setOwnerToken(null);
    setOwnerEmail(null);
    showToast('Signed out of Owner Portal.', 'info');
  }, [ownerToken, showToast]);

  const value: StoreContextValue = {
    route,
    navigate,
    selectedMenuCategory,
    setSelectedMenuCategory,
    trackOrderId,
    setTrackOrderId,
    lastPlacedOrder,
    setLastPlacedOrder,
    categories,
    products,
    settings,
    activeCoupons,
    publicConfig,
    catalogLoading,
    catalogError,
    refreshCatalog,
    activeProduct,
    openProductModal,
    closeProductModal,
    cart,
    cartOpen,
    setCartOpen,
    orderType,
    setOrderType,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    cartCount,
    cartPricing,
    customerToken,
    customerUser,
    setCustomerSession,
    logoutCustomer,
    adminToken,
    adminEmail,
    setAdminSession,
    logoutAdmin,
    ownerToken,
    ownerEmail,
    setOwnerSession,
    logoutOwner,
    toasts,
    showToast,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
