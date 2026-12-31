import React, { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X, Tag } from 'lucide-react';
import { formatINR, summarizeCustomization } from '../shared/types';
import { useStore } from '../context/StoreContext';
import { ProductImage } from './ProductImage';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartPricing,
    updateCartQuantity,
    removeFromCart,
    orderType,
    setOrderType,
    appliedCoupon,
    applyCoupon,
    clearCoupon,
    navigate,
    products,
    settings,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [validating, setValidating] = useState(false);

  if (!cartOpen) return null;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    if (!couponInput.trim()) return;
    setValidating(true);
    const res = await applyCoupon(couponInput.trim());
    setValidating(false);
    if (!res.ok) {
      setCouponError(res.error || 'Could not apply coupon.');
    } else {
      setCouponInput('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#29221D]/55 backdrop-blur-[2px]"
      onClick={() => setCartOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <aside
        className="animate-drawer-in flex h-full w-full max-w-md flex-col bg-[#F8F4EC] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2D9CB] bg-white px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#3B2418]" strokeWidth={1.75} />
            <h2 className="font-display text-xl font-semibold text-[#3B2418]">Your Order</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#29221D] hover:bg-[#F8F4EC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EFE8DB] text-[#6B4226]">
              <ShoppingBag className="h-7 w-7" strokeWidth={1.5} />
            </div>
            <h3 className="mt-5 font-display text-2xl font-semibold text-[#3B2418]">
              Your cart is empty
            </h3>
            <p className="mt-2 max-w-xs text-sm text-[#6E6259]">
              Explore freshly roasted single-origin espressos, cold brews, and flaky croissants.
            </p>
            <button
              type="button"
              onClick={() => navigate('menu')}
              className="mt-6 rounded-lg bg-[#3B2418] px-6 py-3 text-sm font-medium text-[#F8F4EC] transition-colors hover:bg-[#6B4226]"
            >
              Browse Our Menu
            </button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {/* Fulfillment Toggle */}
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-[#EFE8DB] p-1">
                <button
                  type="button"
                  onClick={() => setOrderType('pickup')}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    orderType === 'pickup'
                      ? 'bg-white text-[#3B2418] shadow-sm'
                      : 'text-[#6E6259] hover:text-[#3B2418]'
                  }`}
                >
                  Cafe Pickup
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('delivery')}
                  className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                    orderType === 'delivery'
                      ? 'bg-white text-[#3B2418] shadow-sm'
                      : 'text-[#6E6259] hover:text-[#3B2418]'
                  }`}
                >
                  Delivery
                </button>
              </div>

              {orderType === 'delivery' && cartPricing.freeDeliveryRemaining > 0 && (
                <div className="mb-4 rounded-lg border border-[#E2D9CB] bg-white px-3.5 py-2.5 text-xs text-[#6B4226]">
                  Add{' '}
                  <span className="tabular-nums font-semibold">
                    {formatINR(cartPricing.freeDeliveryRemaining)}
                  </span>{' '}
                  more for complimentary delivery.
                </div>
              )}

              {/* Cart Items */}
              <ul className="divide-y divide-[#E2D9CB]">
                {cart.map((item) => {
                  const product = products.find((p) => p.id === item.productId);
                  const summary = product
                    ? summarizeCustomization(item.customization, product.applicableOptions)
                    : '';
                  return (
                    <li key={item.cartKey} className="flex gap-4 py-4">
                      <ProductImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-20 w-20 shrink-0 rounded-xl object-cover"
                      />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="truncate font-display text-base font-semibold text-[#29221D]">
                            {item.name}
                          </h4>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.cartKey)}
                            aria-label={`Remove ${item.name}`}
                            className="shrink-0 text-[#6E6259] transition-colors hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {summary && (
                          <p className="mt-0.5 text-xs leading-snug text-[#6E6259]">{summary}</p>
                        )}
                        <div className="mt-auto flex items-center justify-between pt-3">
                          <div className="flex items-center rounded-lg border border-[#E2D9CB] bg-white">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.cartKey, -1)}
                              aria-label="Decrease quantity"
                              className="flex h-7 w-7 items-center justify-center text-[#3B2418] hover:bg-[#F8F4EC]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-7 text-center tabular-nums text-xs font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.cartKey, 1)}
                              aria-label="Increase quantity"
                              className="flex h-7 w-7 items-center justify-center text-[#3B2418] hover:bg-[#F8F4EC]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="tabular-nums text-sm font-semibold text-[#3B2418]">
                            {formatINR(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Coupon Form */}
              <div className="mt-5 border-t border-[#E2D9CB] pt-4">
                {appliedCoupon ? (
                  <div className="flex items-center justify-between rounded-lg border border-[#B87945]/40 bg-white px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 text-[#3B2418]">
                      <Tag className="h-3.5 w-3.5 text-[#B87945]" />
                      <span className="font-semibold">{appliedCoupon.code}</span>
                      <span className="text-[#6E6259]">
                        (-{formatINR(appliedCoupon.discountAmount)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={clearCoupon}
                      className="font-medium text-[#6B4226] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        setCouponError('');
                      }}
                      placeholder="Coupon code (e.g. BREW10)"
                      className="flex-1 rounded-lg border border-[#E2D9CB] bg-white px-3 py-2 text-xs text-[#29221D] placeholder:text-[#6E6259]/70 focus:border-[#B87945] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={validating}
                      className="whitespace-nowrap rounded-lg border border-[#3B2418] px-4 py-2 text-xs font-semibold text-[#3B2418] transition-colors hover:bg-[#3B2418] hover:text-[#F8F4EC]"
                    >
                      {validating ? 'Checking...' : 'Apply'}
                    </button>
                  </form>
                )}
                {couponError && <p className="mt-1.5 text-xs text-red-700">{couponError}</p>}
              </div>
            </div>

            {/* Summary Footer */}
            <div className="border-t border-[#E2D9CB] bg-white px-6 py-5">
              <div className="space-y-1.5 text-sm">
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
                <div className="flex justify-between border-t border-[#E2D9CB] pt-2.5 text-base font-semibold text-[#3B2418]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(cartPricing.total)}</span>
                </div>
              </div>

              {settings && cartPricing.subtotal < settings.minOrderValue && (
                <p className="mt-2.5 text-xs text-amber-800">
                  Minimum order value is {formatINR(settings.minOrderValue)}.
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={Boolean(settings && cartPricing.subtotal < settings.minOrderValue)}
                  onClick={() => navigate('checkout')}
                  className="w-full rounded-lg bg-[#3B2418] py-3 text-sm font-semibold text-[#F8F4EC] transition-colors hover:bg-[#6B4226] disabled:cursor-not-allowed disabled:bg-[#E2D9CB] disabled:text-[#6E6259]"
                >
                  Order Now · Cash on Delivery
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate('menu');
                  }}
                  className="w-full rounded-lg py-2 text-xs font-medium text-[#6B4226] hover:bg-[#F8F4EC]"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
