export type ProductCategory =
  | 'Hot Coffee'
  | 'Cold Coffee'
  | 'Specialty Coffee'
  | 'Tea'
  | 'Smoothies'
  | 'Bakery'
  | 'Desserts'
  | 'Snacks';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Hot Coffee',
  'Cold Coffee',
  'Specialty Coffee',
  'Tea',
  'Smoothies',
  'Bakery',
  'Desserts',
  'Snacks',
];

export type DrinkSize = 'Small' | 'Medium' | 'Large';
export type DrinkTemp = 'Hot' | 'Iced';
export type MilkOption = 'Whole Milk' | 'Oat Milk' | 'Almond Milk' | 'Soy Milk' | 'No Milk';
export type SugarOption = 'No Sugar' | 'Less Sugar' | 'Regular' | 'Extra Sweet';

export const SIZE_PRICE_DELTA: Record<DrinkSize, number> = {
  Small: 0,
  Medium: 40,
  Large: 80,
};

export const MILK_PRICE_DELTA: Record<MilkOption, number> = {
  'Whole Milk': 0,
  'Oat Milk': 45,
  'Almond Milk': 45,
  'Soy Milk': 35,
  'No Milk': 0,
};

export const EXTRA_SHOT_PRICE = 60;

export interface ToppingOption {
  id: string;
  label: string;
  price: number;
}

export const AVAILABLE_TOPPINGS: ToppingOption[] = [
  { id: 'caramel-drizzle', label: 'Caramel Drizzle', price: 30 },
  { id: 'whipped-cream', label: 'Whipped Cream', price: 35 },
  { id: 'vanilla-syrup', label: 'Madagascar Vanilla Syrup', price: 40 },
  { id: 'hazelnut-syrup', label: 'Roasted Hazelnut Syrup', price: 40 },
  { id: 'dark-cocoa', label: 'Dark Cocoa Dusting', price: 20 },
  { id: 'cinnamon', label: 'Ceylon Cinnamon', price: 20 },
];

export interface ApplicableOptions {
  size: boolean;
  temperature: boolean;
  milk: boolean;
  sugar: boolean;
  extraShots: boolean;
  toppings: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  shortDescription: string;
  description: string;
  price: number; // Base price in INR
  imageUrl: string;
  available: boolean;
  featured: boolean;
  bestSeller: boolean;
  popularScore: number;
  tastingNotes?: string;
  origin?: string;
  prepTimeMins?: number;
  applicableOptions: ApplicableOptions;
  allowedToppings?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SelectedCustomization {
  size?: DrinkSize;
  temperature?: DrinkTemp;
  milk?: MilkOption;
  sugar?: SugarOption;
  extraShots?: number;
  toppings?: string[]; // Topping IDs
}

export interface CartItem {
  cartKey: string;
  productId: string;
  name: string;
  category: ProductCategory;
  imageUrl: string;
  basePrice: number;
  unitPrice: number;
  quantity: number;
  customization: SelectedCustomization;
}

export type OrderType = 'pickup' | 'delivery';
export type PaymentMethod = 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  category: ProductCategory;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  customization: SelectedCustomization;
  customizationSummary: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  label: string;
  timestamp: string;
  note?: string;
}

export interface OrderEmailMeta {
  ownerStatus: 'pending' | 'sent' | 'failed' | 'not_configured';
  customerStatus: 'pending' | 'sent' | 'failed' | 'not_configured';
  attempts: number;
  lastAttemptAt?: string;
  lastError?: string;
  ownerNotifiedAt?: string;
  customerNotifiedAt?: string;
}

export interface Order {
  id: string;
  idempotencyKey?: string;
  userId?: string;
  customer: {
    name: string;
    phone: string;
    email: string;
  };
  orderType: OrderType;
  deliveryAddress?: {
    line1: string;
    landmark?: string;
    city: string;
    postalCode: string;
  };
  preferredTime: string;
  specialInstructions?: string;
  items: OrderItem[];
  pricing: {
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    deliveryFee: number;
    discountCode?: string;
    discountAmount: number;
    total: number;
  };
  payment: {
    method: PaymentMethod;
    status: PaymentStatus;
  };
  status: OrderStatus;
  cancelReason?: string;
  estimatedPrepMins: number;
  timeline: OrderStatusEvent[];
  email: OrderEmailMeta;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrderValue: number;
  maxDiscount?: number;
  expiresAt: string;
  active: boolean;
  usageCount: number;
  createdAt: string;
}

export interface ShopSettings {
  cafeName: string;
  tagline: string;
  ownerEmail: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  openingHours: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  taxPercent: number;
  minOrderValue: number;
  estimatedPrepMins: number;
  promoBanner: string;
  instagramHandle: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  line1: string;
  landmark?: string;
  city: string;
  postalCode: string;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  addresses: SavedAddress[];
  createdAt: string;
}

export interface NewsletterEntry {
  id: string;
  email: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface PublicConfig {
  resendEnabled: boolean;
  adminSetupRequired: boolean;
  adminEnvConfigured: boolean;
}

export interface DashboardSummary {
  totalOrders: number;
  todayOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  bestSellers: Array<{
    productId: string;
    name: string;
    category: string;
    unitsSold: number;
    revenue: number;
  }>;
  revenueByDay: Array<{
    date: string;
    label: string;
    revenue: number;
    orders: number;
  }>;
  categoryMix: Array<{
    category: string;
    revenue: number;
    units: number;
  }>;
  recentOrders: Order[];
}

export function computeItemUnitPrice(
  product: Pick<Product, 'price' | 'applicableOptions'>,
  customization: SelectedCustomization
): number {
  let unit = product.price;
  if (product.applicableOptions.size && customization.size) {
    unit += SIZE_PRICE_DELTA[customization.size] ?? 0;
  }
  if (product.applicableOptions.milk && customization.milk) {
    unit += MILK_PRICE_DELTA[customization.milk] ?? 0;
  }
  if (product.applicableOptions.extraShots && customization.extraShots) {
    const shots = Math.max(0, Math.min(4, Math.floor(customization.extraShots)));
    unit += shots * EXTRA_SHOT_PRICE;
  }
  if (product.applicableOptions.toppings && Array.isArray(customization.toppings)) {
    for (const tid of customization.toppings) {
      const found = AVAILABLE_TOPPINGS.find((t) => t.id === tid);
      if (found) unit += found.price;
    }
  }
  return Math.round(unit);
}

export function summarizeCustomization(
  customization: SelectedCustomization,
  applicable: ApplicableOptions
): string {
  const parts: string[] = [];
  if (applicable.size && customization.size) parts.push(customization.size);
  if (applicable.temperature && customization.temperature) parts.push(customization.temperature);
  if (applicable.milk && customization.milk) parts.push(customization.milk);
  if (applicable.sugar && customization.sugar) parts.push(customization.sugar);
  if (applicable.extraShots && customization.extraShots && customization.extraShots > 0) {
    parts.push(`+${customization.extraShots} Shot${customization.extraShots > 1 ? 's' : ''}`);
  }
  if (applicable.toppings && customization.toppings && customization.toppings.length > 0) {
    const labels = customization.toppings
      .map((id) => AVAILABLE_TOPPINGS.find((t) => t.id === id)?.label)
      .filter(Boolean);
    if (labels.length > 0) parts.push(labels.join(', '));
  }
  return parts.join(' · ');
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Order Placed',
  confirmed: 'Order Confirmed',
  preparing: 'Preparing',
  ready: 'Ready for Pickup / Out for Delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
