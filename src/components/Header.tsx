import { ShoppingBag } from 'lucide-react';
import { TrackedOrderStatus } from '../types';

export type ActiveView = 'storefront' | 'admin';

interface HeaderProps {
  activeView: ActiveView;
  isAbout?: boolean;
  isEvents?: boolean;
  onChangeView: (view: ActiveView) => void;
  cartCount: number;
  onOpenCart: () => void;
  trackedOrderStatus: TrackedOrderStatus | null;
  onOpenTracker: () => void;
}

function trackerStage(status: TrackedOrderStatus['status']): string {
  switch (status) {
    case 'pending':
      return 'Received';
    case 'accepted':
      return 'Rolling Batch';
    case 'out_for_delivery':
      return 'Out for Delivery';
    case 'fulfilled':
      return 'Delivered';
    default:
      return 'Rejected';
  }
}

function trackerPillColors(status: TrackedOrderStatus['status']): string {
  switch (status) {
    case 'out_for_delivery':
      return 'bg-secondary-container text-on-secondary-container border-secondary/40';
    case 'fulfilled':
      return 'bg-success-container text-on-success-container border-primary/40';
    case 'rejected':
      return 'bg-error-container text-on-error-container border-error/40';
    default:
      // pending / accepted — warm lantern amber
      return 'bg-surface-container-high text-amber border-amber/40';
  }
}

export function Header({
  activeView,
  isAbout = false,
  isEvents = false,
  onChangeView,
  cartCount,
  onOpenCart,
  trackedOrderStatus,
  onOpenTracker,
}: HeaderProps) {
  const scrollToSection = (sectionId: string) => {
    if (isAbout || isEvents) {
      window.location.href = `/#${sectionId}`;
      return;
    }
    if (activeView !== 'storefront') {
      onChangeView('storefront');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const goHome = () => {
    if (isAbout || isEvents) {
      window.location.href = '/';
      return;
    }
    onChangeView('storefront');
  };

  return (
    <header className="sticky top-0 z-30 bg-surface/85 backdrop-blur-md border-b border-outline-variant">
      <div className="max-w-6xl mx-auto px-4 md:px-6 h-[59px] flex items-center justify-between gap-2 md:gap-8">
        {/* Zone 1: Brand Lockup */}
        <button
          type="button"
          onClick={goHome}
          className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <span
            className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center font-headline text-[16px] shadow-[0_0_10px_rgba(61,107,82,0.4)]"
            aria-hidden="true"
          >
            S
          </span>
          <span className="font-headline text-[18px] text-on-surface tracking-tight">
            Secret Sushi Kitchen
          </span>
        </button>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav className="flex items-center gap-4 md:gap-6" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => scrollToSection('menu')}
            className="hidden md:inline-block font-label text-[13px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0"
          >
            Tonight's Menu
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('zones')}
            className="hidden md:inline-block font-label text-[13px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0"
          >
            Delivery Zones
          </button>
          <a
            href="/events"
            aria-current={isEvents ? 'page' : undefined}
            className={`hidden md:inline-block font-label text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isEvents
                ? 'text-on-surface underline decoration-secondary decoration-2 underline-offset-4'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Private Events
          </a>
          <a
            href="/behind-the-roll"
            aria-current={isAbout ? 'page' : undefined}
            className={`hidden md:inline-block font-label text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isAbout
                ? 'text-on-surface underline decoration-secondary decoration-2 underline-offset-4'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Behind the Roll
          </a>
          {/* Compact mobile shortcut to Private Events */}
          <a
            href="/events"
            aria-current={isEvents ? 'page' : undefined}
            className={`md:hidden font-label text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isEvents
                ? 'text-on-surface underline decoration-secondary decoration-2 underline-offset-4'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Events
          </a>
        </nav>

        {/* Zone 3: Order Tracker & Primary Cart Action */}
        <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
          {/* Live order tracker pill — always present; glows when tracking */}
          <button
            type="button"
            onClick={onOpenTracker}
            aria-label={
              trackedOrderStatus
                ? `Open order tracker for #${trackedOrderStatus.id}`
                : 'Open order tracker'
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border font-label text-[12px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber ${
              trackedOrderStatus
                ? trackerPillColors(trackedOrderStatus.status)
                : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
            }`}
          >
            {trackedOrderStatus ? (
              <>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 tracker-pulse-dot ${
                    trackedOrderStatus.status === 'out_for_delivery'
                      ? 'bg-secondary'
                      : trackedOrderStatus.status === 'fulfilled'
                        ? 'bg-success'
                        : trackedOrderStatus.status === 'rejected'
                          ? 'bg-error'
                          : 'bg-amber'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-mono tabular-nums">#ML-{trackedOrderStatus.id.replace(/^ML-/, '')}</span>
                <span className="hidden sm:inline">· {trackerStage(trackedOrderStatus.status)}</span>
              </>
            ) : (
              'Track Order'
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open cart with ${cartCount} items`}
            className="relative inline-flex items-center gap-1.5 md:gap-2 px-2.5 md:px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-[12px] font-semibold hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-secondary text-on-secondary font-mono text-[12px] font-medium tabular-nums">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
