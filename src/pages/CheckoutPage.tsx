import React, { useMemo, useState } from 'react';
import { ArrowLeft, Banknote, Lock, ShieldCheck, Truck, Store, Tag } from 'lucide-react';
import { formatINR, summarizeCustomization } from '../shared/types';
import { useStore } from '../context/StoreContext';
import { ProductImage } from '../components/ProductImage';

const TIME_SLOTS = [
  'As soon as possible (20–30 mins)',
  'In 45 minutes',
  'In 1 hour',
  'Later today (Evening)',
];

export function CheckoutPage() {
  const {
    cart,
    cartPricing,
    orderType,
    setOrderType,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    clearCart,
    navigate,
    products,
    settings,
    customerUser,
    customerToken,
    setLastPlacedOrder,
    showToast,
  } = useStore();

  const [name, setName] = useState(customerUser?.name ?? '');
  const [phone, setPhone] = useState(customerUser?.phone ?? '');
  const [email, setEmail] = useState(customerUser?.email ?? '');
  const [line1, setLine1] = useState(customerUser?.addresses[0]?.line1 ?? '');
  const [landmark, setLandmark] = useState(customerUser?.addresses[0]?.landmark ?? '');
  const [city, setCity] = useState(customerUser?.addresses[0]?.city ?? 'Mumbai');
  const [postalCode, setPostalCode] = useState(customerUser?.addresses[0]?.postalCode ?? '');
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[0]);
  const [specialInstructions, setSpecialInstructions] = useState('');

  const [couponCode, setCouponCode] = useState('');
  const [couponErr, setCouponErr] = useState('');
  const [formErr, setFormErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Stable idempotency key per checkout attempt to block duplicate orders
  const idempotencyKey = useMemo(
    () => `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    []
  );

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#3B2418]">Your cart is empty</h1>
        <p className="mt-2 text-sm text-[#6E6259]">
          Add your favorite coffees or pastries before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('menu')}
          className="mt-6 rounded-lg bg-[#3B2418] px-6 py-3 text-sm font-semibold text-[#F8F4EC] hover:bg-[#6B4226]"
        >
          Browse Menu
        </button>
      </div>
    );
  }

  const handleCouponApply = async () => {
    setCouponErr('');
    if (!couponCode.trim()) return;
    const res = await applyCoupon(couponCode.trim());
    if (!res.ok) setCouponErr(res.error || 'Invalid coupon.');
    else setCouponCode('');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');

    if (name.trim().length < 2) {
      setFormErr('Please enter your full name.');
      return;
    }
    if (!/^[+\d][\d\s-]{7,18}$/.test(phone.trim())) {
      setFormErr('Please enter a valid mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormErr('Please enter a valid email address.');
      return;
    }
    if (orderType === 'delivery' && (!line1.trim() || !city.trim() || !postalCode.trim())) {
      setFormErr('Please fill out your complete delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customerToken) headers.Authorization = `Bearer ${customerToken}`;

      const createRes = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          idempotencyKey,
          customer: { name: name.trim(), phone: phone.trim(), email: email.trim() },
          orderType,
          deliveryAddress:
            orderType === 'delivery'
              ? {
                  line1: line1.trim(),
                  landmark: landmark.trim(),
                  city: city.trim(),
                  postalCode: postalCode.trim(),
                }
              : undefined,
          preferredTime,
          specialInstructions: specialInstructions.trim(),
          paymentMethod: 'cod',
          couponCode: appliedCoupon?.code,
          items: cart.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            customization: i.customization,
          })),
        }),
      });

      const createData = await createRes.json();
      if (!createRes.ok) {
        throw new Error(createData.error || 'Could not place order.');
      }

      const placedOrder = createData.order;
      setLastPlacedOrder(placedOrder);
      clearCart();
      showToast(`Order ${placedOrder.id} confirmed!`);
      navigate('confirmation');
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Unable to complete checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-up mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <button
        type="button"
        onClick={() => navigate('menu')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B4226] hover:text-[#3B2418]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Menu
      </button>

      <h1 className="mt-4 font-display text-3xl font-semibold text-[#3B2418] sm:text-4xl">
        Checkout
      </h1>
      <p className="mt-1 text-sm text-[#6E6259]">
        All prices and taxes are verified securely on our server when your order is placed.
      </p>

      <form onSubmit={handlePlaceOrder} className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Left Form Column */}
        <div className="space-y-8 lg:col-span-7">
          {/* Fulfillment Type */}
          <section className="rounded-2xl border border-[#E2D9CB] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#3B2418]">
              1. Order Type
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setOrderType('pickup')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                  orderType === 'pickup'
                    ? 'border-[#3B2418] bg-[#F8F4EC] text-[#3B2418]'
                    : 'border-[#E2D9CB] text-[#6E6259] hover:border-[#B87945]'
                }`}
              >
                <Store className="h-5 w-5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Cafe Pickup</div>
                  <div className="text-xs opacity-80">Ready in ~{settings?.estimatedPrepMins ?? 25} mins</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setOrderType('delivery')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                  orderType === 'delivery'
                    ? 'border-[#3B2418] bg-[#F8F4EC] text-[#3B2418]'
                    : 'border-[#E2D9CB] text-[#6E6259] hover:border-[#B87945]'
                }`}
              >
                <Truck className="h-5 w-5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">Home Delivery</div>
                  <div className="text-xs opacity-80">
                    Free above {formatINR(settings?.freeDeliveryThreshold ?? 599)}
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* Customer Details */}
          <section className="rounded-2xl border border-[#E2D9CB] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#3B2418]">
              2. Customer Details
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98200 12345"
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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@example.com"
                  className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
                />
              </div>

              {orderType === 'delivery' && (
                <div className="mt-2 space-y-4 border-t border-[#E2D9CB] pt-4 sm:col-span-2">
                  {customerUser && customerUser.addresses.length > 0 && (
                    <div>
                      <span className="text-xs font-semibold text-[#6E6259]">Saved addresses:</span>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {customerUser.addresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => {
                              setLine1(addr.line1);
                              setLandmark(addr.landmark ?? '');
                              setCity(addr.city);
                              setPostalCode(addr.postalCode);
                            }}
                            className="rounded-lg border border-[#E2D9CB] bg-[#F8F4EC] px-3 py-1.5 text-xs font-medium text-[#3B2418] hover:border-[#B87945]"
                          >
                            {addr.label} · {addr.postalCode}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                      Street Address &amp; Apartment *
                    </label>
                    <input
                      type="text"
                      required
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      placeholder="Flat 402, Courtyard Residency, Carter Road"
                      className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                        Landmark
                      </label>
                      <input
                        type="text"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                        City *
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                        Postal Code *
                      </label>
                      <input
                        type="text"
                        required
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="400050"
                        className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                  Preferred {orderType === 'delivery' ? 'Delivery' : 'Pickup'} Time
                </label>
                <select
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full rounded-lg border border-[#E2D9CB] bg-white px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:outline-none"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3B2418]">
                  Special Instructions
                </label>
                <input
                  type="text"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Extra hot, ring doorbell..."
                  className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/40 px-3.5 py-2.5 text-sm focus:border-[#B87945] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Payment Method */}
          <section className="rounded-2xl border border-[#E2D9CB] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#3B2418]">
              3. Payment Method
            </h2>
            <div className="mt-4">
              <div className="flex items-start gap-3 rounded-xl border border-[#3B2418] bg-[#F8F4EC] p-4">
                <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-[#B87945]" />
                <div>
                  <div className="text-sm font-semibold text-[#3B2418]">
                    Cash on Delivery
                  </div>
                  <div className="mt-0.5 text-xs text-[#6E6259]">
                    {orderType === 'delivery'
                      ? 'Pay with cash when your order is delivered.'
                      : 'Pay with cash when you collect your order at the cafe.'}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Summary Column */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-[#E2D9CB] bg-white p-6">
            <h2 className="font-display text-xl font-semibold text-[#3B2418]">Order Summary</h2>
            <ul className="mt-4 max-h-72 divide-y divide-[#E2D9CB] overflow-y-auto pr-1">
              {cart.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                const summary = product
                  ? summarizeCustomization(item.customization, product.applicableOptions)
                  : '';
                return (
                  <li key={item.cartKey} className="flex gap-3 py-3">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-14 w-14 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2 text-sm font-medium text-[#29221D]">
                        <span className="truncate">
                          {item.quantity} × {item.name}
                        </span>
                        <span className="tabular-nums shrink-0 font-semibold">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                      {summary && <p className="mt-0.5 text-xs text-[#6E6259]">{summary}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Coupon */}
            <div className="mt-4 border-t border-[#E2D9CB] pt-4">
              {appliedCoupon ? (
                <div className="flex items-center justify-between rounded-lg border border-[#B87945]/40 bg-[#F8F4EC] px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#3B2418]">
                    <Tag className="h-3.5 w-3.5 text-[#B87945]" />
                    {appliedCoupon.code} (-{formatINR(appliedCoupon.discountAmount)})
                  </span>
                  <button
                    type="button"
                    onClick={clearCoupon}
                    className="font-medium text-[#6B4226] hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => {
                      setCouponCode(e.target.value.toUpperCase());
                      setCouponErr('');
                    }}
                    placeholder="Coupon code"
                    className="flex-1 rounded-lg border border-[#E2D9CB] px-3 py-2 text-xs focus:border-[#B87945] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCouponApply}
                    className="rounded-lg border border-[#3B2418] px-4 py-2 text-xs font-semibold text-[#3B2418] hover:bg-[#3B2418] hover:text-white"
                  >
                    Apply
                  </button>
                </div>
              )}
              {couponErr && <p className="mt-1 text-xs text-red-700">{couponErr}</p>}
            </div>

            <div className="mt-4 space-y-2 border-t border-[#E2D9CB] pt-4 text-sm">
              <div className="flex justify-between text-[#6E6259]">
                <span>Subtotal</span>
                <span className="tabular-nums text-[#29221D]">
                  {formatINR(cartPricing.subtotal)}
                </span>
              </div>
              {cartPricing.discountAmount > 0 && (
                <div className="flex justify-between text-[#6B4226]">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatINR(cartPricing.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6E6259]">
                <span>GST ({cartPricing.taxRate}%)</span>
                <span className="tabular-nums text-[#29221D]">
                  {formatINR(cartPricing.taxAmount)}
                </span>
              </div>
              <div className="flex justify-between text-[#6E6259]">
                <span>Delivery</span>
                <span className="tabular-nums text-[#29221D]">
                  {cartPricing.deliveryFee > 0 ? formatINR(cartPricing.deliveryFee) : 'Free'}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E2D9CB] pt-3 text-lg font-semibold text-[#3B2418]">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(cartPricing.total)}</span>
              </div>
            </div>

            {formErr && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {formErr}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#3B2418] py-3.5 text-sm font-semibold text-[#F8F4EC] transition-colors hover:bg-[#6B4226] disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {submitting
                ? 'Processing Order...'
                : `Place Order · ${formatINR(cartPricing.total)}`}
            </button>

            <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-[#6E6259]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#6B4226]" />
              Server-verified totals &amp; protected order creation
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
