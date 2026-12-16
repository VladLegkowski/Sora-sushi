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
  isAvailable: boolean;
  sortOrder: number;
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

export type DeliveryTownId =
  | 'la-linea'
  | 'gibraltar'
  | 'san-roque'
  | 'alcaidesa'
  | 'sotogrande';

export interface DeliveryTownInfo {
  id: DeliveryTownId;
  label: string;
  full: string;
  zone: DeliveryZoneId;
  /** Postcodes served in this town — single source of truth for validation. */
  postcodes: readonly string[];
}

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

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'out_for_delivery'
  | 'fulfilled'
  | 'rejected';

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
  isPaid: boolean;
  createdAt: string;
}

export interface TrackedOrderStatus {
  id: string;
  status: OrderStatus;
  isPaid: boolean;
  createdAt: string;
}

// Client-only snapshot of the last order placed on this device. The
// get_order_status RPC returns no totals/zone, so the tracker drawer reads
// these from local storage when the tracked id matches.
export interface TrackedOrderSnapshot {
  id: string;
  zone: DeliveryZoneId;
  currencyDisplay: 'EUR' | 'GBP';
  totalEur: number;
  totalGbp: number;
  createdAt: string;
}

export interface StoreSettings {
  isOpen: boolean;
  zone1MinEur: number;
  zone2MinGbp: number;
  pausedTowns: DeliveryTownId[];
}

export type EventInquiryStatus = 'new' | 'replied' | 'booked' | 'archived';

export interface EventInquiry {
  id: string;
  fullName: string;
  /** Email address, or WhatsApp number including its dial code. */
  contact: string;
  /** Event date as ISO yyyy-mm-dd. */
  eventDate: string;
  guests: string;
  experienceType: string;
  notes: string;
  status: EventInquiryStatus;
  createdAt: string;
}

export interface EventInquiryDraft {
  fullName: string;
  contact: string;
  eventDate: string;
  guests: string;
  experienceType: string;
  notes: string;
}
