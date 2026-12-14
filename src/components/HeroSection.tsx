import { ArrowRight } from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/menuData';
import { SushiImage } from './SushiImage';

interface HeroSectionProps {
  isOpen: boolean;
}

export function HeroSection({ isOpen }: HeroSectionProps) {
  return (
    <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-outline-variant min-h-[280px] md:min-h-[420px] flex flex-col justify-end bg-deep-charcoal">
      <SushiImage
        src={HERO_IMAGE_URL}
        alt="Overhead view of fresh salmon and tuna sushi rolls"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div
        className="relative z-10 bg-gradient-to-t from-deep-charcoal/85 via-deep-charcoal/55 to-deep-charcoal/20 p-5 md:p-6 flex flex-col gap-2"
      >
        <span className="inline-flex self-start px-3 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold tracking-[0.3px]">
          {isOpen
            ? 'Fresh Evening Batch · 19:00–23:00'
            : 'Evening Batch Sold Out · Next Batch 19:00 Tomorrow'}
        </span>
        <h1 className="font-headline text-[30px] leading-[34px] md:text-[40px] md:leading-[44px] tracking-[-0.5px] text-on-primary text-balance">
          Artisan Sushi, Rolled to Order
        </h1>
        <p className="font-body text-[14px] md:text-[16px] leading-[22px] text-on-primary/90 max-w-prose">
          Delivering across La Línea, Gibraltar, Alcaidesa &amp; Sotogrande
        </p>
        <a
          href="/behind-the-roll"
          className="mt-1 inline-flex self-start items-center gap-1.5 px-3 py-1.5 rounded-full border border-on-primary/40 text-on-primary font-label text-[12px] font-semibold hover:bg-on-primary/10 transition-colors sm:hidden"
        >
          Read our story
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
