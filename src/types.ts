export type MenuCategory = 'all' | 'classic-maki' | 'nigiri' | 'signature';

export interface MenuItem {
  id: string;
  name: string;
  category: Exclude<MenuCategory, 'all'>;
  categoryLabel: string;
  pieces: number;
  description: string;
  priceEur: number;
  priceGbp: number;
  imageUrl: string;
}

export interface CartItem {
  itemId: string;
  name: string;
  pieces: number;
  priceEur: number;
  priceGbp: number;
  qty: number;
}

export type DeliveryZoneId = 1 | 2;

export interface DeliveryZoneInfo {
  id: DeliveryZoneId;
  name: string;
  radiusLabel: string;
  minEur: number;
  minGbp: number;
}

export type PaymentMethodId = 'bizum' | 'revolut' | 'paypal' | 'cash';

export interface PaymentMethodMeta {
  id: PaymentMethodId;
  name: string;
  subtitle: string;
  transferTitle?: string;
  handle?: string;
}

export type OrderStatus = 'pending' | 'verified';

export interface Order {
  id: string;
  customerName: string;
  customerPhone?: string;
  address: string;
  zone: DeliveryZoneId;
  paymentMethod: PaymentMethodId;
  itemsSummary: string;
  totalEur: number;
  totalGbp: number;
  currencyDisplay: 'EUR' | 'GBP';
  status: OrderStatus;
  createdAt: string;
}

export interface StoreSettings {
  isOpen: boolean;
  zone1MinEur: number;
  zone2MinGbp: number;
}
