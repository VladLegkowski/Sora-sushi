import { ArrowRight, BadgeCheck, Fish, Wheat } from 'lucide-react';
import { SushiImage } from './SushiImage';

const ELENA_IMAGE_URL = '/src/assets/images/secret-kitchen-elena.jpg';

const HIGHLIGHT_CARDS = [
  {
    id: 'yuka',
    number: '01',
    icon: BadgeCheck,
    title: 'Yuka-Verified Standards',
    copy: 'I cook these rolls for my own family, so everything gets scanned on Yuka to make sure it’s not only delicious, but as clean and healthy as possible.',
  },
  {
    id: 'staples',
    number: '02',
    icon: Wheat,
    title: 'Authentic Japanese Staples',
    copy: 'We order specialty Koshihikari sushi rice, roasted Ariake nori sheets, and brew-aged Kikkoman soy sauce—no shortcuts.',
  },
  {
    id: 'freshness',
    number: '03',
    icon: Fish,
    title: 'Sashimi-Grade Freshness',
    copy: 'Sashimi-grade Norwegian salmon, wild-caught Strait tuna, and creamy Andalusian avocados, rolled strictly to order.',
  },
];

export function AboutPage() {
  return (
    <main className="flex-1 w-full flex flex-col gap-10 md:gap-14 py-6 md:py-10">
      {/* Hero / Header */}
      <section className="relative w-full max-w-[480px] mx-auto aspect-[4/5] rounded-2xl overflow-hidden border border-outline-variant bg-deep-charcoal flex flex-col justify-end">
        <SushiImage
          src="/src/assets/images/secret-kitchen-elena.jpg"
          alt="Elena prepping ingredients in Secret Sushi Kitchen with the night view of Gibraltar behind her"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="relative z-10 bg-gradient-to-t from-deep-charcoal/90 via-deep-charcoal/55 to-deep-charcoal/20 p-5 md:p-6 flex flex-col gap-2.5">
          <span className="inline-flex self-start items-center gap-2 px-3 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold tracking-[0.3px] uppercase">
            Secret Sushi Kitchen · La Línea
          </span>
          <h1 className="font-headline text-[34px] leading-[38px] md:text-[40px] md:leading-[44px] tracking-[-0.5px] text-on-primary text-balance">
            Behind the Roll
          </h1>
          <p className="font-body text-[14px] md:text-[15px] leading-[22px] text-on-primary/90">
            Crafted for family and friends, and rolled to order across the bay
            from Gibraltar.
          </p>
        </div>
      </section>

      {/* Elena's Story */}
      <section className="max-w-[480px] w-full mx-auto flex flex-col gap-5">
        <p className="font-mono text-[12px] font-medium tracking-[1.5px] uppercase text-primary">
          The story so far
        </p>
        <blockquote className="border-l-2 border-secondary pl-5 md:pl-6 flex flex-col gap-4 font-body text-[16px] md:text-[18px] leading-[27px] md:leading-[30px] text-on-surface">
          <p>
            Hi, I’m Elena! For a long time, I’ve been throwing sushi nights for
            my friends, and they always tell me they love them. Maybe it’s
            because years ago I worked in a sushi restaurant… who knows?
          </p>
          <p>
            They keep saying it’s the best sushi in the area with zero
            competition around. I’m not sure I’d go that far, but after enough
            encouragement, I decided to give it a proper go.
          </p>
          <p>
            I have a career and a family, so I’m not looking to open a
            traditional restaurant. Instead, Secret Sushi Kitchen is my way of
            sharing my favorite rolls, from our crisp Cucumber Kappa and Fresh
            Salmon Maki to our torched Spicy Salmon Dragon Roll, with people who
            appreciate real craft.
          </p>
          <p>
            And it doesn’t stop at the menu — I host private events of all
            kinds, from birthdays and anniversaries to office nights.{' '}
            <a
              href="/events"
              className="text-secondary font-semibold underline decoration-secondary/60 underline-offset-4 hover:decoration-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary rounded whitespace-nowrap"
            >
              Plan your private event →
            </a>
          </p>
        </blockquote>
      </section>

      {/* How It's Made & Our Ingredients */}
      <section className="flex flex-col gap-6 md:gap-8">
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-[26px] md:text-[32px] leading-tight tracking-[-0.5px] text-on-surface">
            How It’s Made &amp; Our Ingredients
          </h2>
          <p className="font-body text-[14px] md:text-[16px] text-on-surface-variant max-w-2xl">
            A few things Elena refuses to compromise on.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-5">
          {HIGHLIGHT_CARDS.map((card) => (
            <article
              key={card.id}
              className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 md:p-6 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                  <card.icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="font-mono text-[12px] font-medium text-outline">
                  {card.number}
                </span>
              </div>
              <h3 className="font-headline text-[17px] md:text-[18px] leading-snug text-on-surface">
                {card.title}
              </h3>
              <p className="font-body text-[13.5px] md:text-[14px] leading-[21px] text-on-surface-variant">
                {card.copy}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="rounded-2xl bg-primary text-on-primary p-6 md:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-[24px] md:text-[30px] leading-tight tracking-[-0.5px] text-balance">
            Ready to taste what comes out of Secret Sushi Kitchen?
          </h2>
          <p className="font-body text-[14px] md:text-[16px] text-on-primary/85">
            Tonight’s batch is rolled to order, across the bay from Gibraltar.
          </p>
        </div>
        <a
          href="/#menu"
          className="inline-flex self-start md:self-center items-center gap-2 rounded-[10px] bg-secondary text-on-secondary px-5 py-3 font-label text-[14px] font-semibold whitespace-nowrap hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-primary"
        >
          Explore the Menu
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </section>
    </main>
  );
}
