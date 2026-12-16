import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  DeliveryZoneId,
  EventInquiry,
  EventInquiryStatus,
  MenuCategory,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethodId,
} from '../types';
import { projectImageForItem } from '../data/menuData';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, anonKey as string)
  : null;

export interface DbOrderRow {
  id: string;
  customer_name: string;
  customer_email: string | null;
  address: string;
  zone: number;
  payment_method: string;
  items_summary: string;
  total_eur: number;
  total_gbp: number;
  currency_display: string;
  status: string;
  is_paid: boolean;
  created_at: string;
}

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'accepted',
  'out_for_delivery',
  'fulfilled',
  'rejected',
];

function normalizeOrderStatus(raw: string): OrderStatus {
  // Legacy 'verified' orders were completed orders — archive as fulfilled.
  if (raw === 'verified') return 'fulfilled';
  return (ORDER_STATUSES as string[]).includes(raw)
    ? (raw as OrderStatus)
    : 'pending';
}

export function rowToOrder(row: DbOrderRow): Order {
  return {
    id: row.id,
    customerName: row.customer_name,
    // The provisioned table stores the customer contact in customer_email;
    // the storefront collects a mobile phone number into that column.
    customerPhone: row.customer_email ?? undefined,
    address: row.address,
    zone: row.zone as DeliveryZoneId,
    paymentMethod: row.payment_method as PaymentMethodId,
    itemsSummary: row.items_summary,
    totalEur: Number(row.total_eur),
    totalGbp: Number(row.total_gbp),
    currencyDisplay: row.currency_display === 'GBP' ? 'GBP' : 'EUR',
    status: normalizeOrderStatus(row.status),
    isPaid: row.is_paid === true,
    createdAt: row.created_at,
  };
}

export interface DbMenuItemRow {
  id: string;
  name: string;
  category: string;
  pieces: number;
  description: string | null;
  price_eur: number;
  price_gbp: number;
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
}

function categoryLabelFor(category: string): string {
  if (category === 'nigiri') return 'Nigiri';
  if (category === 'signature') return 'Signature Rolls & Combos';
  return 'Classic Maki';
}

export function rowToMenuItem(row: DbMenuItemRow): MenuItem {
  return {
    id: row.id,
    name: row.name,
    category: (['classic-maki', 'nigiri', 'signature'].includes(row.category)
      ? row.category
      : 'classic-maki') as Exclude<MenuCategory, 'all'>,
    categoryLabel: categoryLabelFor(row.category),
    pieces: Number(row.pieces) || 0,
    description: row.description ?? '',
    priceEur: Number(row.price_eur),
    priceGbp: Number(row.price_gbp),
    // Images come from project assets, not the database (same as the hero).
    imageUrl: projectImageForItem(row.id),
    isAvailable: row.is_available !== false,
    sortOrder: Number(row.sort_order) || 0,
  };
}

export interface DbEventInquiryRow {
  id: string;
  full_name: string;
  contact: string;
  event_date: string;
  guests: string;
  experience_type: string;
  notes: string | null;
  status: string;
  created_at: string;
}

const EVENT_STATUSES: EventInquiryStatus[] = [
  'new',
  'replied',
  'booked',
  'archived',
];

export function rowToEventInquiry(row: DbEventInquiryRow): EventInquiry {
  return {
    id: row.id,
    fullName: row.full_name,
    contact: row.contact,
    eventDate: row.event_date,
    guests: row.guests,
    experienceType: row.experience_type,
    notes: row.notes ?? '',
    // Unknown/garbage statuses archive silently instead of crashing the tab.
    status: (EVENT_STATUSES as string[]).includes(row.status)
      ? (row.status as EventInquiryStatus)
      : 'archived',
    createdAt: row.created_at,
  };
}
