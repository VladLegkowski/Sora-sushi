import { Order } from '../types';

export const PAYMENT_DISPLAY_LABEL: Record<Order['paymentMethod'], string> = {
  bizum: 'Bizum',
  revolut: 'Revolut',
  paypal: 'PayPal',
  cash: 'Cash',
};

export function orderTotalDisplay(order: Order): string {
  // EUR is the main currency; GBP stays secondary.
  return `€${order.totalEur.toFixed(2)} / £${order.totalGbp.toFixed(2)}`;
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 7) return null;
  const withCountry =
    digits.length === 9 && (digits.startsWith('6') || digits.startsWith('7'))
      ? `34${digits}`
      : digits;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(message)}`;
}

// Kitchen's own contact number for customer-initiated chats AND the payment
// handles shown at checkout. Single source of truth — set VITE_KITCHEN_PHONE
// in the environment (any format; digits are what matter) or update the
// fallback here if it changes.
const KITCHEN_PHONE_RAW =
  (import.meta.env.VITE_KITCHEN_PHONE as string | undefined)?.trim() ||
  '+34 611 234 567';

const KITCHEN_PHONE_DIGITS = KITCHEN_PHONE_RAW.replace(/\D/g, '');

export const KITCHEN_WHATSAPP_NUMBER = KITCHEN_PHONE_RAW;

// Human-readable display form for payment instructions (e.g. "+34 611 234 567").
// Spanish/E.164 11-digit numbers group as country + 3-3-3; anything else is
// shown as-is with a leading plus.
export const KITCHEN_PHONE_DISPLAY =
  KITCHEN_PHONE_DIGITS.length === 11
    ? `+${KITCHEN_PHONE_DIGITS.slice(0, 2)} ${KITCHEN_PHONE_DIGITS.slice(2, 5)} ${KITCHEN_PHONE_DIGITS.slice(5, 8)} ${KITCHEN_PHONE_DIGITS.slice(8)}`
    : KITCHEN_PHONE_RAW.startsWith('+')
      ? KITCHEN_PHONE_RAW
      : `+${KITCHEN_PHONE_RAW}`;

// Dedicated Bizum destination number for the checkout payment rows. Bizum has
// no universal deep link across Spanish banks, so customers copy this number
// into their banking app. Overridable per deployment via VITE_BIZUM_PHONE.
export const BIZUM_PHONE =
  (import.meta.env.VITE_BIZUM_PHONE as string | undefined)?.trim() ||
  '+34 622 469 378';

// Revolut revtag for the transfer payment method, without the leading @.
// Overridable per deployment via VITE_REVOLUT_HANDLE.
export const REVOLUT_HANDLE = import.meta.env.VITE_REVOLUT_HANDLE || 'vladimdqy';

// Pre-filled revolut.me payment link: opens the Revolut app/web with the
// amount (in minor units), currency, and the order reference as the note.
export function buildRevolutPayUrl(
  amount: number,
  currency: 'EUR' | 'GBP',
  orderRef: string
): string {
  const handle = REVOLUT_HANDLE.replace(/^@/, '');
  const amountInCents = Math.round(amount * 100);
  const cleanRef = orderRef.replace(/^#/, '');
  const params = new URLSearchParams({
    currency,
    amount: String(amountInCents),
    note: cleanRef,
  });
  return `https://revolut.me/${handle}?${params.toString()}`;
}

// PayPal.Me revtag and notification email for the PayPal transfer method.
// Overridable per deployment via VITE_PAYPAL_HANDLE / VITE_PAYPAL_EMAIL.
export const PAYPAL_HANDLE =
  (import.meta.env.VITE_PAYPAL_HANDLE as string | undefined)?.trim() ||
  'secretsushikitchen';
export const PAYPAL_EMAIL =
  (import.meta.env.VITE_PAYPAL_EMAIL as string | undefined)?.trim() ||
  'orders@secretsushikitchen.es';

// PayPal.Me accepts EUR only here — build a pre-filled paypal.me link that
// opens PayPal with the amount already set (no note support on paypal.me,
// so the order reference must be copied from the rows below).
export function buildPayPalMeUrl(amountEur: number): string {
  const handle = PAYPAL_HANDLE.replace(/^@/, '');
  return `https://www.paypal.me/${handle}/${amountEur.toFixed(2)}EUR`;
}

export function kitchenWhatsAppUrl(message: string): string | null {
  return buildWhatsAppUrl(KITCHEN_WHATSAPP_NUMBER, message);
}

export function buildAcceptanceMessage(order: Order): string {
  const totalDisplay = orderTotalDisplay(order);
  const paymentLabel = PAYMENT_DISPLAY_LABEL[order.paymentMethod];
  const paymentNote = order.isPaid
    ? 'Your payment is confirmed — all set!'
    : order.paymentMethod === 'cash'
      ? `Total due on delivery: ${totalDisplay}.`
      : `When you get a moment, please send your ${paymentLabel} transfer of ${totalDisplay} with ref #${order.id} — we'll confirm it right away!`;
  return `Hi ${order.customerName}! Your Secret Sushi Kitchen order #${order.id} (${order.itemsSummary}) is accepted — Elena is starting to roll your fresh batch right now. ${paymentNote}`;
}

export function buildPaymentReceivedMessage(order: Order): string {
  return `Payment received for order #${order.id}! Our kitchen is rolling your fresh sushi right now — thank you!`;
}

export function buildOutForDeliveryMessage(order: Order): string {
  return `Great news ${order.customerName}! Your fresh batch from Secret Sushi Kitchen (order #${order.id}) is packed and on its way to ${order.address} right now. See you very soon — enjoy!`;
}

export function buildRejectionMessage(order: Order): string {
  return `Hi ${order.customerName}, unfortunately we cannot fulfill your Secret Sushi Kitchen order #${order.id} tonight. If you already transferred payment, we will refund it right away — sorry for the inconvenience, and we hope to see you another night.`;
}

export const INSTAGRAM_HANDLE = '@secretsushikitchen';

export const INSTAGRAM_TAGS =
  '#SecretSushiKitchen #SushiLovers #FreshSushi #LaLinea #GibraltarFood #SushiNight #SecretSushiNight';

export function buildFulfilledMessage(order: Order): string {
  return `Thank you so much for ordering from Secret Sushi Kitchen, ${order.customerName}! We hope you love your fresh batch. If you enjoyed it, share a photo on Instagram and tag us ${INSTAGRAM_HANDLE} — we'd love to see it! ${INSTAGRAM_TAGS} See you next time!`;
}
