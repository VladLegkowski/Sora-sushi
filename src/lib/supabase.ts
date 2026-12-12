import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DeliveryZoneId, Order, PaymentMethodId } from '../types';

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
  created_at: string;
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
    status: row.status === 'verified' ? 'verified' : 'pending',
    createdAt: row.created_at,
  };
}
