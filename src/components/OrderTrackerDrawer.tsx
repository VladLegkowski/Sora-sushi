import { useEffect, useRef, useState } from 'react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import {
  Check,
  ChefHat,
  CreditCard,
  Inbox,
  Loader2,
  MessageCircle,
  RefreshCw,
  Receipt,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { TrackedOrderSnapshot, TrackedOrderStatus } from '../types';
import { kitchenWhatsAppUrl } from '../utils/whatsapp';

interface OrderTrackerDrawerProps {
  open: boolean;
  onClose: () => void;
  tracked: TrackedOrderStatus | null;
  snapshot: TrackedOrderSnapshot | null;
  onRefresh: () => void;
  onClear: () => void;
  /** Returns whether the reference resolved to a real, trackable order. */
  onTrackOrder: (orderId: string) => Promise<boolean>;
}

interface TimelineStep {
  icon: typeof Inbox;
  label: string;
  description: string;
}

const TIMELINE_STEPS: readonly TimelineStep[] = [
  {
    icon: Inbox,
    label: 'Order Received',
    description: "Sent to Elena's kitchen in La Línea",
  },
  {
    icon: CreditCard,
    label: 'Payment Confirmed',
    description: 'Transfer verified',
  },
  {
    icon: ChefHat,
    label: 'Rolling Your Batch',
    description: 'Hand-rolled fresh to order',
  },
  {
    icon: Truck,
    label: 'Out for Delivery',
    description: 'On the way to your door',
  },
];

// Timeline derivation. Each step's state comes directly from the tracked
// order's facts (isPaid + status) — never from a shared index — so the drawer
// can never drift out of sync with the header pill or the admin panel.
// rejected is handled separately by the notice view.
function stepDone(
  stepNum: number,
  status: TrackedOrderStatus['status'],
  isPaid: boolean
): boolean {
  switch (stepNum) {
    case 1:
      // The status RPC resolved, so the order was received.
      return true;
    case 2:
      return isPaid;
    case 3:
      return status === 'out_for_delivery' || status === 'fulfilled';
    case 4:
      return status === 'fulfilled';
    default:
      return false;
  }
}

function stepActive(
  stepNum: number,
  status: TrackedOrderStatus['status'],
  isPaid: boolean
): boolean {
  switch (stepNum) {
    case 2:
      // Waiting on the transfer check until payment is verified.
      return !isPaid;
    case 3:
      // Payment verified and the kitchen is rolling (pending/accepted).
      return isPaid && (status === 'pending' || status === 'accepted');
    case 4:
      return status === 'out_for_delivery';
    default:
      return false;
  }
}

function zoneLabel(zone: TrackedOrderSnapshot['zone']): string {
  return zone === 2
    ? 'Zone 2 · Gibraltar, Alcaidesa & Sotogrande'
    : 'Zone 1 · La Línea (5 km)';
}

export function OrderTrackerDrawer({
  open,
  onClose,
  tracked,
  snapshot,
  onRefresh,
  onClear,
  onTrackOrder,
}: OrderTrackerDrawerProps) {
  const closed = !open;
  const [lookupOpen, setLookupOpen] = useState(false);
  const [manualRef, setManualRef] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupPending, setLookupPending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset transient lookup state each time the drawer opens.
  useEffect(() => {
    if (open) {
      setLookupOpen(tracked === null);
      setLookupError(null);
      setManualRef('');
    }
  }, [open, tracked === null]);

  useEffect(() => {
    if (open && lookupOpen) inputRef.current?.focus();
  }, [open, lookupOpen]);

  // Prevent the page behind the drawer from scrolling while it is open.
  useBodyScrollLock(open);

  // iOS Safari: reset the drawer body's scroll to the top whenever the drawer
  // opens or the tracked order changes, so the header is always reachable.
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) {
      bodyScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [open, tracked?.id ?? null]);

  useEffect(() => {
    if (closed) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [closed, onClose]);

  const validRef = /^ML-\d{6}$/.test(manualRef.trim().toUpperCase());

  const handleLookup = async () => {
    const id = manualRef.trim().toUpperCase();
    if (!/^ML-\d{6}$/.test(id) || lookupPending) return;
    setLookupPending(true);
    setLookupError(null);
    const found = await onTrackOrder(id);
    setLookupPending(false);
    if (found) {
      setManualRef('');
      setLookupOpen(false);
    } else {
      setLookupError('Order not found — double-check the reference and try again.');
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    onRefresh();
    // Tactile pulse even when the RPC resolves instantly.
    window.setTimeout(() => setRefreshing(false), 600);
  };

  const stopTracking = () => {
    onClear();
    onClose();
  };

  const isRejected = tracked?.status === 'rejected';
  const fulfilled = tracked?.status === 'fulfilled';
  const showLookupView = tracked === null || lookupOpen;
  const matchedSnapshot =
    snapshot !== null && tracked !== null && snapshot.id === tracked.id ? snapshot : null;

  const whatsappHref = tracked
    ? kitchenWhatsAppUrl(
        `Hi Elena! Quick question about my Secret Sushi Kitchen order #${tracked.id}.`
      )
    : null;

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end ${closed ? 'pointer-events-none' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Order status tracker"
      aria-hidden={closed || undefined}
      inert={closed}
    >
      <div
        className={`absolute inset-0 bg-deep-charcoal/60 touch-none transition-opacity duration-300 ease-out ${
          closed ? 'opacity-0' : 'opacity-100'
        }`}
        onClick={onClose}
      />

      <aside
        className={`relative z-10 w-full max-w-md bg-surface flex flex-col border-l border-outline-variant h-[100dvh] max-h-[100dvh] overflow-hidden shadow-xl transition-transform duration-300 ease-out ${
          closed ? 'translate-x-full' : 'translate-x-0'
        }`}
      >
        {/* Drawer Header — pinned; top padding keeps content below the notch */}
        <header className="shrink-0 z-20 bg-surface border-b border-outline-variant px-4 h-[calc(60px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-amber" aria-hidden="true" />
            <h2 className="font-headline text-[18px] leading-[24px] text-on-surface">
              Order Status
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order status"
            className="w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div
          ref={bodyScrollRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain"
        >
          {showLookupView ? (
            /* ---------- Lookup view ---------- */
            <div className="p-5 md:p-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <h3 className="font-headline text-[20px] leading-[26px] text-on-surface">
                Track an order
              </h3>
              <p className="font-body text-[13px] leading-[19px] text-on-surface-variant">
                Enter the reference from your checkout confirmation — it looks like{' '}
                <span className="font-mono text-on-surface">#ML-382244</span>.
              </p>
            </div>

            <div className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex flex-col gap-3">
              <label
                htmlFor="tracker-ref-input"
                className="font-label text-[12px] font-semibold text-on-surface-variant"
              >
                Order reference
              </label>
              <input
                ref={inputRef}
                id="tracker-ref-input"
                value={manualRef}
                onChange={(e) => {
                  setManualRef(e.target.value.toUpperCase());
                  if (lookupError) setLookupError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleLookup();
                }}
                placeholder="ML-XXXXXX"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={lookupError !== null || undefined}
                aria-describedby={lookupError ? 'tracker-lookup-error' : undefined}
                className={`w-full rounded-[10px] border bg-surface-container-low px-3 py-2.5 font-mono text-[14px] tracking-[1px] tabular-nums text-on-surface placeholder:text-on-surface-variant/50 outline-none transition-colors focus:border-amber ${
                  lookupError ? 'border-error' : 'border-outline-variant'
                }`}
              />
              {lookupError && (
                <p
                  id="tracker-lookup-error"
                  role="alert"
                  className="font-body text-[12px] leading-[17px] text-on-error-container"
                >
                  {lookupError}
                </p>
              )}
              <button
                type="button"
                onClick={() => void handleLookup()}
                disabled={!validRef || lookupPending}
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-secondary text-on-secondary px-4 py-2.5 font-label text-[13px] font-semibold disabled:opacity-40 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
              >
                {lookupPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="w-4 h-4" aria-hidden="true" />
                )}
                Find Order
              </button>
            </div>
          </div>
          ) : tracked === null ? null : isRejected ? (
            /* ---------- Rejected view ---------- */
            <div className="p-5 md:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[15px] font-medium tabular-nums text-on-surface">
                #{tracked.id}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label text-[11px] font-semibold">
                Could not be fulfilled
              </span>
            </div>

            <div className="rounded-xl bg-error-container border border-error/25 p-4 flex flex-col gap-2">
              <h3 className="font-headline text-[17px] leading-[23px] text-on-error-container">
                We can't make this one tonight
              </h3>
              <p className="font-body text-[13px] leading-[19px] text-on-error-container/90">
                Elena's kitchen could not fulfil order #{tracked.id} this evening. If you already
                sent a transfer, it will be refunded immediately — no need to chase anything.
              </p>
            </div>

            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-primary text-on-primary px-4 py-2.5 font-label text-[13px] font-semibold hover:opacity-90 transition-opacity"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Message Kitchen on WhatsApp
              </a>
            )}

            <button
              type="button"
              onClick={stopTracking}
              className="mt-1 font-label text-[12px] font-semibold text-on-surface-variant underline underline-offset-4 decoration-outline hover:text-on-surface transition-colors"
            >
              Stop tracking this order
            </button>
          </div>
          ) : (
            /* ---------- Active order view ---------- */
            <div className="p-5 md:p-6 flex flex-col gap-5">
            {/* Order ID + payment badge + refresh */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-[15px] font-medium tabular-nums text-on-surface">
                #{tracked.id}
              </span>
              <span
                className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold ${
                  tracked.isPaid
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                {tracked.isPaid ? 'Payment Verified ✓' : 'Awaiting Payment Check'}
              </span>
              <span className="ml-auto">
                <button
                  type="button"
                  onClick={handleRefresh}
                  aria-label="Refresh order status"
                  className={`w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors ${
                    refreshing ? 'opacity-60' : ''
                  }`}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </span>
            </div>

            {/* Vertical 4-step timeline */}
            <ol className="flex flex-col" aria-label="Order progress">
              {TIMELINE_STEPS.map((step, i) => {
                const stepNum = i + 1;
                const done = stepDone(stepNum, tracked.status, tracked.isPaid);
                const active = stepActive(stepNum, tracked.status, tracked.isPaid);
                const isLast = stepNum === TIMELINE_STEPS.length;
                return (
                  <li key={step.label} className="flex gap-3">
                    {/* Rail */}
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                          done
                            ? 'bg-primary border-primary text-on-primary'
                            : active
                              ? 'bg-surface-container-low border-amber text-amber shadow-[0_0_10px_rgba(229,169,60,0.35)]'
                              : 'bg-surface-container-low border-outline-variant text-on-surface-variant/60'
                        }`}
                      >
                        {done ? (
                          <Check className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <step.icon className="w-4 h-4" aria-hidden="true" />
                        )}
                      </div>
                      {!isLast && (
                        <div
                          className={`w-0.5 flex-1 min-h-[26px] my-0.5 ${
                            done ? 'bg-primary' : 'bg-outline-variant'
                          }`}
                        />
                      )}
                    </div>
                    {/* Copy */}
                    <div className={`pb-5 ${isLast ? 'pb-0' : ''}`}>
                      <p
                        className={`font-label text-[13px] font-semibold leading-[18px] ${
                          done || active ? 'text-on-surface' : 'text-on-surface-variant'
                        }`}
                      >
                        {fulfilled && stepNum === 4 ? 'Delivered' : step.label}
                      </p>
                      <p className="font-body text-[12px] leading-[17px] text-on-surface-variant mt-0.5">
                        {step.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Summary snapshot (only when this device placed the order) */}
            {matchedSnapshot && (
              <div className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="text-on-surface-variant">Delivery area</span>
                  <span className="font-medium text-on-surface">{zoneLabel(matchedSnapshot.zone)}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="text-on-surface-variant">Order total</span>
                  <span className="font-mono font-medium tabular-nums text-on-surface">
                    €{matchedSnapshot.totalEur.toFixed(2)}
                    <span className="text-on-surface-variant"> / £{matchedSnapshot.totalGbp.toFixed(2)}</span>
                  </span>
                </div>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center justify-center gap-2 rounded-[10px] border border-outline-variant bg-surface-container-low px-4 py-2 font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Message Kitchen on WhatsApp
                  </a>
                )}
              </div>
            )}

            <div className="flex flex-col items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setLookupOpen(true);
                  setLookupError(null);
                  setManualRef('');
                }}
                className="font-label text-[12px] font-semibold text-on-surface-variant underline underline-offset-4 decoration-outline hover:text-on-surface transition-colors"
              >
                Track another order
              </button>
              <button
                type="button"
                onClick={stopTracking}
                className="font-label text-[11px] text-on-surface-variant/70 hover:text-on-surface-variant transition-colors"
              >
                Stop tracking this order
              </button>
            </div>
          </div>
          )}
        </div>
      </aside>
    </div>
  );
}
