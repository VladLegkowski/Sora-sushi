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

// Kitchen's own WhatsApp number for customer-initiated chats (delivery
// questions, order issues). Single source of truth — update here if it changes.
export const KITCHEN_WHATSAPP_NUMBER = '+34 611 234 567';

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
