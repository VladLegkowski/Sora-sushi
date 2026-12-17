import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { CartItem, MenuCategory, MenuItem } from '../types';
import { SushiImage } from './SushiImage';

interface MenuSectionProps {
  isOpen: boolean;
  menuItems: MenuItem[];
  cart: CartItem[];
  onAddToCart: (item: MenuItem) => void;
  onAdjustQty: (itemId: string, delta: number) => void;
}

const CATEGORIES: { id: MenuCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'classic-maki', label: 'Classic Maki' },
  { id: 'nigiri', label: 'Nigiri' },
  { id: 'signature', label: 'Signature Rolls & Combos' },
];

export function MenuSection({ isOpen, menuItems, cart, onAddToCart, onAdjustQty }: MenuSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<MenuCategory>('all');

  const visibleItems =
    selectedCategory === 'all'
      ? menuItems
      : menuItems.filter((item) => item.category === selectedCategory);

  return (
    <section id="menu" className="flex flex-col gap-4" aria-labelledby="menu-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="menu-heading"
            className="font-headline text-[24px] md:text-[28px] leading-[34px] tracking-[-0.25px] text-on-surface"
          >
            Tonight's Menu
          </h2>
          <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
            Hand-rolled to order from 19:00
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
                    : 'bg-surface-container-low text-on-surface border border-transparent hover:bg-surface-container'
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
            Tonight's batch is currently paused / sold out. You can still browse the menu — ordering reopens when the kitchen goes live.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {visibleItems.map((item) => {
          const inCartQty = cart.find((c) => c.itemId === item.id)?.qty ?? 0;
          const soldOut = !item.isAvailable;
          const addToCartDisabled = !isOpen || soldOut;

          return (
            <article
              key={item.id}
              className={`rounded-2xl bg-surface-container-lowest border border-outline-variant overflow-hidden flex flex-col transition-all duration-200 hover:border-outline hover:-translate-y-0.5 ${
                soldOut ? 'opacity-75' : ''
              }`}
            >
              {/* rounded-t-[15px] sits inside the card's 1px border; overflow-hidden
                  here too, so the image corners clip even when the card's hover
                  transform creates a stacking context that skips ancestor clipping. */}
              <div className="relative w-full shrink-0 aspect-[4/3] bg-surface-container-low overflow-hidden rounded-t-[15px]">
                <SushiImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-deep-charcoal/70 backdrop-blur-sm text-on-surface font-label text-[11px] font-semibold border border-outline-variant/60 tabular-nums">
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
                  <p className="font-label text-[11px] font-semibold tracking-[0.2px] text-on-primary-container">
                    {item.categoryLabel}
                  </p>
                  <h3 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface mt-1">
                    {item.name}
                  </h3>
                  <p className="font-body text-[12px] leading-[18px] text-on-surface-variant mt-1">
                    {item.description}
                  </p>
                </div>

                <footer className="flex items-center justify-between pt-1 gap-2">
                  <span className="font-mono text-[14px] font-medium text-on-surface tabular-nums whitespace-nowrap">
                    €{item.priceEur.toFixed(2)}
                  </span>

                  {inCartQty > 0 && !addToCartDisabled ? (
                    /* Inline quantity stepper */
                    <div
                      className="inline-flex items-center gap-0.5 rounded-[8px] border border-outline-variant bg-surface-container-low overflow-hidden shrink-0"
                      role="group"
                      aria-label={`Quantity of ${item.name} in cart`}
                    >
                      <button
                        type="button"
                        onClick={() => onAdjustQty(item.id, -1)}
                        aria-label={`Remove one ${item.name}`}
                        className="w-8 h-8 flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-6 text-center font-mono text-[13px] font-medium tabular-nums text-on-surface">
                        {inCartQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAddToCart(item)}
                        disabled={!isOpen}
                        aria-label={`Add one ${item.name}`}
                        className="w-8 h-8 flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={addToCartDisabled}
                      onClick={() => onAddToCart(item)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] font-label text-[12px] font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                        addToCartDisabled
                          ? 'bg-surface-container text-on-surface-variant cursor-not-allowed opacity-70'
                          : 'bg-secondary text-on-secondary hover:opacity-90 active:scale-95'
                      }`}
                    >
                      {addToCartDisabled ? (
                        <span>Out of Stock</span>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add</span>
                        </>
                      )}
                    </button>
                  )}
                </footer>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
