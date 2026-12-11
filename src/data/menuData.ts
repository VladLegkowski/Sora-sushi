import { CartItem, MenuItem, Order, PaymentMethodMeta } from '../types';

export const HERO_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrBpzAcM1oljYrAT9y_v8uF2HeYc_IZleYS3tM-sxqkw47EKU7iDDIZ70DWk_LYVBsY1Dyy6Rb5NEBAVDrlAUgGdpQmF-JQIUruiVCe1s6aSsZ4EUBuxlPVBOq6ERgNjtIyNy2Tcr6MNsso_8uR6EOmw6rcDkk4djBDDx69OacLisInhBQ8ZOTFKrSV1hDnudEFyyQnLUA5sgMHDT_JHhu1TWGsk9Die30O4lJn6exkuUxJMB4RdTHT0g1iEoer-';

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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrAVVPNOGkAuJMmnH8DYNjfRc5Cz2w_mSN1NM_BbhCa_N2PaV8gjy-0XSN64Gykb1pw-oC_KlTZVZn5UPvlOBjFpTQrGPtl3Jj5DNBKZXFQGdwqqOzmV59tj4dp89Gve6hcFKNDV2tNrcV9tINScxSUpgilWHcowfcRzBqFx5PLcIFyVJK01-FAG_4YjdXrAz0o290H--K5l1ro5J361Oq0g6i0t3nCLLSD8tS35PbQiMKK8KFylD_YL',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCu1uUefbTQB6FCZj0M58Qif4sSLr2jmybamH7ptIQeKmu3kvgKa0omEXDdfNx0SKofS_d433pPfSAKcKfDTERfnKhzx-qNuZgML8fsSE5E-C0cbyJLeCKhGeM37r6dRa8KsvCHONOWRWTIBHgW9c2A0xATsYc7vm1V1P5QkF3WRMoiDUj15ihqiqx5-ihAphOnl7nAEZzPMrzT34mAGqtl6bGEH3HpLYt7Gqw_RtXvjEQBI-sACg',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCsZ4nMjX_lXwDl3cqnqHRX2zqUEP20avrX48_d8pZtJUJJlb67wBWTr4tlwwQ1k8d1ydYjAYzQj30oHY7IOe-jd-ce9WGEQBJjnuZ0cH0UJ-GemThdRO_9vHR4Uf_sAyQEEvjwqAkpBJ5aIncWWQVZeK_ATVXnyqpc4PBGSMmlUSiNeuNnZnCynUEjJ2GejiML4epf9CPmhNM8pdbR7wkgOsRonItROVRmDpYU9XWo4j5kX9ct',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrBBbF7wDX4liEzpEU2I2d6TSIJ5qGvNKwF-NjUQJv0-RJt6CUK_Vz6NJC8efXs7bujdeSUAm9t0kqKakxVGT8HI_6ejbJrCfZ2KTSXh-OtPiaWtnU1WbKlhd3cmJUav30zER2ugnpqZfFi8TjasoK3PLQlf1JJpNrMhS92az6-3TyYub5QPHKCz3yVHvsvm0b8kWEzDvlrna_AF1TcMeWuNxLsvI0S4DRGELeON64KVmN_oqQ',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCeJDw8nVfm_RBqbOXGZaiKes09izUFNGkV6PbjWY1Suy2wc4BEBhQK7s9O1i75soN1FBKDrZTPhfkQ-1uxBE22bfz0g8Xch2TRKHOec6hFvTtvluaWJdzXQEHHBWmjccB-rfRceSEMbo66CBSXmAKNX2VWgIO-QaXFbsC-TSmJwQnKCQ4eROy5iDofyBe97Hcpf_pvC0fHTS18Ohxr2Prjqnr3owx2R7vxGxXcM37BId5DXA',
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
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrBH55P2qW7NrqSQ8SuODHQCAL7ouo5EAIQy2eyvzkOXirOj8c43vp4x6xPAY0vLL16OHn3SZnJzY3pjWkYWtO5ub8MbWdYaT7DFkzYlcUssTSfOFRk4mUvvZsxx_I7qIXGMwgY8-1amCiMBRr1d1IwL9gRHPjLyPV6daQIsICGbKhD2jRMXZAiRtpeWGL8WrhJjg8mXKsNv2cNlYYIv-kqYLDutgDzbuTGevpUo7GQV5vr1R-UmoZp4_vbnE7ksHBE',
  },
  {
    id: 'evening-combo',
    name: 'Sora Sushi Evening Combo',
    category: 'signature',
    categoryLabel: 'Signature Rolls & Combos',
    pieces: 12,
    description: '4 salmon maki, 4 tuna maki, 4 salmon & tuna nigiri with pickled ginger.',
    priceEur: 19.5,
    priceGbp: 16.8,
    imageUrl:
      'https://lh3.googleusercontent.com/aida/ALJJyrCaXT0ZGsUqIXHeskjokC8k0ClYgfw1KjXHsIkEgU7f3LHaE1sTYTvUuWAUqCWNzvwbLX1VxhNaQwH-rLL3ao10zFIvK31Lh7b8wx5K8jH5SYcIk0s726vo1D5gDyOLiQYOkhGS-F92wkZHJbX5dA2munlL9CGEJud7R7YsQrmTCszD62ED3bK645mi7-wxiV1Ztp6_iuVWW0qH3L_S_5aySdjUciEGHDqD31jRwEpj5fL7D3-lltj-2LkUsbcp',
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
    handle: '@sorasushi.gi',
  },
  {
    id: 'paypal',
    name: 'PayPal',
    subtitle: 'Friends & Family',
    transferTitle: 'Send PayPal Transfer To:',
    handle: 'orders@sorasushi.es',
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
    customerEmail: 'lucia.fernandez@example.es',
    address: 'Calle Real 42, La Línea',
    zone: 1,
    paymentMethod: 'bizum',
    itemsSummary: '1x Fresh Salmon Maki, 1x Sora Sushi Evening Combo',
    totalEur: 29.0,
    totalGbp: 24.94,
    currencyDisplay: 'EUR',
    status: 'pending',
    createdAt: '2026-12-11T19:14:00Z',
  },
  {
    id: 'ML-407',
    customerName: 'James Gomez',
    customerEmail: 'james.gomez@example.gi',
    address: 'Main Street 118, Gibraltar',
    zone: 2,
    paymentMethod: 'revolut',
    itemsSummary: '2x Spicy Salmon Dragon Roll, 1x Salmon & Tuna Nigiri Duo',
    totalEur: 38.5,
    totalGbp: 33.2,
    currencyDisplay: 'GBP',
    status: 'pending',
    createdAt: '2026-12-11T19:02:00Z',
  },
  {
    id: 'ML-406',
    customerName: 'Sofia Navarro',
    customerEmail: 'sofia.navarro@example.es',
    address: 'Paseo Marítimo 14, La Línea',
    zone: 1,
    paymentMethod: 'paypal',
    itemsSummary: '1x Cucumber Kappa Maki, 1x Tuna Tekka Maki, 1x Fresh Salmon Maki',
    totalEur: 26.5,
    totalGbp: 22.79,
    currencyDisplay: 'EUR',
    status: 'pending',
    createdAt: '2026-12-11T18:48:00Z',
  },
];

export const QUICK_STREETS = [
  { label: 'Calle Real, La Línea', full: 'Calle Real 42, La Línea' },
  { label: 'Main St, Gibraltar', full: 'Main Street 118, Gibraltar' },
  { label: 'Campamento (Outer)', full: 'Campamento, San Roque' },
];
