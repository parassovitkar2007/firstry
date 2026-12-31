import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { dispatchOrderEmails, isResendConfigured, sendOrderHistoryEmail } from './server/email.ts';
import {
  createSession,
  generateOrderId,
  getSession,
  getStore,
  hashPassword,
  revokeSession,
  safeCompareStrings,
  saveStore,
  toPublicUser,
  UPLOADS_DIR,
  verifyPassword,
  type SessionRecord,
} from './server/store.ts';
import {
  AVAILABLE_TOPPINGS,
  computeItemUnitPrice,
  ORDER_STATUS_LABEL,
  PRODUCT_CATEGORIES,
  summarizeCustomization,
  type Coupon,
  type DashboardSummary,
  type Order,
  type OrderItem,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type PublicConfig,
  type SelectedCustomization,
} from './src/shared/types.ts';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

// Basic security headers (avoid X-Frame-Options because app renders inside AI Studio iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s-]{7,18}$/;

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/images/') || url.startsWith('/api/uploads/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractBearer(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  return authHeader.slice(7).trim();
}

interface AuthedRequest extends Request {
  session?: SessionRecord;
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const session = getSession(token);
  if (!session || session.role !== 'admin') {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  req.session = session;
  next();
}

function requireOwner(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const session = getSession(token);
  if (!session || (session.role !== 'owner' && session.role !== 'admin')) {
    res.status(401).json({ error: 'Owner authentication required.' });
    return;
  }
  req.session = session;
  next();
}

function getConfiguredOwnerEmail(): string {
  const store = getStore();
  return (store.settings.ownerEmail || process.env.ADMIN_EMAIL || 'psjain17032007@gmail.com')
    .trim()
    .toLowerCase();
}

const ALLOWED_ORDER_STATUSES: OrderStatus[] = [
  'placed',
  'confirmed',
  'preparing',
  'ready',
  'completed',
  'cancelled',
];

function applyOrderStatusUpdate(
  order: Order,
  body: Record<string, unknown> | undefined
): { ok: true } | { ok: false; error: string } {
  const nextStatus = cleanString(body?.status, 24) as OrderStatus;
  if (!ALLOWED_ORDER_STATUSES.includes(nextStatus)) {
    return { ok: false, error: 'Invalid order status.' };
  }

  const note = cleanString(body?.note, 240);
  const cancelReason = cleanString(body?.cancelReason, 240);
  const paymentStatus = cleanString(body?.paymentStatus, 24);

  if (nextStatus === 'cancelled') {
    order.cancelReason = cancelReason || note || 'Cancelled by cafe owner';
  }
  if (paymentStatus && ['pending', 'paid', 'failed', 'refunded'].includes(paymentStatus)) {
    order.payment.status = paymentStatus as Order['payment']['status'];
  }
  if (
    nextStatus === 'completed' &&
    order.payment.method === 'cod' &&
    order.payment.status === 'pending'
  ) {
    order.payment.status = 'paid';
  }

  const now = new Date().toISOString();
  order.status = nextStatus;
  order.updatedAt = now;
  order.timeline.push({
    status: nextStatus,
    label: ORDER_STATUS_LABEL[nextStatus],
    timestamp: now,
    note: nextStatus === 'cancelled' ? order.cancelReason : note || undefined,
  });

  return { ok: true };
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const session = getSession(token);
  if (!session || session.role !== 'customer' || !session.userId) {
    res.status(401).json({ error: 'Please sign in to access your account.' });
    return;
  }
  req.session = session;
  next();
}

function isAdminEnvConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}

function getPublicConfig(): PublicConfig {
  const store = getStore();
  const envConfigured = isAdminEnvConfigured();
  return {
    resendEnabled: isResendConfigured(),
    adminEnvConfigured: envConfigured,
    adminSetupRequired: !envConfigured && !store.admin?.passwordHash,
  };
}

function evaluateCoupon(
  codeRaw: string,
  subtotal: number,
  coupons: Coupon[]
): { coupon?: Coupon; discountAmount: number; error?: string } {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return { discountAmount: 0 };
  const coupon = coupons.find((c) => c.code.toUpperCase() === code);
  if (!coupon) return { discountAmount: 0, error: 'Coupon code not found.' };
  if (!coupon.active) return { discountAmount: 0, error: 'This coupon is currently inactive.' };
  const expiry = new Date(coupon.expiresAt + 'T23:59:59Z').getTime();
  if (Number.isFinite(expiry) && Date.now() > expiry) {
    return { discountAmount: 0, error: 'This coupon has expired.' };
  }
  if (subtotal < coupon.minOrderValue) {
    return {
      discountAmount: 0,
      error: `Minimum order value of ₹${coupon.minOrderValue} required for ${coupon.code}.`,
    };
  }
  let rawDiscount =
    coupon.type === 'percentage' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.type === 'percentage' && coupon.maxDiscount) {
    rawDiscount = Math.min(rawDiscount, coupon.maxDiscount);
  }
  rawDiscount = Math.min(rawDiscount, subtotal);
  return { coupon, discountAmount: Math.max(0, Math.round(rawDiscount)) };
}

function sanitizeCustomization(
  raw: unknown,
  product: Product
): SelectedCustomization {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: SelectedCustomization = {};

  if (product.applicableOptions.size) {
    const allowed = ['Small', 'Medium', 'Large'];
    out.size = allowed.includes(String(c.size)) ? (c.size as SelectedCustomization['size']) : 'Medium';
  }
  if (product.applicableOptions.temperature) {
    const allowed = ['Hot', 'Iced'];
    out.temperature = allowed.includes(String(c.temperature))
      ? (c.temperature as SelectedCustomization['temperature'])
      : 'Hot';
  }
  if (product.applicableOptions.milk) {
    const allowed = ['Whole Milk', 'Oat Milk', 'Almond Milk', 'Soy Milk', 'No Milk'];
    out.milk = allowed.includes(String(c.milk)) ? (c.milk as SelectedCustomization['milk']) : 'Whole Milk';
  }
  if (product.applicableOptions.sugar) {
    const allowed = ['No Sugar', 'Less Sugar', 'Regular', 'Extra Sweet'];
    out.sugar = allowed.includes(String(c.sugar)) ? (c.sugar as SelectedCustomization['sugar']) : 'Regular';
  }
  if (product.applicableOptions.extraShots) {
    const n = Number(c.extraShots);
    out.extraShots = Number.isFinite(n) ? Math.max(0, Math.min(4, Math.floor(n))) : 0;
  }
  if (product.applicableOptions.toppings && Array.isArray(c.toppings)) {
    const validIds = new Set(AVAILABLE_TOPPINGS.map((t) => t.id));
    out.toppings = Array.from(
      new Set(c.toppings.filter((id): id is string => typeof id === 'string' && validIds.has(id)))
    ).slice(0, 6);
  }
  return out;
}

// Serve uploaded images safely (confined strictly to UPLOADS_DIR)
app.get('/api/uploads/:filename', (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!/^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  res.sendFile(resolved);
});

// --- Public Routes ---

app.get('/api/config/public', (_req, res) => {
  res.json(getPublicConfig());
});

app.get('/api/catalog', (_req, res) => {
  const store = getStore();
  res.json({
    categories: store.categories,
    products: store.products,
    settings: {
      cafeName: store.settings.cafeName,
      tagline: store.settings.tagline,
      contactPhone: store.settings.contactPhone,
      contactEmail: store.settings.contactEmail,
      address: store.settings.address,
      openingHours: store.settings.openingHours,
      deliveryFee: store.settings.deliveryFee,
      freeDeliveryThreshold: store.settings.freeDeliveryThreshold,
      taxPercent: store.settings.taxPercent,
      minOrderValue: store.settings.minOrderValue,
      estimatedPrepMins: store.settings.estimatedPrepMins,
      promoBanner: store.settings.promoBanner,
      instagramHandle: store.settings.instagramHandle,
    },
    activeCoupons: store.coupons
      .filter((c) => c.active && new Date(c.expiresAt + 'T23:59:59Z').getTime() > Date.now())
      .map((c) => ({
        code: c.code,
        description: c.description,
        minOrderValue: c.minOrderValue,
      })),
  });
});

app.post('/api/coupons/validate', (req, res) => {
  const store = getStore();
  const code = cleanString(req.body?.code, 32);
  const subtotal = Number(req.body?.subtotal) || 0;
  if (!code) {
    res.status(400).json({ error: 'Please enter a coupon code.' });
    return;
  }
  const result = evaluateCoupon(code, subtotal, store.coupons);
  if (result.error || !result.coupon) {
    res.status(400).json({ error: result.error || 'Invalid coupon code.' });
    return;
  }
  res.json({
    valid: true,
    code: result.coupon.code,
    description: result.coupon.description,
    discountAmount: result.discountAmount,
    minOrderValue: result.coupon.minOrderValue,
  });
});

app.post('/api/newsletter', (req, res) => {
  const email = cleanString(req.body?.email, 120).toLowerCase();
  if (!EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  const store = getStore();
  if (!store.newsletter.some((n) => n.email === email)) {
    store.newsletter.unshift({
      id: `nl-${crypto.randomBytes(6).toString('hex')}`,
      email,
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
  }
  res.status(201).json({ ok: true, message: 'Thank you for subscribing to BREW & BEAN.' });
});

app.post('/api/contact', (req, res) => {
  const name = cleanString(req.body?.name, 80);
  const email = cleanString(req.body?.email, 120).toLowerCase();
  const phone = cleanString(req.body?.phone, 24);
  const subject = cleanString(req.body?.subject, 120);
  const message = cleanString(req.body?.message, 1200);

  if (!name || !EMAIL_RE.test(email) || !subject || message.length < 5) {
    res.status(400).json({ error: 'Please complete all required fields accurately.' });
    return;
  }
  const store = getStore();
  store.messages.unshift({
    id: `msg-${crypto.randomBytes(6).toString('hex')}`,
    name,
    email,
    phone: phone || undefined,
    subject,
    message,
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.status(201).json({ ok: true, message: 'Your message has been received. We will respond shortly.' });
});

// --- Orders (Server-Validated Pricing & Idempotency) ---

app.post('/api/orders', async (req: AuthedRequest, res) => {
  const store = getStore();
  const body = req.body ?? {};
  const idempotencyKey = cleanString(body.idempotencyKey, 80);

  if (idempotencyKey) {
    const existing = store.orders.find((o) => o.idempotencyKey === idempotencyKey);
    if (existing) {
      res.json({ order: existing, duplicate: true });
      return;
    }
  }

  // Optional attached customer session
  const session = getSession(extractBearer(req));
  const userId = session?.role === 'customer' ? session.userId : undefined;

  const customerName = cleanString(body.customer?.name, 80);
  const customerPhone = cleanString(body.customer?.phone, 20);
  const customerEmail = cleanString(body.customer?.email, 120).toLowerCase();

  if (customerName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!PHONE_RE.test(customerPhone)) {
    res.status(400).json({ error: 'Please enter a valid mobile number.' });
    return;
  }
  if (!EMAIL_RE.test(customerEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const orderType = body.orderType === 'delivery' ? 'delivery' : 'pickup';
  let deliveryAddress: Order['deliveryAddress'];
  if (orderType === 'delivery') {
    const line1 = cleanString(body.deliveryAddress?.line1, 180);
    const landmark = cleanString(body.deliveryAddress?.landmark, 120);
    const city = cleanString(body.deliveryAddress?.city, 80);
    const postalCode = cleanString(body.deliveryAddress?.postalCode, 16);
    if (!line1 || !city || !postalCode) {
      res.status(400).json({ error: 'Please provide a complete delivery address.' });
      return;
    }
    deliveryAddress = { line1, landmark: landmark || undefined, city, postalCode };
  }

  const paymentMethod = 'cod' as const;

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }

  // Recompute EVERY item price from trusted server catalog
  const orderItems: OrderItem[] = [];
  let subtotal = 0;

  for (const raw of rawItems.slice(0, 40)) {
    const productId = cleanString(raw?.productId, 80);
    const qty = Math.max(1, Math.min(25, Math.floor(Number(raw?.quantity) || 1)));
    const product = store.products.find((p) => p.id === productId);
    if (!product) {
      res.status(400).json({ error: 'One or more items in your cart are no longer available.' });
      return;
    }
    if (!product.available) {
      res.status(400).json({ error: `${product.name} is currently unavailable.` });
      return;
    }
    const customization = sanitizeCustomization(raw?.customization, product);
    const unitPrice = computeItemUnitPrice(product, customization);
    const lineTotal = unitPrice * qty;
    subtotal += lineTotal;
    orderItems.push({
      productId: product.id,
      name: product.name,
      category: product.category,
      imageUrl: product.imageUrl,
      quantity: qty,
      unitPrice,
      lineTotal,
      customization,
      customizationSummary: summarizeCustomization(customization, product.applicableOptions),
    });
  }

  if (subtotal < store.settings.minOrderValue) {
    res.status(400).json({
      error: `Minimum order value is ₹${store.settings.minOrderValue}.`,
    });
    return;
  }

  // Recompute coupon discount server-side
  let discountCode: string | undefined;
  let discountAmount = 0;
  const requestedCoupon = cleanString(body.couponCode, 32);
  if (requestedCoupon) {
    const evalRes = evaluateCoupon(requestedCoupon, subtotal, store.coupons);
    if (evalRes.coupon && !evalRes.error) {
      discountCode = evalRes.coupon.code;
      discountAmount = evalRes.discountAmount;
      evalRes.coupon.usageCount += 1;
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const taxRate = store.settings.taxPercent;
  const taxAmount = Math.round((discountedSubtotal * taxRate) / 100);
  const deliveryFee =
    orderType === 'delivery' && subtotal < store.settings.freeDeliveryThreshold
      ? store.settings.deliveryFee
      : 0;
  const total = Math.max(0, Math.round(discountedSubtotal + taxAmount + deliveryFee));

  const now = new Date().toISOString();
  const order: Order = {
    id: generateOrderId(),
    idempotencyKey: idempotencyKey || undefined,
    userId,
    customer: {
      name: customerName,
      phone: customerPhone,
      email: customerEmail,
    },
    orderType,
    deliveryAddress,
    preferredTime: cleanString(body.preferredTime, 60) || 'As soon as possible',
    specialInstructions: cleanString(body.specialInstructions, 400) || undefined,
    items: orderItems,
    pricing: {
      subtotal,
      taxRate,
      taxAmount,
      deliveryFee,
      discountCode,
      discountAmount,
      total,
    },
    payment: {
      method: paymentMethod,
      status: 'pending',
    },
    status: 'placed',
    estimatedPrepMins: store.settings.estimatedPrepMins,
    timeline: [
      {
        status: 'placed',
        label: ORDER_STATUS_LABEL.placed,
        timestamp: now,
        note: 'Order received by cafe',
      },
    ],
    email: {
      ownerStatus: 'pending',
      customerStatus: 'pending',
      attempts: 0,
    },
    createdAt: now,
    updatedAt: now,
  };

  store.orders.unshift(order);
  saveStore(store);

  // Dispatch owner + customer email notifications immediately for placed orders.
  const emailMeta = await dispatchOrderEmails(order, store.settings);
  order.email = emailMeta;
  order.updatedAt = new Date().toISOString();
  saveStore(store);

  res.status(201).json({ order });
});

// Public Order Tracking (masks personal contact info unless admin/owner)
app.get('/api/orders/track/:orderId', (req, res) => {
  const orderId = cleanString(req.params.orderId, 40).toUpperCase();
  const store = getStore();
  const order = store.orders.find((o) => o.id.toUpperCase() === orderId);
  if (!order) {
    res.status(404).json({ error: 'No order found with that ID. Please double-check your order code.' });
    return;
  }

  const session = getSession(extractBearer(req));
  const isPrivileged =
    session?.role === 'admin' || (session?.role === 'customer' && session.userId === order.userId);

  const maskedName = order.customer.name
    .split(' ')
    .map((p, idx) => (idx === 0 ? p : `${p[0] || ''}.`))
    .join(' ');

  res.json({
    order: {
      id: order.id,
      customer: isPrivileged
        ? order.customer
        : { name: maskedName, phone: 'Protected', email: 'Protected' },
      orderType: order.orderType,
      deliveryAddress: isPrivileged ? order.deliveryAddress : undefined,
      preferredTime: order.preferredTime,
      items: order.items,
      pricing: order.pricing,
      payment: {
        method: order.payment.method,
        status: order.payment.status,
      },
      status: order.status,
      cancelReason: order.cancelReason,
      estimatedPrepMins: order.estimatedPrepMins,
      timeline: order.timeline,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
  });
});

// --- Customer Authentication & Account ---

app.post('/api/auth/register', (req, res) => {
  const name = cleanString(req.body?.name, 80);
  const email = cleanString(req.body?.email, 120).toLowerCase();
  const phone = cleanString(req.body?.phone, 20);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!PHONE_RE.test(phone)) {
    res.status(400).json({ error: 'Please enter a valid mobile number.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const store = getStore();
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const newUser = {
    id: `usr-${crypto.randomBytes(8).toString('hex')}`,
    name,
    email,
    phone,
    passwordHash: hashPassword(password),
    addresses: [],
    createdAt: new Date().toISOString(),
  };

  store.users.push(newUser);
  saveStore(store);

  const session = createSession('customer', newUser.email, newUser.id);
  res.status(201).json({ token: session.token, user: toPublicUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const email = cleanString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const store = getStore();
  const user = store.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const session = createSession('customer', user.email, user.id);
  res.json({ token: session.token, user: toPublicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  revokeSession(extractBearer(req));
  res.json({ ok: true });
});

app.get('/api/auth/me', requireCustomer, (req: AuthedRequest, res) => {
  const store = getStore();
  const user = store.users.find((u) => u.id === req.session!.userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: toPublicUser(user) });
});

app.patch('/api/auth/profile', requireCustomer, (req: AuthedRequest, res) => {
  const store = getStore();
  const user = store.users.find((u) => u.id === req.session!.userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const name = cleanString(req.body?.name, 80);
  const phone = cleanString(req.body?.phone, 20);
  if (name.length >= 2) user.name = name;
  if (phone && PHONE_RE.test(phone)) user.phone = phone;
  saveStore(store);
  res.json({ user: toPublicUser(user) });
});

app.post('/api/auth/addresses', requireCustomer, (req: AuthedRequest, res) => {
  const store = getStore();
  const user = store.users.find((u) => u.id === req.session!.userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const label = cleanString(req.body?.label, 40) || 'Home';
  const line1 = cleanString(req.body?.line1, 180);
  const landmark = cleanString(req.body?.landmark, 120);
  const city = cleanString(req.body?.city, 80);
  const postalCode = cleanString(req.body?.postalCode, 16);

  if (!line1 || !city || !postalCode) {
    res.status(400).json({ error: 'Please complete street address, city, and postal code.' });
    return;
  }
  if (user.addresses.length >= 10) {
    res.status(400).json({ error: 'You can save up to 10 addresses.' });
    return;
  }
  user.addresses.push({
    id: `addr-${crypto.randomBytes(6).toString('hex')}`,
    label,
    line1,
    landmark: landmark || undefined,
    city,
    postalCode,
  });
  saveStore(store);
  res.status(201).json({ user: toPublicUser(user) });
});

app.delete('/api/auth/addresses/:id', requireCustomer, (req: AuthedRequest, res) => {
  const store = getStore();
  const user = store.users.find((u) => u.id === req.session!.userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
  saveStore(store);
  res.json({ user: toPublicUser(user) });
});

app.get('/api/auth/orders', requireCustomer, (req: AuthedRequest, res) => {
  const store = getStore();
  const user = store.users.find((u) => u.id === req.session!.userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const orders = store.orders.filter(
    (o) => o.userId === user.id || o.customer.email.toLowerCase() === user.email.toLowerCase()
  );
  res.json({ orders });
});

// --- Admin First-Run Claim & Login ---

app.get('/api/admin/status', (req, res) => {
  const session = getSession(extractBearer(req));
  const store = getStore();
  res.json({
    ...getPublicConfig(),
    authenticated: session?.role === 'admin',
    adminEmail: store.admin?.email || process.env.ADMIN_EMAIL || store.settings.ownerEmail,
  });
});

app.post('/api/admin/setup', (req, res) => {
  if (isAdminEnvConfigured()) {
    res.status(409).json({
      error: 'Admin access is configured via server environment variables (ADMIN_PASSWORD).',
    });
    return;
  }
  const store = getStore();
  if (store.admin?.passwordHash) {
    res.status(409).json({ error: 'Admin account has already been claimed. Please sign in.' });
    return;
  }
  const email = cleanString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'Please enter a valid owner email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
    return;
  }

  store.admin = {
    email,
    passwordHash: hashPassword(password),
    claimedAt: new Date().toISOString(),
  };
  store.settings.ownerEmail = email;
  saveStore(store);

  const session = createSession('admin', email);
  res.status(201).json({ token: session.token, email });
});

app.post('/api/admin/login', (req, res) => {
  const email = cleanString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const store = getStore();

  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  const envEmail = (process.env.ADMIN_EMAIL || store.admin?.email || store.settings.ownerEmail).toLowerCase();

  if (envPassword) {
    if (!safeCompareStrings(password, envPassword)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }
    const session = createSession('admin', email || envEmail);
    res.json({ token: session.token, email: email || envEmail });
    return;
  }

  if (!store.admin?.passwordHash) {
    res.status(409).json({ error: 'Admin account has not been claimed yet. Complete first-run setup.' });
    return;
  }

  if (
    (email && email !== store.admin.email.toLowerCase()) ||
    !verifyPassword(password, store.admin.passwordHash)
  ) {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  const session = createSession('admin', store.admin.email);
  res.json({ token: session.token, email: store.admin.email });
});

app.post('/api/admin/logout', (req, res) => {
  revokeSession(extractBearer(req));
  res.json({ ok: true });
});

// --- Protected Admin Routes ---

app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
  const store = getStore();
  const todayStr = new Date().toISOString().slice(0, 10);

  let totalRevenue = 0;
  let todayOrders = 0;
  let pendingOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;

  const productAgg = new Map<string, { productId: string; name: string; category: string; unitsSold: number; revenue: number }>();
  const categoryAgg = new Map<string, { category: string; revenue: number; units: number }>();

  for (const order of store.orders) {
    const isCancelled = order.status === 'cancelled';
    if (order.createdAt.slice(0, 10) === todayStr) todayOrders += 1;
    if (isCancelled) cancelledOrders += 1;
    else if (order.status === 'completed') completedOrders += 1;
    else pendingOrders += 1;

    if (!isCancelled) {
      totalRevenue += order.pricing.total;
      for (const item of order.items) {
        const p = productAgg.get(item.productId) ?? {
          productId: item.productId,
          name: item.name,
          category: item.category,
          unitsSold: 0,
          revenue: 0,
        };
        p.unitsSold += item.quantity;
        p.revenue += item.lineTotal;
        productAgg.set(item.productId, p);

        const c = categoryAgg.get(item.category) ?? { category: item.category, revenue: 0, units: 0 };
        c.revenue += item.lineTotal;
        c.units += item.quantity;
        categoryAgg.set(item.category, c);
      }
    }
  }

  const revenueByDay: DashboardSummary['revenueByDay'] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    const matching = store.orders.filter((o) => o.createdAt.slice(0, 10) === iso && o.status !== 'cancelled');
    revenueByDay.push({
      date: iso,
      label,
      revenue: matching.reduce((acc, o) => acc + o.pricing.total, 0),
      orders: matching.length,
    });
  }

  const summary: DashboardSummary = {
    totalOrders: store.orders.length,
    todayOrders,
    totalRevenue,
    pendingOrders,
    completedOrders,
    cancelledOrders,
    bestSellers: Array.from(productAgg.values())
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 6),
    revenueByDay,
    categoryMix: Array.from(categoryAgg.values()).sort((a, b) => b.revenue - a.revenue),
    recentOrders: store.orders.slice(0, 8),
  };

  res.json(summary);
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const store = getStore();
  res.json({ orders: store.orders });
});

app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const result = applyOrderStatusUpdate(order, req.body);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  saveStore(store);
  res.json({ order });
});

app.post('/api/admin/orders/:id/retry-email', requireAdmin, async (req, res) => {
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  order.email = await dispatchOrderEmails(order, store.settings, true);
  order.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ order, resendConfigured: isResendConfigured() });
});

app.post('/api/admin/orders/send-history-email', requireAdmin, async (_req, res) => {
  const store = getStore();
  const result = await sendOrderHistoryEmail(store.orders, store.settings);
  if (!result.configured) {
    res.status(503).json({
      error: result.error,
      recipient: result.recipient,
      resendConfigured: false,
    });
    return;
  }
  if (!result.ok) {
    res.status(502).json({
      error: result.error || 'Failed to send order history email.',
      recipient: result.recipient,
      resendConfigured: true,
    });
    return;
  }
  res.json({
    ok: true,
    recipient: result.recipient,
    orderCount: store.orders.length,
    resendConfigured: true,
  });
});

// --- Dedicated Owner Orders Portal Routes ---

app.get('/api/owner/status', (req, res) => {
  const store = getStore();
  const session = getSession(extractBearer(req));
  const authenticated = Boolean(session && (session.role === 'owner' || session.role === 'admin'));
  const envConfigured = isAdminEnvConfigured();
  res.json({
    ownerEmail: getConfiguredOwnerEmail(),
    cafeName: store.settings.cafeName,
    resendEnabled: isResendConfigured(),
    adminEnvConfigured: envConfigured,
    adminSetupRequired: !envConfigured && !store.admin?.passwordHash,
    authenticated,
  });
});

app.post('/api/owner/login', (req, res) => {
  const submittedEmail = cleanString(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const store = getStore();
  const ownerEmail = getConfiguredOwnerEmail();

  if (!submittedEmail || !EMAIL_RE.test(submittedEmail)) {
    res.status(400).json({ error: 'Please enter the owner email address.' });
    return;
  }

  if (!safeCompareStrings(submittedEmail, ownerEmail)) {
    res.status(403).json({
      error: 'Access is restricted strictly to the cafe owner email address.',
    });
    return;
  }

  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envPassword) {
    if (!safeCompareStrings(password, envPassword)) {
      res.status(401).json({ error: 'Invalid owner password.' });
      return;
    }
    const session = createSession('owner', ownerEmail);
    res.json({ token: session.token, email: ownerEmail });
    return;
  }

  if (!store.admin?.passwordHash) {
    res.status(409).json({
      error: 'Owner password is not configured yet. Complete Admin setup first.',
    });
    return;
  }

  if (!verifyPassword(password, store.admin.passwordHash)) {
    res.status(401).json({ error: 'Invalid owner password.' });
    return;
  }

  const session = createSession('owner', ownerEmail);
  res.json({ token: session.token, email: ownerEmail });
});

app.post('/api/owner/logout', (req, res) => {
  revokeSession(extractBearer(req));
  res.json({ ok: true });
});

app.get('/api/owner/orders', requireOwner, (_req, res) => {
  const store = getStore();
  const orders = store.orders;
  let totalRevenue = 0;
  let placed = 0;
  let confirmed = 0;
  let preparing = 0;
  let ready = 0;
  let completed = 0;
  let cancelled = 0;

  for (const o of orders) {
    if (o.status === 'placed') placed += 1;
    else if (o.status === 'confirmed') confirmed += 1;
    else if (o.status === 'preparing') preparing += 1;
    else if (o.status === 'ready') ready += 1;
    else if (o.status === 'completed') completed += 1;
    else if (o.status === 'cancelled') cancelled += 1;

    if (o.status !== 'cancelled') {
      totalRevenue += o.pricing.total;
    }
  }

  res.json({
    orders,
    summary: {
      total: orders.length,
      placed,
      confirmed,
      preparing,
      ready,
      completed,
      cancelled,
      totalRevenue,
    },
    ownerEmail: getConfiguredOwnerEmail(),
    resendEnabled: isResendConfigured(),
  });
});

app.patch('/api/owner/orders/:id/status', requireOwner, (req, res) => {
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const result = applyOrderStatusUpdate(order, req.body);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  saveStore(store);
  res.json({ order });
});

app.post('/api/owner/orders/:id/retry-email', requireOwner, async (req, res) => {
  const store = getStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  order.email = await dispatchOrderEmails(order, store.settings, true);
  order.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ order, resendConfigured: isResendConfigured() });
});

app.post('/api/owner/orders/send-history-email', requireOwner, async (_req, res) => {
  const store = getStore();
  const result = await sendOrderHistoryEmail(store.orders, store.settings);
  if (!result.configured) {
    res.status(503).json({
      error: result.error,
      recipient: result.recipient,
      resendConfigured: false,
    });
    return;
  }
  if (!result.ok) {
    res.status(502).json({
      error: result.error || 'Failed to send order history email.',
      recipient: result.recipient,
      resendConfigured: true,
    });
    return;
  }
  res.json({
    ok: true,
    recipient: result.recipient,
    orderCount: store.orders.length,
    resendConfigured: true,
  });
});

app.post('/api/admin/upload-image', requireAdmin, (req, res) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const match = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({ error: 'Upload a valid JPG, PNG, or WebP image.' });
    return;
  }
  const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.length > 2 * 1024 * 1024) {
    res.status(400).json({ error: 'Image must be 2 MB or smaller.' });
    return;
  }
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const filename = `product-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  fs.writeFileSync(targetPath, buffer);
  res.status(201).json({ imageUrl: `/api/uploads/${filename}` });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const store = getStore();
  const body = req.body ?? {};
  const name = cleanString(body.name, 90);
  const category = cleanString(body.category, 40) as ProductCategory;
  const price = Math.round(Number(body.price));
  const shortDescription = cleanString(body.shortDescription, 180);
  const description = cleanString(body.description, 800) || shortDescription;
  const imageUrl = cleanString(body.imageUrl, 300);

  if (!name || !PRODUCT_CATEGORIES.includes(category) || !Number.isFinite(price) || price <= 0) {
    res.status(400).json({ error: 'Provide a valid name, category, and positive price in INR.' });
    return;
  }
  const finalImage = isSafeImageUrl(imageUrl)
    ? imageUrl
    : '/src/assets/images/product_hot_latte_1798692924533.jpg';

  const ts = new Date().toISOString();
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${crypto
    .randomBytes(2)
    .toString('hex')}`;
  const isDrink = !['Bakery', 'Desserts', 'Snacks'].includes(category);

  const product: Product = {
    id: `prod-${crypto.randomBytes(5).toString('hex')}`,
    name,
    slug,
    category,
    shortDescription: shortDescription || `${category} prepared fresh at ${store.settings.cafeName}.`,
    description: description || `${category} crafted to order.`,
    price,
    imageUrl: finalImage,
    available: body.available !== false,
    featured: Boolean(body.featured),
    bestSeller: Boolean(body.bestSeller),
    popularScore: Math.max(0, Math.min(100, Number(body.popularScore) || 75)),
    tastingNotes: cleanString(body.tastingNotes, 140) || undefined,
    origin: cleanString(body.origin, 100) || undefined,
    prepTimeMins: Math.max(1, Math.min(60, Number(body.prepTimeMins) || 8)),
    applicableOptions:
      body.applicableOptions && typeof body.applicableOptions === 'object'
        ? {
            size: Boolean(body.applicableOptions.size),
            temperature: Boolean(body.applicableOptions.temperature),
            milk: Boolean(body.applicableOptions.milk),
            sugar: Boolean(body.applicableOptions.sugar),
            extraShots: Boolean(body.applicableOptions.extraShots),
            toppings: Boolean(body.applicableOptions.toppings),
          }
        : {
            size: isDrink,
            temperature: isDrink,
            milk: isDrink,
            sugar: isDrink,
            extraShots: category.includes('Coffee'),
            toppings: isDrink,
          },
    createdAt: ts,
    updatedAt: ts,
  };

  store.products.unshift(product);
  saveStore(store);
  res.status(201).json({ product });
});

app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
  const store = getStore();
  const product = store.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const body = req.body ?? {};
  if (typeof body.name === 'string' && cleanString(body.name, 90)) product.name = cleanString(body.name, 90);
  if (PRODUCT_CATEGORIES.includes(body.category)) product.category = body.category;
  if (typeof body.price === 'number' && Number.isFinite(body.price) && body.price > 0) {
    product.price = Math.round(body.price);
  }
  if (typeof body.shortDescription === 'string') product.shortDescription = cleanString(body.shortDescription, 180);
  if (typeof body.description === 'string') product.description = cleanString(body.description, 800);
  if (typeof body.imageUrl === 'string' && isSafeImageUrl(body.imageUrl.trim())) {
    product.imageUrl = body.imageUrl.trim();
  }
  if (typeof body.available === 'boolean') product.available = body.available;
  if (typeof body.featured === 'boolean') product.featured = body.featured;
  if (typeof body.bestSeller === 'boolean') product.bestSeller = body.bestSeller;
  if (typeof body.tastingNotes === 'string') product.tastingNotes = cleanString(body.tastingNotes, 140) || undefined;
  if (typeof body.origin === 'string') product.origin = cleanString(body.origin, 100) || undefined;
  if (body.applicableOptions && typeof body.applicableOptions === 'object') {
    product.applicableOptions = {
      size: Boolean(body.applicableOptions.size),
      temperature: Boolean(body.applicableOptions.temperature),
      milk: Boolean(body.applicableOptions.milk),
      sugar: Boolean(body.applicableOptions.sugar),
      extraShots: Boolean(body.applicableOptions.extraShots),
      toppings: Boolean(body.applicableOptions.toppings),
    };
  }
  product.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ product });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const store = getStore();
  const initialLen = store.products.length;
  store.products = store.products.filter((p) => p.id !== req.params.id);
  if (store.products.length === initialLen) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/admin/coupons', requireAdmin, (_req, res) => {
  res.json({ coupons: getStore().coupons });
});

app.post('/api/admin/coupons', requireAdmin, (req, res) => {
  const store = getStore();
  const code = cleanString(req.body?.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const description = cleanString(req.body?.description, 160);
  const type = req.body?.type === 'fixed' ? 'fixed' : 'percentage';
  const value = Math.round(Number(req.body?.value));
  const minOrderValue = Math.max(0, Math.round(Number(req.body?.minOrderValue) || 0));
  const maxDiscount = req.body?.maxDiscount ? Math.max(0, Math.round(Number(req.body.maxDiscount))) : undefined;
  const expiresAt = cleanString(req.body?.expiresAt, 20);

  if (!code || !Number.isFinite(value) || value <= 0 || !expiresAt) {
    res.status(400).json({ error: 'Provide a valid code, positive discount value, and expiry date.' });
    return;
  }
  if (type === 'percentage' && value > 90) {
    res.status(400).json({ error: 'Percentage discount cannot exceed 90%.' });
    return;
  }
  if (store.coupons.some((c) => c.code.toUpperCase() === code)) {
    res.status(409).json({ error: `Coupon code ${code} already exists.` });
    return;
  }

  const coupon: Coupon = {
    id: `cpn-${crypto.randomBytes(4).toString('hex')}`,
    code,
    description: description || (type === 'percentage' ? `${value}% off` : `₹${value} off`),
    type,
    value,
    minOrderValue,
    maxDiscount,
    expiresAt,
    active: req.body?.active !== false,
    usageCount: 0,
    createdAt: new Date().toISOString(),
  };
  store.coupons.unshift(coupon);
  saveStore(store);
  res.status(201).json({ coupon });
});

app.patch('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const store = getStore();
  const coupon = store.coupons.find((c) => c.id === req.params.id);
  if (!coupon) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  if (typeof req.body?.active === 'boolean') coupon.active = req.body.active;
  if (typeof req.body?.description === 'string') coupon.description = cleanString(req.body.description, 160);
  if (typeof req.body?.minOrderValue === 'number') coupon.minOrderValue = Math.max(0, Math.round(req.body.minOrderValue));
  if (typeof req.body?.expiresAt === 'string' && cleanString(req.body.expiresAt, 20)) {
    coupon.expiresAt = cleanString(req.body.expiresAt, 20);
  }
  saveStore(store);
  res.json({ coupon });
});

app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const store = getStore();
  store.coupons = store.coupons.filter((c) => c.id !== req.params.id);
  saveStore(store);
  res.json({ ok: true });
});

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  const store = getStore();
  res.json({ settings: store.settings, integrations: getPublicConfig() });
});

app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const store = getStore();
  const body = req.body ?? {};
  const s = store.settings;

  if (typeof body.cafeName === 'string' && cleanString(body.cafeName, 80)) s.cafeName = cleanString(body.cafeName, 80);
  if (typeof body.tagline === 'string') s.tagline = cleanString(body.tagline, 120);
  if (typeof body.ownerEmail === 'string' && EMAIL_RE.test(body.ownerEmail.trim())) {
    s.ownerEmail = body.ownerEmail.trim().toLowerCase();
  }
  if (typeof body.contactPhone === 'string') s.contactPhone = cleanString(body.contactPhone, 30);
  if (typeof body.contactEmail === 'string' && EMAIL_RE.test(body.contactEmail.trim())) {
    s.contactEmail = body.contactEmail.trim().toLowerCase();
  }
  if (typeof body.address === 'string') s.address = cleanString(body.address, 220);
  if (typeof body.openingHours === 'string') s.openingHours = cleanString(body.openingHours, 120);
  if (typeof body.promoBanner === 'string') s.promoBanner = cleanString(body.promoBanner, 180);
  if (typeof body.instagramHandle === 'string') s.instagramHandle = cleanString(body.instagramHandle, 60);
  if (typeof body.deliveryFee === 'number' && Number.isFinite(body.deliveryFee)) {
    s.deliveryFee = Math.max(0, Math.round(body.deliveryFee));
  }
  if (typeof body.freeDeliveryThreshold === 'number' && Number.isFinite(body.freeDeliveryThreshold)) {
    s.freeDeliveryThreshold = Math.max(0, Math.round(body.freeDeliveryThreshold));
  }
  if (typeof body.taxPercent === 'number' && Number.isFinite(body.taxPercent)) {
    s.taxPercent = Math.max(0, Math.min(28, Number(body.taxPercent)));
  }
  if (typeof body.minOrderValue === 'number' && Number.isFinite(body.minOrderValue)) {
    s.minOrderValue = Math.max(0, Math.round(body.minOrderValue));
  }
  if (typeof body.estimatedPrepMins === 'number' && Number.isFinite(body.estimatedPrepMins)) {
    s.estimatedPrepMins = Math.max(5, Math.min(120, Math.round(body.estimatedPrepMins)));
  }

  saveStore(store);
  res.json({ settings: s });
});

app.get('/api/admin/messages', requireAdmin, (_req, res) => {
  const store = getStore();
  res.json({
    messages: store.messages,
    newsletter: store.newsletter,
  });
});

// Boot Vite middleware in dev, static dist in prod
async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BREW & BEAN server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
