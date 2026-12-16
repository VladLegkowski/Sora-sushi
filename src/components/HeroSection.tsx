import { useState } from 'react';
import { ArrowRight, ChefHat } from 'lucide-react';
import { HERO_ANIMATION_URL, HERO_IMAGE_URL } from '../data/menuData';
import { SushiImage } from './SushiImage';
import { HeroAmbienceToggle } from './HeroAmbienceToggle';

interface HeroSectionProps {
  isOpen: boolean;
}

export function HeroSection({ isOpen }: HeroSectionProps) {
  const [animated, setAnimated] = useState(false);

  const scrollToMenu = () => {
    document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="hero"
      className="relative w-full rounded-2xl overflow-hidden border border-outline-variant min-h-[380px] md:min-h-[460px] aspect-[16/9] max-h-[560px] flex flex-col justify-end bg-deep-charcoal"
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
      {/* Bottom-to-top vignette: pixel-art night sky stays clean at the top,
          typography sits crisply at the bottom. */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#1E1916] via-[#1E1916]/55 to-transparent" />
      <div
        role="status"
        className={`absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-[12px] font-semibold backdrop-blur-sm transition-colors duration-150 ${
          isOpen
            ? 'bg-success-container/90 text-on-success-container'
            : 'bg-error-container/90 text-on-error-container'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${isOpen ? 'bg-success' : 'bg-error'}`}
          aria-hidden="true"
        />
        {isOpen ? "Open for Tonight's Batch" : 'Sold Out · Back Tomorrow'}
      </div>
      <div className="relative z-10 p-5 md:p-8 flex flex-col gap-2.5">
        <span className="inline-flex self-start px-3 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold tracking-[0.3px]">
          {isOpen
            ? 'Fresh Evening Batch · 19:00–23:00'
            : 'Evening Batch Sold Out · Next Batch 19:00 Tomorrow'}
        </span>
        <h1 className="font-headline text-[30px] leading-[34px] md:text-[40px] md:leading-[44px] tracking-[-0.5px] text-on-surface text-balance">
          Artisan Sushi, Rolled to Order
        </h1>
        <p className="font-body text-[14px] md:text-[16px] leading-[22px] text-on-surface-variant max-w-prose">
          Hand-rolled in La Línea · Delivering across La Línea, Gibraltar, Alcaidesa &
          Sotogrande
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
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
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-outline text-on-surface font-label text-[13px] font-semibold hover:bg-on-surface/10 transition-colors"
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
