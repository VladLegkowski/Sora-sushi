import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { CartItem, MenuCategory, MenuItem } from '../types';
import { SushiImage } from './SushiImage';

interface MenuSectionProps {
  isOpen: boolean;
  menuItems: MenuItem[];
  cart: CartItem[];
  onAddToCart: (item: MenuItem) => void;
}

const CATEGORIES: { id: MenuCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'classic-maki', label: 'Classic Maki' },
  { id: 'nigiri', label: 'Nigiri' },
  { id: 'signature', label: 'Signature Rolls & Combos' },
];

export function MenuSection({ isOpen, menuItems, cart, onAddToCart }: MenuSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory>('all');
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  const visibleItems =
    selectedCategory === 'all'
      ? menuItems
      : menuItems.filter((item) => item.category === selectedCategory);

  const handleAdd = (item: MenuItem) => {
    if (!isOpen) return;
    onAddToCart(item);
    setRecentlyAddedId(item.id);
    window.setTimeout(() => {
      setRecentlyAddedId((prev) => (prev === item.id ? null : prev));
    }, 900);
  };

  return (
    <section id="menu" className="flex flex-col gap-4" aria-labelledby="menu-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="menu-heading"
            className="font-headline text-[24px] md:text-[28px] leading-[34px] tracking-[-0.25px] text-on-surface"
          >
            Tonight&apos;s Menu
          </h2>
          <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
            Hand-rolled to order from 18:30 · Dual EUR / GBP pricing
          </p>
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Menu categories"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {!isOpen && (
        <div className="rounded-xl bg-error-container border border-error/25 px-4 py-3 flex items-center justify-between gap-3">
          <p className="font-body text-[14px] text-on-error-container">
            Tonight&apos;s batch is currently paused / sold out. You can still browse the menu — ordering reopens when the kitchen goes live.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
        {visibleItems.map((item) => {
          const inCartQty = cart.find((c) => c.itemId === item.id)?.qty ?? 0;
          const isJustAdded = recentlyAddedId === item.id;
          const soldOut = !item.isAvailable;
          const addToCartDisabled = !isOpen || soldOut;

          return (
            <article
              key={item.id}
              className={`h-full rounded-xl bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 ${
                soldOut ? 'opacity-75' : ''
              }`}
            >
              <div className="relative h-48 w-full bg-surface-container-low">
                <SushiImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-surface-container-lowest text-on-surface font-label text-[11px] font-semibold border border-outline-variant tabular-nums">
                  {item.pieces} pcs
                </span>
                {soldOut && (
                  <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-error text-on-error font-label text-[11px] font-semibold">
                    Out of Stock
                  </span>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p className="font-label text-[11px] font-semibold tracking-[0.2px] text-primary">
                    {item.categoryLabel}
                  </p>
                  <h3 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface mt-1">
                    {item.name}
                  </h3>
                  <p className="font-body text-[12px] leading-[18px] text-on-surface-variant mt-1">
                    {item.description}
                  </p>
                </div>

                <footer className="flex items-center justify-between pt-1">
                  <span className="font-mono text-[14px] font-medium text-on-surface tabular-nums">
                    €{item.priceEur.toFixed(2)} / £{item.priceGbp.toFixed(2)}
                  </span>

                  <button
                    type="button"
                    disabled={addToCartDisabled}
                    onClick={() => handleAdd(item)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] font-label text-[12px] font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                      addToCartDisabled
                        ? 'bg-surface-container text-on-surface-variant cursor-not-allowed opacity-70'
                        : isJustAdded
                          ? 'bg-primary text-on-primary'
                          : 'bg-secondary text-on-secondary hover:opacity-90 active:scale-95'
                    }`}
                  >
                    {addToCartDisabled ? (
                      <span>Out of Stock</span>
                    ) : isJustAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Added{inCartQty > 1 ? ` (${inCartQty})` : ''}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add{inCartQty > 0 ? ` (${inCartQty})` : ''}</span>
                      </>
                    )}
                  </button>
                </footer>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
