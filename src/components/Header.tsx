import { ShoppingBag } from 'lucide-react';

export type ActiveView = 'storefront' | 'admin';

interface HeaderProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  isOpen: boolean;
  onToggleStoreOpen: () => void;
  cartCount: number;
  onOpenCart: () => void;
  pendingOrdersCount: number;
}

export function Header({
  activeView,
  onChangeView,
  isOpen,
  onToggleStoreOpen,
  cartCount,
  onOpenCart,
  pendingOrdersCount,
}: HeaderProps) {
  const scrollToSection = (sectionId: string) => {
    if (activeView !== 'storefront') {
      onChangeView('storefront');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-2.5 md:py-3 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Brand Lockup */}
        <button
          type="button"
          onClick={() => onChangeView('storefront')}
          className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <span
            className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center font-headline text-[16px]"
            aria-hidden="true"
          >
            S
          </span>
          <span className="font-headline text-[18px] text-on-surface tracking-tight">
            Sora Sushi
          </span>
        </button>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav className="flex items-center gap-4 md:gap-6" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => scrollToSection('zones')}
            className="hidden md:inline-block font-label text-[13px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0"
          >
            Delivery Zones
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('menu')}
            className="hidden md:inline-block font-label text-[13px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0"
          >
            Tonight&apos;s Menu
          </button>
          <button
            type="button"
            onClick={() => onChangeView(activeView === 'admin' ? 'storefront' : 'admin')}
            className={`font-label text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'admin'
                ? 'text-primary underline underline-offset-4 decoration-2'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {activeView === 'admin'
              ? 'Storefront'
              : `Owner Panel${pendingOrdersCount > 0 ? ` (${pendingOrdersCount})` : ''}`}
          </button>
        </nav>

        {/* Zone 3: Status & Primary Cart Action */}
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleStoreOpen}
            title="Click to toggle Open / Sold Out status"
            className={`inline-flex items-center gap-1.5 px-2.5 md:px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
              isOpen
                ? 'bg-success-container text-on-success-container'
                : 'bg-error-container text-on-error-container'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${isOpen ? 'bg-success' : 'bg-error'}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {isOpen ? "Open for Tonight's Batch" : 'Sold Out - Back Tomorrow'}
            </span>
            <span className="sm:hidden">{isOpen ? 'Open' : 'Sold Out'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open cart with ${cartCount} items`}
            className="inline-flex items-center gap-1.5 md:gap-2 px-2.5 md:px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-[12px] font-semibold hidden sm:inline">Cart</span>
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-secondary text-on-secondary font-mono text-[12px] font-medium tabular-nums">
              {cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
