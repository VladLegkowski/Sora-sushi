import { useEffect, useRef, useState } from 'react';
import { TrackedOrderStatus } from '../types';

interface OrderTrackerBannerProps {
  tracked: TrackedOrderStatus;
  onRefresh: () => void;
  onClear: () => void;
  onTrackOrder: (orderId: string) => void;
}

const STEPS: readonly { label: string; alt?: string }[] = [
  { label: 'Received' },
  { label: 'Rolling Batch' },
  { label: 'Out for Delivery', alt: 'Delivered' },
];

// Map the order status to how far it has advanced through the 3-step bar.
// rejected is handled separately by the notice view.
function stepFor(status: TrackedOrderStatus['status']): number {
  switch (status) {
    case 'pending':
      return 1;
    case 'accepted':
      return 2;
    case 'out_for_delivery':
    case 'fulfilled':
      return 3;
    default:
      return 1;
  }
}

export function OrderTrackerBanner({
  tracked,
  onRefresh,
  onClear,
  onTrackOrder,
}: OrderTrackerBannerProps) {
  const [trackOpen, setTrackOpen] = useState(false);
  const [manualRef, setManualRef] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (trackOpen) inputRef.current?.focus();
  }, [trackOpen]);

  const isRejected = tracked.status === 'rejected';
  const fulfilled = tracked.status === 'fulfilled';
  const currentStep = stepFor(tracked.status);
  const canDismiss = fulfilled || isRejected;

  const handleRefresh = () => {
    setRefreshing(true);
    onRefresh();
    // Give the button a tactile pulse even when the RPC resolves instantly.
    window.setTimeout(() => setRefreshing(false), 600);
  };

  const handleManualSubmit = () => {
    const id = manualRef.trim().toUpperCase();
    if (!/^ML-\d{6}$/.test(id)) return;
    onTrackOrder(id);
    setTrackOpen(false);
    setManualRef('');
  };

  return (
    <section
      aria-label="Order status tracker"
      className="rounded-xl bg-surface-container-lowest border border-outline-variant px-4 py-3.5 flex flex-col gap-3"
    >
      {isRejected ? (
        <div className="flex items-start justify-between gap-3">
          <p className="font-body text-[13px] leading-[18px] text-error">
            {`Order #${tracked.id} could not be fulfilled tonight — any transfer will be refunded immediately.`}
          </p>
          <button
            type="button"
            onClick={onClear}
            aria-label="Dismiss order tracker"
            className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-error-container transition-colors"
          >
            ×
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[13px] font-medium tabular-nums text-primary">
              #{tracked.id}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-label text-[10px] font-semibold ${
                tracked.isPaid
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              {tracked.isPaid ? 'Payment Confirmed ✓' : 'Awaiting Payment Check'}
            </span>
            <span className="ml-auto flex items-center gap-1">
              <button
                type="button"
                onClick={handleRefresh}
                className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold text-primary border border-outline-variant hover:bg-primary-container/40 transition-colors ${
                  refreshing ? 'opacity-60' : ''
                }`}
              >
                Refresh
              </button>
              {canDismiss && (
                <button
                  type="button"
                  onClick={onClear}
                  aria-label="Dismiss order tracker"
                  className="w-6 h-6 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container transition-colors"
                >
                  ×
                </button>
              )}
            </span>
          </div>

          <ol className="flex items-start">
            {STEPS.map((step, i) => {
              const stepNum = i + 1;
              const done = stepNum < currentStep || (stepNum === currentStep && fulfilled);
              const active = stepNum === currentStep && !fulfilled;
              const label = fulfilled && stepNum === 3 ? (step.alt ?? step.label) : step.label;
              return (
                <li
                  key={step.label}
                  className={`flex items-start ${stepNum < STEPS.length ? 'flex-1' : ''}`}
                >
                  <div className="flex flex-col items-center gap-1 min-w-[52px]">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-label text-[10px] font-bold shrink-0 transition-colors ${
                        done
                          ? 'bg-primary text-on-primary'
                          : active
                            ? 'bg-primary-container text-on-primary-container ring-2 ring-primary/40'
                            : 'bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {done ? '✓' : stepNum}
                    </div>
                    <span
                      className={`font-label text-[9px] md:text-[10px] font-semibold text-center leading-tight ${
                        done || active ? 'text-on-surface' : 'text-on-surface-variant'
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                  {stepNum < STEPS.length && (
                    <div
                      className={`flex-1 h-1 rounded-full mt-3 mx-1 ${
                        stepNum < currentStep ? 'bg-primary' : 'bg-outline-variant/50'
                      }`}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTrackOpen((prev) => !prev)}
          className="font-label text-[11px] font-semibold text-on-surface-variant underline underline-offset-2 decoration-outline-variant hover:text-primary transition-colors"
        >
          {trackOpen ? 'Close' : 'Track Order'}
        </button>
        {trackOpen && (
          <span className="flex items-center gap-1.5 flex-1 max-w-[260px]">
            <input
              ref={inputRef}
              value={manualRef}
              onChange={(e) => setManualRef(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleManualSubmit();
              }}
              placeholder="ML-XXXXXX"
              aria-label="Order reference"
              className="flex-1 min-w-0 rounded-[8px] border border-outline-variant bg-surface px-2.5 py-1.5 font-mono text-[12px] tabular-nums outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={handleManualSubmit}
              disabled={!/^ML-\d{6}$/.test(manualRef.trim().toUpperCase())}
              className="rounded-[8px] bg-primary text-on-primary px-3 py-1.5 font-label text-[11px] font-semibold disabled:opacity-40 hover:opacity-90 transition-opacity"
            >
              Track
            </button>
          </span>
        )}
      </div>
    </section>
  );
}