import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, X, Clock, MapPin } from 'lucide-react';
import {
  AVAILABLE_TOPPINGS,
  computeItemUnitPrice,
  EXTRA_SHOT_PRICE,
  formatINR,
  MILK_PRICE_DELTA,
  SIZE_PRICE_DELTA,
  type DrinkSize,
  type DrinkTemp,
  type MilkOption,
  type SelectedCustomization,
  type SugarOption,
} from '../shared/types';
import { useStore } from '../context/StoreContext';
import { ProductImage } from './ProductImage';

const SIZES: DrinkSize[] = ['Small', 'Medium', 'Large'];
const TEMPS: DrinkTemp[] = ['Hot', 'Iced'];
const MILKS: MilkOption[] = ['Whole Milk', 'Oat Milk', 'Almond Milk', 'Soy Milk', 'No Milk'];
const SUGARS: SugarOption[] = ['No Sugar', 'Less Sugar', 'Regular', 'Extra Sweet'];

export function ProductModal() {
  const { activeProduct, closeProductModal, addToCart, setCartOpen, navigate } = useStore();
  const [size, setSize] = useState<DrinkSize>('Medium');
  const [temperature, setTemperature] = useState<DrinkTemp>('Hot');
  const [milk, setMilk] = useState<MilkOption>('Whole Milk');
  const [sugar, setSugar] = useState<SugarOption>('Regular');
  const [extraShots, setExtraShots] = useState(0);
  const [toppings, setToppings] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!activeProduct) return;
    setSize('Medium');
    setTemperature(activeProduct.category === 'Cold Coffee' ? 'Iced' : 'Hot');
    setMilk('Whole Milk');
    setSugar('Regular');
    setExtraShots(0);
    setToppings([]);
    setQuantity(1);
  }, [activeProduct]);

  useEffect(() => {
    if (!activeProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeProductModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeProduct, closeProductModal]);

  const customization: SelectedCustomization = useMemo(() => {
    if (!activeProduct) return {};
    const opt = activeProduct.applicableOptions;
    return {
      ...(opt.size ? { size } : {}),
      ...(opt.temperature ? { temperature } : {}),
      ...(opt.milk ? { milk } : {}),
      ...(opt.sugar ? { sugar } : {}),
      ...(opt.extraShots ? { extraShots } : {}),
      ...(opt.toppings ? { toppings } : {}),
    };
  }, [activeProduct, size, temperature, milk, sugar, extraShots, toppings]);

  const unitPrice = useMemo(() => {
    if (!activeProduct) return 0;
    return computeItemUnitPrice(activeProduct, customization);
  }, [activeProduct, customization]);

  if (!activeProduct) return null;

  const opt = activeProduct.applicableOptions;
  const toggleTopping = (id: string) => {
    setToppings((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAdd = () => {
    addToCart(activeProduct, customization, quantity);
    closeProductModal();
    setCartOpen(true);
  };

  const handleOrderNow = () => {
    addToCart(activeProduct, customization, quantity);
    closeProductModal();
    navigate('checkout');
  };

  const hasAnyCustomization =
    opt.size || opt.temperature || opt.milk || opt.sugar || opt.extraShots || opt.toppings;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#29221D]/60 p-4 backdrop-blur-[2px]"
      onClick={closeProductModal}
      role="dialog"
      aria-modal="true"
      aria-label={activeProduct.name}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl md:h-[min(90vh,760px)] md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeProductModal}
          aria-label="Close product details"
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#29221D] shadow-sm transition-colors hover:bg-[#F8F4EC]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Left Image Column */}
        <div className="relative h-48 shrink-0 bg-[#EFE8DB] sm:h-56 md:h-full md:w-[42%]">
          <ProductImage
            src={activeProduct.imageUrl}
            alt={activeProduct.name}
            className="h-full w-full object-cover"
          />
          {!activeProduct.available && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#29221D]/55">
              <span className="rounded-md bg-[#29221D] px-4 py-2 text-xs font-medium text-[#F8F4EC]">
                Currently Unavailable
              </span>
            </div>
          )}
        </div>

        {/* Right Details & Customization Column */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:w-[58%]">
          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6 md:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6259]">
              <span className="uppercase tracking-[0.06em]">{activeProduct.category}</span>
              {activeProduct.origin && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {activeProduct.origin}
                  </span>
                </>
              )}
              {activeProduct.prepTimeMins && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {activeProduct.prepTimeMins} mins
                  </span>
                </>
              )}
            </div>

            <h2 className="mt-2 font-display text-2xl font-semibold text-[#3B2418] md:text-3xl">
              {activeProduct.name}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#6E6259]">
              {activeProduct.description}
            </p>
            {activeProduct.tastingNotes && (
              <p className="mt-2 text-xs text-[#6B4226]">
                Tasting notes: <span className="font-medium">{activeProduct.tastingNotes}</span>
              </p>
            )}

            <div className="mt-4 flex items-baseline gap-2 border-b border-[#E2D9CB] pb-5">
              <span className="tabular-nums text-2xl font-semibold text-[#3B2418]">
                {formatINR(unitPrice)}
              </span>
              <span className="text-xs text-[#6E6259]">per item (incl. customizations)</span>
            </div>

            {hasAnyCustomization && (
              <div className="mt-5 space-y-5">
                {opt.size && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.05em] text-[#3B2418]">
                      Size
                    </label>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {SIZES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSize(s)}
                          className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                            size === s
                              ? 'border-[#3B2418] bg-[#3B2418] text-[#F8F4EC]'
                              : 'border-[#E2D9CB] bg-white text-[#29221D] hover:border-[#B87945]'
                          }`}
                        >
                          {s}
                          {SIZE_PRICE_DELTA[s] > 0 && (
                            <span className={`ml-1 tabular-nums ${size === s ? 'text-[#E2D9CB]' : 'text-[#6E6259]'}`}>
                              +₹{SIZE_PRICE_DELTA[s]}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {opt.temperature && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.05em] text-[#3B2418]">
                      Temperature
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {TEMPS.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTemperature(t)}
                          className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                            temperature === t
                              ? 'border-[#3B2418] bg-[#3B2418] text-[#F8F4EC]'
                              : 'border-[#E2D9CB] bg-white text-[#29221D] hover:border-[#B87945]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {opt.milk && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.05em] text-[#3B2418]">
                      Milk Selection
                    </label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {MILKS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMilk(m)}
                          className={`whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            milk === m
                              ? 'border-[#3B2418] bg-[#3B2418] text-[#F8F4EC]'
                              : 'border-[#E2D9CB] bg-white text-[#29221D] hover:border-[#B87945]'
                          }`}
                        >
                          {m}
                          {MILK_PRICE_DELTA[m] > 0 && (
                            <span className={`ml-1 tabular-nums ${milk === m ? 'text-[#E2D9CB]' : 'text-[#6E6259]'}`}>
                              +₹{MILK_PRICE_DELTA[m]}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {opt.sugar && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.05em] text-[#3B2418]">
                      Sugar Level
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {SUGARS.map((sg) => (
                        <button
                          key={sg}
                          type="button"
                          onClick={() => setSugar(sg)}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                            sugar === sg
                              ? 'border-[#3B2418] bg-[#3B2418] text-[#F8F4EC]'
                              : 'border-[#E2D9CB] bg-white text-[#29221D] hover:border-[#B87945]'
                          }`}
                        >
                          {sg}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {opt.extraShots && (
                  <div className="flex items-center justify-between rounded-xl border border-[#E2D9CB] bg-[#F8F4EC]/60 px-4 py-3">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-[0.05em] text-[#3B2418]">
                        Extra Espresso Shots
                      </div>
                      <div className="text-xs text-[#6E6259]">
                        +₹{EXTRA_SHOT_PRICE} per shot (max 4)
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setExtraShots((s) => Math.max(0, s - 1))}
                        disabled={extraShots === 0}
                        aria-label="Remove espresso shot"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2D9CB] bg-white text-[#3B2418] disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-5 text-center tabular-nums text-sm font-semibold">
                        {extraShots}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExtraShots((s) => Math.min(4, s + 1))}
                        disabled={extraShots === 4}
                        aria-label="Add espresso shot"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2D9CB] bg-white text-[#3B2418] disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {opt.toppings && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.05em] text-[#3B2418]">
                      Additional Toppings
                    </label>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {AVAILABLE_TOPPINGS.map((t) => {
                        const checked = toppings.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTopping(t.id)}
                            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                              checked
                                ? 'border-[#6B4226] bg-[#F8F4EC] text-[#3B2418]'
                                : 'border-[#E2D9CB] bg-white text-[#29221D] hover:border-[#B87945]'
                            }`}
                          >
                            <span>{t.label}</span>
                            <span className="tabular-nums text-[#6E6259]">+₹{t.price}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Always-Visible Sticky Purchase Bar */}
          <div className="shrink-0 border-t border-[#E2D9CB] bg-[#F8F4EC] px-5 py-4 sm:px-6 md:px-8">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center rounded-lg border border-[#E2D9CB] bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="flex h-11 w-10 items-center justify-center text-[#3B2418] hover:bg-[#F8F4EC]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center tabular-nums text-sm font-semibold text-[#29221D]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                    aria-label="Increase quantity"
                    className="flex h-11 w-10 items-center justify-center text-[#3B2418] hover:bg-[#F8F4EC]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <span className="tabular-nums text-base font-bold text-[#3B2418] sm:hidden">
                  {formatINR(unitPrice * quantity)}
                </span>
              </div>

              <div className="grid flex-1 grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!activeProduct.available}
                  onClick={handleAdd}
                  className={`whitespace-nowrap rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                    activeProduct.available
                      ? 'border-[#3B2418] bg-white text-[#3B2418] hover:bg-[#EFE8DB]'
                      : 'cursor-not-allowed border-[#E2D9CB] bg-[#E2D9CB] text-[#6E6259]'
                  }`}
                >
                  Add to Cart
                </button>
                <button
                  type="button"
                  disabled={!activeProduct.available}
                  onClick={handleOrderNow}
                  className={`whitespace-nowrap rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                    activeProduct.available
                      ? 'bg-[#3B2418] text-[#F8F4EC] hover:bg-[#6B4226]'
                      : 'cursor-not-allowed bg-[#E2D9CB] text-[#6E6259]'
                  }`}
                >
                  {activeProduct.available
                    ? `Order Now · ${formatINR(unitPrice * quantity)}`
                    : 'Unavailable'}
                </button>
              </div>
            </div>
            {activeProduct.available && (
              <p className="mt-2 text-center text-[11px] text-[#6E6259] sm:text-right">
                Pay easily via Cash on Delivery at checkout
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
