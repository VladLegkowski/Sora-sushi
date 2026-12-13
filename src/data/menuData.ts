import { CartItem, MenuItem, Order, PaymentMethodMeta } from '../types';

export const HERO_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCiX70rSMQHlH8dAm9ycMN48YTiAp_eKN81av-ibqsDod0HeTXze7XHeT9bpLTAKXEmlUhHmRek-OKDI0KYyK2Eo0imQ2UiQ_RR48jch2efj2r8GMeqL35IEU2owC_5FSdlnlMWg0PMiJ1xkPMxBqk3WR4M59BSW9C6d5wLmX7_qlpjdi9vc-Cey2pJffhNGkxe5El0H3vhKikpePVvsDsfX_6UmDY6aCb_K-TDuWkY_xQZW3h2tfEHDci7E21t';

export const EUR_TO_GBP = 0.86;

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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrBOpdy3F-KOg67HaucNqqO46cZSn2IqY0VR8efh5DbG96fhHCkfE8jmoSMqmTIKpBhf3ogh-3oNRFYxNJHXxeisdLzaBoS_yB1rjSrWwku4lOWb4IGRhpGKTJR2pabifLGaz-MOuc86eVDDg8Na9uhXsL8X7sYHrls54CPNOwnQuu_Mkg_CZwmpVkYKZamsM8mN3YXeW0uwwAy6J1VON2kZuUMXG_KyE4XAAg7ojxGK6c6Q1zyoX9jQ',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCsWVAadxzWbEy235VFWdF699joKjX0lf4tViAyyUuaarB25kASCgDvzywV47A9eLeB4q7fZDOyMKUo4dlON24Ntqh_LKFqB6GFRBfjk9sa0jnsa9PmgkyvqujXCf9vEu0oGKH-eTzfmqz70SRSBBnZZCR0rV_FLj7JdwGbHjoyPbyt9VSTUh6hHJvMbSEQBQTATIWLDyfCL-aVeFGv-Fk4f3IFWWQ1RrEbKnsvUWFLsPXmcanbMQ',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrAE5J8fijU3mDrmHgXILiBd-1RGy94eK-fIPG_tUnpff6KAV6ipHhkrtKUcGFbWR-wTjw8Rx4HgVLGIOom61h57K7KqCbcTJa8rhYnUj0dwdNVR_2rf7NBHpMzkjSJEX1YTwcKDulKTd-zG_6r69cj-5cBBvGJF3oaewsJQmKffsxKbO9LZLG8RvN5cFwXlZyio1W9Fplm35L6nv4KgwkgI-6Quqp9VruHpr0q87tVN-W09k9Eg',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrDL6XHf9-sooXIsVL44tbyszWXgaQCJa3ZyHDPLa7DZ5SXZQPtaIEspzwZYxH26PZqA7k1FUNjSksY2Qovp8KczwMDyoDAzCCovpS9ssTnEePAZlbBaIBi8KO7vc3A2_JgEInzNI6sJ-joL9DLyrDanajkCGOVzXa26dEio2HEU_O9AW-E9tIyL_N4r1bfi5H0x3jpPQYXuC4xFSUjRj8RWpNKuNzlX30Ke3qKBfhlcaIhxCQ',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCmHHGHvMTNIwDsY7np9ejfXJHPpww82kLVvLAN6WX9ZVSi27AUeD4kdL2BKsuhhoGtgxDcZoDCom8AuPRlCiU_VbG7viSYGWzDD7idR-36EnKj_8tZ5YynFN8IvzkNvGppWEqAgz1AqcXnic6IX6Ejd0Rnq_xxrIQfNKDuy51-NgwLSNSWo0Gm1m0wqKuC4aRugCc1k50O8DOSCbHf9zR9ml_kAvs1PTDbkuhE8UnBeOcpWA',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCRqZcKyYvtPEuY0Gs9K2RZV5XpWw8mEggKOHxEK_WQzgQGuuBVV-E3mlYAK4LAGylbI3L1i-xyURs4gBWlT63DT7KWpSQ9M0NCyWCS_hklUOy1QRjdoXbYAtr6Sk73xR0W8Qr0z5bVy4Sj6I3g-qVlAlMq0bzi42D-3PNDDe7hL98KGlUeLxKWWN3Mfbb9VIF9gdrGSfbzsVmI8o8_oZd_tTH49PP569UzJSICduVUIeOHEiHbGfu3OXvrLfRimSc',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCub9NLx4uXrQStftX-nZlKxRi0StlJDBla7tHVGr99W_k9Qm-vd-y7zE-kX2o2A2nDlthJ3tcY44l7bNXoG9UuGcc4fzNxUl-K4qQM46bnJqu_FJpJKBvMorrNooMfC0OCzhqy-PnFThdaCreaEHe9pTWFE7Eh7Yt7AXKzBUTTTivSTkQM1q14o1COUi3v0Q4xCPw1k1H6ptVXTfJoC7a10ibaAD8IdKl_2Lo7eoiQXaL-rYqI5IuSF1G8lAN4',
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
    handle: '+34 612 489 301',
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
