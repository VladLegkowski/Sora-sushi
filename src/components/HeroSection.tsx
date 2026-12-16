import { useState } from 'react';
import { ArrowRight, ChefHat } from 'lucide-react';
import { HERO_ANIMATION_URL, HERO_IMAGE_URL } from '../data/menuData';
import { SushiImage } from './SushiImage';
import { HeroAmbienceToggle } from './HeroAmbienceToggle';

interface HeroSectionProps {
  isOpen: boolean;
  /** True once the real open/closed status has loaded — hides the pill until
   * then so a closed kitchen never flashes "Open" on first render. */
  statusLoaded: boolean;
}

export function HeroSection({ isOpen, statusLoaded }: HeroSectionProps) {
  const [animated, setAnimated] = useState(false);

  const scrollToMenu = () => {
    document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="hero"
      className="relative w-full rounded-2xl overflow-hidden border border-outline-variant min-h-[340px] md:min-h-[460px] aspect-[16/9] max-h-[560px] flex flex-col justify-end bg-deep-charcoal"
    >
      <SushiImage
        src={animated ? HERO_ANIMATION_URL : HERO_IMAGE_URL}
        alt={
          animated
            ? 'Animated view of the sushi kitchen at work'
            : 'Overhead view of fresh salmon and tuna sushi rolls'
        }
        className="absolute inset-0 w-full h-full object-cover"
      />
      {/* Bottom-to-top vignette: pixel-art night sky and the chef's counter
          stay clean; typography sits crisply at the bottom. */}
      <div className="absolute inset-x-0 bottom-0 h-4/5 bg-gradient-to-t from-[#1E1916] via-[#1E1916]/55 to-transparent" />
      {statusLoaded && (
        <div
          role="status"
          className={`absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-[11px] md:text-[12px] font-semibold backdrop-blur-sm transition-colors duration-150 ${
            isOpen
              ? 'bg-success-container/90 text-on-success-container'
              : 'bg-error-container/90 text-on-error-container'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${isOpen ? 'bg-success' : 'bg-error'}`}
            aria-hidden="true"
          />
          {isOpen ? 'Open · Evening Batch 19:00–23:00' : 'Sold Out · Back Soon'}
        </div>
      )}
      <div className="relative z-10 p-4 md:p-8 flex flex-col gap-2 md:gap-2.5">
        <h1 className="font-headline text-[28px] leading-[32px] md:text-[40px] md:leading-[44px] tracking-[-0.5px] text-on-surface text-balance">
          Artisan Sushi, Rolled to Order
        </h1>
        <p className="font-body text-[14px] md:text-[16px] leading-[22px] text-on-surface-variant max-w-prose">
          <span className="md:hidden">
            Hand-rolled by{' '}
            <a
              href="/behind-the-roll"
              className="inline-block py-1 -my-1 px-0.5 font-medium text-white underline decoration-[#E86F52] decoration-2 underline-offset-4 active:opacity-75 transition-opacity"
            >
              me
            </a>{' '}
            in La Línea · Fresh to your door
          </span>
          <span className="hidden md:inline">
            Hand-rolled in La Línea · Delivering across La Línea, Gibraltar, Alcaidesa &
            Sotogrande
          </span>
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={scrollToMenu}
            className="inline-flex items-center gap-2 rounded-[10px] bg-secondary text-on-secondary px-4 py-2.5 font-label text-[13px] font-semibold hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
          >
            <ChefHat className="w-4 h-4" aria-hidden="true" />
            Order Tonight's Batch
          </button>
          <a
            href="/behind-the-roll"
            className="hidden md:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-outline text-on-surface font-label text-[13px] font-semibold hover:bg-on-surface/10 transition-colors"
          >
            Behind the Roll
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
      <HeroAmbienceToggle onChange={setAnimated} />
    </section>
  );
}
