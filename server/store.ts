import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ContactMessage,
  Coupon,
  CustomerProfile,
  NewsletterEntry,
  Order,
  Product,
  ProductCategory,
  ShopSettings,
} from '../src/shared/types.ts';

export interface StoredUser extends CustomerProfile {
  passwordHash: string;
}

export interface AdminCredentials {
  email: string;
  passwordHash: string;
  claimedAt: string;
}

export interface StoreSchema {
  version: number;
  categories: ProductCategory[];
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  users: StoredUser[];
  settings: ShopSettings;
  newsletter: NewsletterEntry[];
  messages: ContactMessage[];
  admin?: AdminCredentials;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

// Verified generated image assets in /src/assets/images/
const IMG_HOT = '/src/assets/images/product_hot_latte_1798692924533.jpg';
const IMG_COLD = '/src/assets/images/product_cold_brew_1798692926117.jpg';
const IMG_SPECIALTY = '/src/assets/images/product_pour_over_1798692926579.jpg';
const IMG_TEA = '/src/assets/images/product_tea_matcha_1798692924980.jpg';
const IMG_BAKERY = '/src/assets/images/product_bakery_croissant_1798692926935.jpg';

const nowIso = () => new Date().toISOString();

function createInitialProducts(): Product[] {
  const ts = nowIso();
  const baseDrinkOptions = {
    size: true,
    temperature: true,
    milk: true,
    sugar: true,
    extraShots: true,
    toppings: true,
  };
  const hotOnlyCoffee = {
    size: true,
    temperature: false,
    milk: true,
    sugar: true,
    extraShots: true,
    toppings: true,
  };
  const pourOverOpts = {
    size: true,
    temperature: true,
    milk: false,
    sugar: true,
    extraShots: false,
    toppings: false,
  };
  const teaOpts = {
    size: true,
    temperature: true,
    milk: true,
    sugar: true,
    extraShots: false,
    toppings: true,
  };
  const smoothieOpts = {
    size: true,
    temperature: false,
    milk: true,
    sugar: true,
    extraShots: false,
    toppings: true,
  };
  const foodOpts = {
    size: false,
    temperature: false,
    milk: false,
    sugar: false,
    extraShots: false,
    toppings: false,
  };

  return [
    {
      id: 'prod-velvet-cappuccino',
      name: 'Velvet Cappuccino',
      slug: 'velvet-cappuccino',
      category: 'Hot Coffee',
      shortDescription: 'Double espresso crowned with micro-foamed milk and crisp rosetta art.',
      description:
        'Pulled from our signature medium-dark Arabica house blend sourced from Chikmagalur estates, balanced with silky steamed milk for notes of toasted hazelnut and dark chocolate.',
      price: 220,
      imageUrl: IMG_HOT,
      available: true,
      featured: true,
      bestSeller: true,
      popularScore: 98,
      tastingNotes: 'Toasted hazelnut, dark cocoa, velvet crema',
      origin: 'Chikmagalur, Karnataka',
      prepTimeMins: 8,
      applicableOptions: hotOnlyCoffee,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-caramel-macchiato',
      name: 'Salted Caramel Macchiato',
      slug: 'salted-caramel-macchiato',
      category: 'Hot Coffee',
      shortDescription: 'Espresso poured over steamed milk with house-made salted caramel.',
      description:
        'Velvety steamed milk layered with Madagascar vanilla syrup, rich double espresso, and a finishing ribbon of our slow-simmered sea salt caramel sauce.',
      price: 265,
      imageUrl: IMG_HOT,
      available: true,
      featured: false,
      bestSeller: true,
      popularScore: 92,
      tastingNotes: 'Burnt caramel, sea salt, sweet cream',
      origin: 'House Signature Blend',
      prepTimeMins: 9,
      applicableOptions: baseDrinkOptions,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-flat-white',
      name: 'Artisan Flat White',
      slug: 'artisan-flat-white',
      category: 'Hot Coffee',
      shortDescription: 'Ristretto shots folded into glossy, thin microfoam.',
      description:
        'A refined coffee-forward classic brewed with twin ristretto shots for concentrated sweetness and velvety, seamless texture.',
      price: 235,
      imageUrl: IMG_HOT,
      available: true,
      featured: false,
      bestSeller: false,
      popularScore: 84,
      tastingNotes: 'Roasted almond, milk chocolate, lingering warmth',
      origin: 'Coorg High Altitude',
      prepTimeMins: 7,
      applicableOptions: hotOnlyCoffee,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-iced-vanilla-latte',
      name: 'Cascading Iced Latte',
      slug: 'cascading-iced-latte',
      category: 'Cold Coffee',
      shortDescription: 'Slow-chilled espresso marbled through cold milk over crystal ice.',
      description:
        'Crafted over hand-cut clear ice cubes with our bold espresso roast, cold creamy milk, and optional Madagascar vanilla bean reduction.',
      price: 255,
      imageUrl: IMG_COLD,
      available: true,
      featured: true,
      bestSeller: true,
      popularScore: 96,
      tastingNotes: 'Silky cream, caramelised espresso, crisp finish',
      origin: 'House Signature Blend',
      prepTimeMins: 6,
      applicableOptions: { ...baseDrinkOptions, temperature: false },
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-signature-cold-brew',
      name: '18-Hour Barrel Cold Brew',
      slug: '18-hour-barrel-cold-brew',
      category: 'Cold Coffee',
      shortDescription: 'Steeped slow in cold filtered water for smooth, low-acid clarity.',
      description:
        'Coarse-ground washed Arabica immersed for eighteen hours for a remarkably smooth, dark-chocolate body with gentle citrus aromatics.',
      price: 240,
      imageUrl: IMG_COLD,
      available: true,
      featured: false,
      bestSeller: true,
      popularScore: 90,
      tastingNotes: 'Cacao nibs, sweet orange peel, molasses',
      origin: 'Bababudangiri Estate',
      prepTimeMins: 4,
      applicableOptions: { ...pourOverOpts, temperature: false, milk: true },
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-ethiopian-pour-over',
      name: 'Single-Origin V60 Pour Over',
      slug: 'single-origin-v60-pour-over',
      category: 'Specialty Coffee',
      shortDescription: 'Hand-poured light roast served in a borosilicate carafe.',
      description:
        'Micro-lot seasonal beans hand-poured in slow concentric spirals to unlock bright floral aromas, stone-fruit sweetness, and tea-like clarity.',
      price: 295,
      imageUrl: IMG_SPECIALTY,
      available: true,
      featured: true,
      bestSeller: true,
      popularScore: 95,
      tastingNotes: 'Jasmine blossom, bergamot, honeyed peach',
      origin: 'Ratnagiri Estate Micro-Lot',
      prepTimeMins: 12,
      applicableOptions: pourOverOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-chemex-reserve',
      name: 'Reserve Estate Filter Carafe',
      slug: 'reserve-estate-filter-carafe',
      category: 'Specialty Coffee',
      shortDescription: 'Medium-light roast brewed for layered complexity and clean finish.',
      description:
        'Our head roaster’s weekly selection, extracted cleanly at 93°C to highlight terroir, natural sweetness, and vibrant berry acidity.',
      price: 340,
      imageUrl: IMG_SPECIALTY,
      available: true,
      featured: true,
      bestSeller: false,
      popularScore: 87,
      tastingNotes: 'Wild plum, brown sugar, toasted pecan',
      origin: 'Araku Valley Reserve',
      prepTimeMins: 12,
      applicableOptions: pourOverOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-masala-chai',
      name: 'Spiced Estate Masala Chai',
      slug: 'spiced-estate-masala-chai',
      category: 'Tea',
      shortDescription: 'Assam CTC simmered with fresh cardamom, star anise, and ginger.',
      description:
        'Second-flush Assam leaves slow-simmered with crushed green cardamom pods, Ceylon cinnamon, star anise, and organic jaggery.',
      price: 165,
      imageUrl: IMG_TEA,
      available: true,
      featured: false,
      bestSeller: true,
      popularScore: 91,
      tastingNotes: 'Warm cardamom, fresh ginger, malty Assam',
      origin: 'Upper Assam',
      prepTimeMins: 8,
      applicableOptions: teaOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-ceremonial-matcha',
      name: 'Ceremonial Matcha Latte',
      slug: 'ceremonial-matcha-latte',
      category: 'Tea',
      shortDescription: 'Stone-ground first-harvest Uji matcha whisked with silky milk.',
      description:
        'Vibrant, shade-grown Japanese matcha hand-whisked with bamboo chasen until frothy and layered over your choice of cold or steamed milk.',
      price: 290,
      imageUrl: IMG_TEA,
      available: true,
      featured: true,
      bestSeller: false,
      popularScore: 89,
      tastingNotes: 'Sweet umami, fresh green tea, creamy finish',
      origin: 'Uji, Kyoto',
      prepTimeMins: 7,
      applicableOptions: teaOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-espresso-banana-smoothie',
      name: 'Espresso & Cacao Smoothie',
      slug: 'espresso-cacao-smoothie',
      category: 'Smoothies',
      shortDescription: 'Chilled espresso blended with banana, raw cacao, and roasted almonds.',
      description:
        'An energizing, naturally sweetened blend pairing ripe bananas, single-origin cold espresso, Dutch cacao, and a hint of Ceylon cinnamon.',
      price: 275,
      imageUrl: IMG_COLD,
      available: true,
      featured: false,
      bestSeller: false,
      popularScore: 80,
      tastingNotes: 'Rich cacao, velvety banana, subtle espresso',
      prepTimeMins: 6,
      applicableOptions: smoothieOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-matcha-mint-smoothie',
      name: 'Green Matcha & Mint Cooler',
      slug: 'green-matcha-mint-cooler',
      category: 'Smoothies',
      shortDescription: 'Creamy iced matcha blended with garden mint and honey.',
      description:
        'Refreshing and antioxidant-rich, balancing earthy ceremonial matcha with chilled milk, crushed mint leaves, and delicate wildflower honey.',
      price: 285,
      imageUrl: IMG_TEA,
      available: true,
      featured: false,
      bestSeller: false,
      popularScore: 78,
      tastingNotes: 'Crisp mint, earthy matcha, light honey',
      prepTimeMins: 6,
      applicableOptions: smoothieOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-butter-croissant',
      name: 'French Butter Croissant',
      slug: 'french-butter-croissant',
      category: 'Bakery',
      shortDescription: '27-layer laminated sourdough pastry baked golden each morning.',
      description:
        'Fermented for 48 hours using cultured Normandy-style butter, yielding a crisp honeycombed shatter outside and tender buttery layers within.',
      price: 185,
      imageUrl: IMG_BAKERY,
      available: true,
      featured: true,
      bestSeller: true,
      popularScore: 94,
      tastingNotes: 'Cultured butter, toasted crust, airy crumb',
      prepTimeMins: 5,
      applicableOptions: foodOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-almond-pain-au-chocolat',
      name: 'Dark Chocolate Viennoiserie',
      slug: 'dark-chocolate-viennoiserie',
      category: 'Bakery',
      shortDescription: 'Flaky croissant dough wrapped around 70% dark chocolate batons.',
      description:
        'Baked fresh every three hours with single-origin dark chocolate rods tucked inside crisp laminated butter pastry.',
      price: 215,
      imageUrl: IMG_BAKERY,
      available: true,
      featured: false,
      bestSeller: false,
      popularScore: 86,
      prepTimeMins: 5,
      applicableOptions: foodOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-chocolate-ganache-tart',
      name: 'Salted Dark Ganache Tart',
      slug: 'salted-dark-ganache-tart',
      category: 'Desserts',
      shortDescription: 'Silky 70% couverture ganache in a crisp cocoa pâte sucrée shell.',
      description:
        'Finished with a dusting of Dutch cocoa and flaky Maldon sea salt — crafted specifically to pair with a double espresso or V60 pour-over.',
      price: 295,
      imageUrl: IMG_BAKERY,
      available: true,
      featured: true,
      bestSeller: true,
      popularScore: 93,
      tastingNotes: 'Bittersweet cocoa, flaky salt, buttery tart shell',
      prepTimeMins: 4,
      applicableOptions: foodOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-espresso-tiramisu',
      name: 'Classic Espresso Tiramisu',
      slug: 'classic-espresso-tiramisu',
      category: 'Desserts',
      shortDescription: 'House-baked savoiardi soaked in fresh espresso under mascarpone cream.',
      description:
        'Made daily without shortcuts: airy whipped mascarpone layered with coffee-soaked ladyfingers and finished with dark cocoa.',
      price: 325,
      imageUrl: IMG_BAKERY,
      available: false,
      featured: false,
      bestSeller: false,
      popularScore: 88,
      prepTimeMins: 4,
      applicableOptions: foodOpts,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'prod-truffle-sourdough-toast',
      name: 'Roasted Garlic & Herb Tartine',
      slug: 'roasted-garlic-herb-tartine',
      category: 'Snacks',
      shortDescription: 'Toasted country sourdough topped with whipped ricotta and roasted herbs.',
      description:
        'Thick-cut naturally leavened sourdough griddled in olive oil, layered with herb-whipped ricotta, charred cherry tomatoes, and cracked black pepper.',
      price: 260,
      imageUrl: IMG_BAKERY,
      available: true,
      featured: false,
      bestSeller: false,
      popularScore: 82,
      prepTimeMins: 10,
      applicableOptions: foodOpts,
      createdAt: ts,
      updatedAt: ts,
    },
  ];
}

function createInitialCoupons(): Coupon[] {
  const ts = nowIso();
  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return [
    {
      id: 'cpn-brew10',
      code: 'BREW10',
      description: '10% off orders above ₹400',
      type: 'percentage',
      value: 10,
      minOrderValue: 400,
      maxDiscount: 200,
      expiresAt: nextYear,
      active: true,
      usageCount: 0,
      createdAt: ts,
    },
    {
      id: 'cpn-firstcup',
      code: 'FIRSTCUP',
      description: '₹80 off your first order above ₹300',
      type: 'fixed',
      value: 80,
      minOrderValue: 300,
      expiresAt: nextYear,
      active: true,
      usageCount: 0,
      createdAt: ts,
    },
    {
      id: 'cpn-roast50',
      code: 'ROAST50',
      description: 'Flat ₹50 off coffee & bakery combos above ₹250',
      type: 'fixed',
      value: 50,
      minOrderValue: 250,
      expiresAt: nextYear,
      active: true,
      usageCount: 0,
      createdAt: ts,
    },
  ];
}

function createDefaultStore(): StoreSchema {
  return {
    version: 1,
    categories: [
      'Hot Coffee',
      'Cold Coffee',
      'Specialty Coffee',
      'Tea',
      'Smoothies',
      'Bakery',
      'Desserts',
      'Snacks',
    ],
    products: createInitialProducts(),
    coupons: createInitialCoupons(),
    orders: [],
    users: [],
    settings: {
      cafeName: 'BREW & BEAN',
      tagline: 'Your Daily Dose of Happiness.',
      ownerEmail: process.env.ADMIN_EMAIL || 'psjain17032007@gmail.com',
      contactPhone: '+91 98200 41200',
      contactEmail: 'hello@brewandbean.example',
      address: '14 Bandra West Heritage Lane, Pali Hill, Mumbai 400050',
      openingHours: 'Mon – Sun · 7:30 AM – 10:30 PM',
      deliveryFee: 49,
      freeDeliveryThreshold: 599,
      taxPercent: 5,
      minOrderValue: 150,
      estimatedPrepMins: 25,
      promoBanner: 'Complimentary delivery on orders above ₹599 — Use code BREW10 for 10% off.',
      instagramHandle: '@brewandbean.roasters',
    },
    newsletter: [],
    messages: [],
  };
}

let cachedStore: StoreSchema | null = null;

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function getStore(): StoreSchema {
  if (cachedStore) return cachedStore;
  ensureDirs();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreSchema;
      if (parsed && Array.isArray(parsed.products) && parsed.settings) {
        cachedStore = parsed;
        return cachedStore;
      }
    } catch (err) {
      console.error('Failed to read store.json, initializing fresh store:', err);
    }
  }
  cachedStore = createDefaultStore();
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(store: StoreSchema): void {
  ensureDirs();
  cachedStore = store;
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

// --- Password Hashing (scrypt + timingSafeEqual) ---

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// --- In-memory Session Token Store (Bearer header only) ---

export interface SessionRecord {
  token: string;
  role: 'customer' | 'admin' | 'owner';
  userId?: string;
  email: string;
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const sessions = new Map<string, SessionRecord>();

export function createSession(
  role: 'customer' | 'admin' | 'owner',
  email: string,
  userId?: string
): SessionRecord {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const record: SessionRecord = {
    token,
    role,
    userId,
    email,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions.set(token, record);
  return record;
}

export function getSession(token: string | undefined): SessionRecord | null {
  if (!token) return null;
  const rec = sessions.get(token);
  if (!rec) return null;
  if (Date.now() > rec.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return rec;
}

export function revokeSession(token: string | undefined): void {
  if (token) sessions.delete(token);
}

export function toPublicUser(user: StoredUser): CustomerProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    addresses: user.addresses,
    createdAt: user.createdAt,
  };
}

export function generateOrderId(): string {
  const date = new Date();
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `BB-${yy}${mm}${dd}-${rand}`;
}
