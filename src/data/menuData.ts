import { CartItem, MenuItem, Order, PaymentMethodMeta } from '../types';
import { KITCHEN_PHONE_DISPLAY } from '../utils/whatsapp';

export const HERO_IMAGE_URL = '/src/assets/images/hero-artisan-sushi.jpeg';

export const HERO_ANIMATION_URL = '/src/assets/media/hero-kitchen-animation.gif';

export const AMBIENCE_TRACKS = [
  '/src/assets/media/lukrembo-donut.mp3',
  '/src/assets/media/lukrembo-rose.mp3',
  '/src/assets/media/lukrembo-bread.mp3',
];

export const AMBIENCE_VOLUME = 0.15;

export const EUR_TO_GBP = 0.86;

// Menu item images ship with the project (same pattern as HERO_IMAGE_URL)
// instead of being served from the database.
const ITEM_IMAGES: Record<string, string> = {
  'kappa-maki': '/src/assets/images/cucumber-kappa-maki.jpg',
  'avocado-maki': '/src/assets/images/avocado-sesame-maki.jpg',
  'salmon-maki': '/src/assets/images/fresh-salmon-maki.jpg',
  'tuna-tekka-maki': '/src/assets/images/tuna-tekka-maki.jpg',
  'nigiri-duo': '/src/assets/images/salmon-tuna-nigiri-duo.jpg',
  'dragon-roll': '/src/assets/images/spicy-salmon-dragon-roll.jpg',
  'evening-combo': '/src/assets/images/sora-sushi-evening-combo.jpg',
};

export function projectImageForItem(id: string): string {
  return ITEM_IMAGES[id] ?? '';
}

export const MENU_ITEMS: MenuItem[] = [
  {
    id: 'kappa-maki',
    name: 'Cucumber Kappa Maki',
    category: 'classic-maki',
    categoryLabel: 'Classic Maki',
    pieces: 6,
    description: 'Crisp Persian cucumber, seasoned koshihikari rice, toasted nori.',
    priceEur: 6.5,
    priceGbp: 5.6,
    isAvailable: true,
    sortOrder: 1,
    imageUrl: projectImageForItem('kappa-maki'),
  },
  {
    id: 'avocado-maki',
    name: 'Avocado Sesame Maki',
    category: 'classic-maki',
    categoryLabel: 'Classic Maki',
    pieces: 6,
    description: 'Creamy Andalusian avocado, white sesame, subtle yuzu rice vinegar.',
    priceEur: 7.0,
    priceGbp: 6.0,
    isAvailable: true,
    sortOrder: 2,
    imageUrl: projectImageForItem('avocado-maki'),
  },
  {
    id: 'salmon-maki',
    name: 'Fresh Salmon Maki',
    category: 'classic-maki',
    categoryLabel: 'Classic Maki',
    pieces: 8,
    description: 'Sashimi-grade Norwegian salmon, fresh wasabi, roasted Ariake nori.',
    priceEur: 9.5,
    priceGbp: 8.2,
    isAvailable: true,
    sortOrder: 3,
    imageUrl: projectImageForItem('salmon-maki'),
  },
  {
    id: 'tuna-tekka-maki',
    name: 'Tuna Tekka Maki',
    category: 'classic-maki',
    categoryLabel: 'Classic Maki',
    pieces: 8,
    description: 'Wild-caught Strait tuna, chive oil, warm seasoned sushi rice.',
    priceEur: 10.5,
    priceGbp: 9.0,
    isAvailable: true,
    sortOrder: 4,
    imageUrl: projectImageForItem('tuna-tekka-maki'),
  },
  {
    id: 'nigiri-duo',
    name: 'Salmon & Tuna Nigiri Duo',
    category: 'nigiri',
    categoryLabel: 'Nigiri',
    pieces: 4,
    description: 'Two salmon & two Strait tuna nigiri brushed with aged nikiri soy.',
    priceEur: 11.5,
    priceGbp: 9.9,
    isAvailable: true,
    sortOrder: 5,
    imageUrl: projectImageForItem('nigiri-duo'),
  },
  {
    id: 'dragon-roll',
    name: 'Spicy Salmon Dragon Roll',
    category: 'signature',
    categoryLabel: 'Signature Rolls & Combos',
    pieces: 8,
    description: 'Torched salmon, avocado, cucumber crunch, togarashi chili mayo.',
    priceEur: 13.5,
    priceGbp: 11.6,
    isAvailable: true,
    sortOrder: 6,
    imageUrl: projectImageForItem('dragon-roll'),
  },
  {
    id: 'evening-combo',
    name: 'Secret Kitchen Evening Combo',
    category: 'signature',
    categoryLabel: 'Signature Rolls & Combos',
    pieces: 12,
    description: '4 salmon maki, 4 tuna maki, 4 salmon & tuna nigiri with pickled ginger.',
    priceEur: 19.5,
    priceGbp: 16.8,
    isAvailable: true,
    sortOrder: 7,
    imageUrl: projectImageForItem('evening-combo'),
  },
];

export const INITIAL_CART_ITEMS: CartItem[] = [
  {
    itemId: 'salmon-maki',
    name: 'Fresh Salmon Maki',
    pieces: 8,
    priceEur: 9.5,
    priceGbp: 8.2,
    qty: 1,
  },
  {
    itemId: 'nigiri-duo',
    name: 'Salmon & Tuna Nigiri Duo',
    pieces: 4,
    priceEur: 11.5,
    priceGbp: 9.9,
    qty: 1,
  },
];

export const PAYMENT_METHODS: PaymentMethodMeta[] = [
  {
    id: 'bizum',
    name: 'Bizum',
    subtitle: 'Instant ES',
    transferTitle: 'Send Bizum Transfer To:',
    handle: KITCHEN_PHONE_DISPLAY,
  },
  {
    id: 'revolut',
    name: 'Revolut',
    subtitle: 'EUR / GBP',
    transferTitle: 'Send Revolut Transfer To:',
    handle: '@secretsushi.gi',
  },
  {
    id: 'paypal',
    name: 'PayPal',
    subtitle: 'Friends & Family',
    transferTitle: 'Send PayPal Transfer To:',
    handle: 'orders@secretsushikitchen.es',
  },
  {
    id: 'cash',
    name: 'Cash',
    subtitle: 'On Delivery',
  },
];

export const INITIAL_ORDERS: Order[] = [
  {
    id: 'ML-408',
    customerName: 'Lucía Fernández',
    customerPhone: '+34 611 234 567',
    address: 'La Línea',
    zone: 1,
    paymentMethod: 'bizum',
    itemsSummary: '1x Fresh Salmon Maki, 1x Secret Kitchen Evening Combo',
    totalEur: 29.0,
    totalGbp: 24.94,
    currencyDisplay: 'EUR',
    status: 'pending',
    isPaid: false,
    createdAt: '2026-12-11T19:14:00Z',
  },
  {
    id: 'ML-407',
    customerName: 'James Gomez',
    customerPhone: '+350 540 123456',
    address: 'Gibraltar',
    zone: 2,
    paymentMethod: 'revolut',
    itemsSummary: '2x Spicy Salmon Dragon Roll, 1x Salmon & Tuna Nigiri Duo',
    totalEur: 38.5,
    totalGbp: 33.2,
    currencyDisplay: 'GBP',
    status: 'pending',
    isPaid: false,
    createdAt: '2026-12-11T19:02:00Z',
  },
  {
    id: 'ML-406',
    customerName: 'Sofia Navarro',
    customerPhone: '+34 622 987 654',
    address: 'Paseo Marítimo 14, La Línea',
    zone: 1,
    paymentMethod: 'paypal',
    itemsSummary: '1x Cucumber Kappa Maki, 1x Tuna Tekka Maki, 1x Fresh Salmon Maki',
    totalEur: 26.5,
    totalGbp: 22.79,
    currencyDisplay: 'EUR',
    status: 'pending',
    isPaid: false,
    createdAt: '2026-12-11T18:48:00Z',
  },
];

export const DELIVERY_TOWNS = [
  {
    id: 'la-linea',
    label: 'La Línea',
    full: 'La Línea',
    zone: 1,
    postcodes: ['11300', '11315'],
  },
  {
    id: 'gibraltar',
    label: 'Gibraltar',
    full: 'Gibraltar',
    zone: 2,
    postcodes: ['GX11 1AA'],
  },
  {
    id: 'san-roque',
    label: 'San Roque',
    full: 'San Roque, Cádiz',
    zone: 2,
    postcodes: ['11316', '11360'],
  },
  {
    id: 'alcaidesa',
    label: 'Alcaidesa / San Roque Club',
    full: 'La Alcaidesa, San Roque Club',
    zone: 2,
    postcodes: ['11313', '11314'],
  },
  {
    id: 'sotogrande',
    label: 'Sotogrande',
    full: 'Paseo del Parque, Sotogrande',
    zone: 2,
    postcodes: ['11310'],
  },
] as const;
