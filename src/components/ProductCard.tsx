import React from 'react';
import { Plus } from 'lucide-react';
import { formatINR, type Product } from '../shared/types';
import { useStore } from '../context/StoreContext';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { openProductModal, addToCart, setCartOpen } = useStore();

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!product.available) return;
    const opt = product.applicableOptions;
    const defaultCustomization = {
      ...(opt.size ? { size: 'Medium' as const } : {}),
      ...(opt.temperature
        ? { temperature: (product.category === 'Cold Coffee' ? 'Iced' : 'Hot') as 'Hot' | 'Iced' }
        : {}),
      ...(opt.milk ? { milk: 'Whole Milk' as const } : {}),
      ...(opt.sugar ? { sugar: 'Regular' as const } : {}),
      ...(opt.extraShots ? { extraShots: 0 } : {}),
      ...(opt.toppings ? { toppings: [] as string[] } : {}),
    };
    addToCart(product, defaultCustomization, 1);
    setCartOpen(true);
  };

  return (
    <article
      onClick={() => openProductModal(product)}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E2D9CB] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B87945]/60 hover:shadow-[0_12px_30px_rgba(59,36,24,0.08)]"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE8DB]">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
            product.available ? '' : 'opacity-65 grayscale-[30%]'
          }`}
        />
        {!product.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#29221D]/45">
            <span className="rounded-md bg-[#29221D]/90 px-3 py-1.5 text-xs font-medium tracking-wide text-[#F8F4EC]">
              Sold Out
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-[#6E6259]">
          <span className="uppercase tracking-[0.06em]">{product.category}</span>
          {product.bestSeller && product.available && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#B87945]">Best Seller</span>
            </>
          )}
        </div>

        <h3 className="mt-2 font-display text-xl font-semibold leading-snug text-[#29221D] transition-colors group-hover:text-[#6B4226]">
          {product.name}
        </h3>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#6E6259]">
          {product.shortDescription}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-5">
          <span className="tabular-nums text-base font-semibold text-[#3B2418]">
            {formatINR(product.price)}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openProductModal(product);
              }}
              className="whitespace-nowrap shrink-0 rounded-lg px-2.5 py-2 text-xs font-medium text-[#6B4226] transition-colors hover:bg-[#F8F4EC] focus-visible:outline-2 focus-visible:outline-[#B87945]"
            >
              Customize
            </button>
            <button
              type="button"
              disabled={!product.available}
              onClick={handleQuickAdd}
              className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#B87945] ${
                product.available
                  ? 'bg-[#3B2418] text-[#F8F4EC] hover:bg-[#6B4226]'
                  : 'cursor-not-allowed bg-[#E2D9CB] text-[#6E6259]'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              {product.available ? 'Add to Cart' : 'Sold Out'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
