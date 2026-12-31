import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import type { ProductCategory } from '../shared/types';

type SortOption = 'popular' | 'price-asc' | 'price-desc' | 'name';

export function MenuPage() {
  const {
    categories,
    products,
    selectedMenuCategory,
    setSelectedMenuCategory,
    catalogLoading,
    catalogError,
    refreshCatalog,
  } = useStore();

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('popular');
  const [popularOnly, setPopularOnly] = useState(false);

  const filterTabs: Array<ProductCategory | 'All'> = ['All', ...categories];

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      if (selectedMenuCategory !== 'All' && p.category !== selectedMenuCategory) return false;
      if (popularOnly && !p.bestSeller && !p.featured) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.tastingNotes?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });

    if (sortBy === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    else if (sortBy === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else list = [...list].sort((a, b) => b.popularScore - a.popularScore);

    return list;
  }, [products, selectedMenuCategory, popularOnly, query, sortBy]);

  return (
    <div className="animate-fade-up mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border-b border-[#E2D9CB] pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B87945]">
          Freshly Crafted Daily
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold text-[#3B2418] sm:text-5xl">
          Our Menu
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#6E6259] sm:text-base">
          Explore espresso classics, single-origin pour-overs, cold brews, ceremonial teas, and
          house-baked pastries. Tap any item to tailor size, milk, sweetness, and toppings.
        </p>
      </div>

      {/* Category Filter Bar */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Menu categories">
        {filterTabs.map((cat) => {
          const active = selectedMenuCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedMenuCategory(cat)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#3B2418] text-[#F8F4EC]'
                  : 'border border-[#E2D9CB] bg-white text-[#6E6259] hover:border-[#B87945] hover:text-[#3B2418]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Search, Sort & Popular Toggle Toolbar */}
      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#E2D9CB] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6259]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search coffees, teas, notes..."
            className="w-full rounded-lg border border-[#E2D9CB] bg-[#F8F4EC]/50 py-2.5 pl-10 pr-9 text-sm text-[#29221D] placeholder:text-[#6E6259]/75 focus:border-[#B87945] focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6259] hover:text-[#3B2418]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setPopularOnly((v) => !v)}
            className={`whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              popularOnly
                ? 'border-[#B87945] bg-[#B87945] text-white'
                : 'border-[#E2D9CB] bg-white text-[#6E6259] hover:border-[#B87945]'
            }`}
          >
            Popular Only
          </button>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#6E6259]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="rounded-lg border border-[#E2D9CB] bg-white px-3 py-2 text-xs font-medium text-[#29221D] focus:border-[#B87945] focus:outline-none"
            >
              <option value="popular">Sort: Popular</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="mt-6 flex items-center justify-between text-xs text-[#6E6259]">
        <span>
          Showing <strong className="tabular-nums text-[#3B2418]">{filteredProducts.length}</strong>{' '}
          {filteredProducts.length === 1 ? 'item' : 'items'}
          {selectedMenuCategory !== 'All' ? ` in ${selectedMenuCategory}` : ''}
        </span>
      </div>

      {/* Grid / Loading / Error / Empty */}
      {catalogError ? (
        <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <p className="text-sm font-medium text-red-800">{catalogError}</p>
          <button
            type="button"
            onClick={() => void refreshCatalog()}
            className="mt-4 rounded-lg bg-[#3B2418] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#6B4226]"
          >
            Retry Loading Menu
          </button>
        </div>
      ) : catalogLoading ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="overflow-hidden rounded-2xl border border-[#E2D9CB] bg-white">
              <div className="aspect-[4/3] animate-pulse bg-[#EFE8DB]" />
              <div className="space-y-3 p-5">
                <div className="h-3 w-20 animate-pulse rounded bg-[#EFE8DB]" />
                <div className="h-5 w-44 animate-pulse rounded bg-[#EFE8DB]" />
                <div className="h-8 w-full animate-pulse rounded bg-[#EFE8DB]" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#E2D9CB] bg-white px-6 py-16 text-center">
          <h3 className="font-display text-2xl font-semibold text-[#3B2418]">
            No matching items found
          </h3>
          <p className="mt-2 text-sm text-[#6E6259]">
            Try clearing your search or choosing another menu category.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedMenuCategory('All');
              setPopularOnly(false);
            }}
            className="mt-5 rounded-lg bg-[#3B2418] px-5 py-2.5 text-xs font-semibold text-[#F8F4EC] hover:bg-[#6B4226]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
