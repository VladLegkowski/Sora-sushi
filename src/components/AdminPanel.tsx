import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Order, StoreSettings } from '../types';

interface AdminPanelProps {
  settings: StoreSettings;
  orders: Order[];
  onToggleStoreOpen: () => void;
  onUpdateSettings: (next: Partial<StoreSettings>) => void;
  onVerifyOrder: (orderId: string) => void;
  onExitKitchen: () => void;
}

const PAYMENT_DISPLAY_LABEL: Record<Order['paymentMethod'], string> = {
  bizum: 'Bizum',
  revolut: 'Revolut',
  paypal: 'PayPal',
  cash: 'Cash',
};

export function AdminPanel({
  settings,
  orders,
  onToggleStoreOpen,
  onUpdateSettings,
  onVerifyOrder,
  onExitKitchen,
}: AdminPanelProps) {
  const [zone1Input, setZone1Input] = useState(String(settings.zone1MinEur));
  const [zone2Input, setZone2Input] = useState(String(settings.zone2MinGbp));
  const [savedNotice, setSavedNotice] = useState(false);
  const [emailToast, setEmailToast] = useState<string | null>(null);

  useEffect(() => {
    setZone1Input(String(settings.zone1MinEur));
    setZone2Input(String(settings.zone2MinGbp));
  }, [settings.zone1MinEur, settings.zone2MinGbp]);

  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  const handleSaveZoneRules = (e: React.FormEvent) => {
    e.preventDefault();
    const z1 = Math.max(1, Number(zone1Input) || 25);
    const z2 = Math.max(1, Number(zone2Input) || 30);
    onUpdateSettings({ zone1MinEur: z1, zone2MinGbp: z2 });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleVerify = (order: Order) => {
    onVerifyOrder(order.id);
    setEmailToast(
      `Acceptance sent to ${order.customerPhone || order.customerName} for #${order.id}`
    );
    window.setTimeout(() => setEmailToast(null), 3500);
  };

  return (
    <div className="max-w-xl w-full mx-auto px-4 py-6 flex flex-col gap-8">
      {/* Sub-header matching Stitch Admin Control Panel */}
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-outline-variant">
        <div>
          <h1 className="font-headline text-[22px] leading-[28px] text-on-surface">
            Owner Control Panel
          </h1>
          <p className="font-body text-[13px] text-on-surface-variant">
            Manage tonight&apos;s batch availability, zone minimums, and incoming transfers
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-mono text-[12px] font-medium text-on-surface whitespace-nowrap">
            {settings.isOpen ? 'Kitchen Live' : 'Batch Paused'}
          </span>
          <button
            type="button"
            onClick={onExitKitchen}
            className="rounded-[8px] border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors whitespace-nowrap"
          >
            Back to Storefront
          </button>
        </div>
      </div>

      {/* 1. Massive Master Store Toggle */}
      <section aria-labelledby="master-toggle-heading">
        <div
          className={`rounded-2xl border p-5 flex items-center justify-between gap-4 transition-colors duration-150 ${
            settings.isOpen
              ? 'bg-success-container border-primary/30'
              : 'bg-error-container border-error/30'
          }`}
        >
          <div className="flex flex-col gap-1">
            <span
              className={`font-label text-[11px] font-semibold uppercase tracking-wider ${
                settings.isOpen ? 'text-on-success-container' : 'text-on-error-container'
              }`}
            >
              Master Store Toggle
            </span>
            <h2
              id="master-toggle-heading"
              className={`font-headline text-[22px] leading-[28px] ${
                settings.isOpen ? 'text-on-success-container' : 'text-on-error-container'
              }`}
            >
              {settings.isOpen ? 'Open for Orders' : 'Orders Paused'}
            </h2>
            <p
              className={`font-body text-[13px] ${
                settings.isOpen ? 'text-on-success-container' : 'text-on-error-container'
              }`}
            >
              {settings.isOpen
                ? "Storefront shows: Open for Tonight's Batch"
                : 'Storefront shows: Sold Out - Back Tomorrow'}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.isOpen}
            aria-label="Master Store Toggle Open or Pause Orders"
            onClick={onToggleStoreOpen}
            className={`relative inline-flex h-10 w-[72px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary ${
              settings.isOpen ? 'bg-primary' : 'bg-error'
            }`}
          >
            <span
              className={`inline-block h-8 w-8 rounded-full transition-transform duration-150 ${
                settings.isOpen
                  ? 'translate-x-8 bg-on-primary'
                  : 'translate-x-0 bg-on-error'
              }`}
            />
          </button>
        </div>
      </section>

      {/* 2. Editable Zone 1 & Zone 2 Minimum Order Amounts */}
      <section className="flex flex-col gap-3" aria-labelledby="zone-settings-heading">
        <div className="flex items-baseline justify-between">
          <h2
            id="zone-settings-heading"
            className="font-headline text-[18px] leading-[24px] text-on-surface"
          >
            Zone Minimums
          </h2>
          {savedNotice && (
            <span className="font-label text-[12px] font-semibold text-primary">
              Saved
            </span>
          )}
        </div>

        <form
          onSubmit={handleSaveZoneRules}
          className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-on-surface">
                Zone 1: La Línea (€)
              </span>
              <input
                type="number"
                min={1}
                step={1}
                value={zone1Input}
                onChange={(e) => setZone1Input(e.target.value)}
                className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2 font-mono text-[14px] font-medium text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-on-surface">
                Zone 2: Gibraltar (£)
              </span>
              <input
                type="number"
                min={1}
                step={1}
                value={zone2Input}
                onChange={(e) => setZone2Input(e.target.value)}
                className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2 font-mono text-[14px] font-medium text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </label>
          </div>

          <button
            type="submit"
            className="self-start px-4 py-2 rounded-[8px] bg-surface-container-low border border-outline-variant font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors"
          >
            Update Minimums
          </button>
        </form>
      </section>

      {/* 3. Incoming Orders List */}
      <section className="flex flex-col gap-3" aria-labelledby="orders-heading">
        <div className="flex items-baseline justify-between">
          <h2
            id="orders-heading"
            className="font-headline text-[18px] leading-[24px] text-on-surface"
          >
            Incoming Orders
          </h2>
          <span className="font-mono text-[12px] font-medium text-on-surface-variant tabular-nums">
            {pendingCount} pending
          </span>
        </div>

        {emailToast && (
          <div className="rounded-xl bg-success-container border border-primary/25 px-3.5 py-2.5 flex items-center gap-2 text-on-success-container font-body text-[13px]">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{emailToast}</span>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {orders.map((order) => {
            const isVerified = order.status === 'verified';
            const totalDisplay =
              order.currencyDisplay === 'GBP'
                ? `£${order.totalGbp.toFixed(2)}`
                : `€${order.totalEur.toFixed(2)}`;

            return (
              <article
                key={order.id}
                className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex flex-col gap-3"
              >
                <header className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] font-medium text-primary">
                        #{order.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold ${
                          order.paymentMethod === 'bizum'
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-surface-container-low text-on-surface'
                        }`}
                      >
                        {PAYMENT_DISPLAY_LABEL[order.paymentMethod]}
                      </span>
                    </div>
                    <h3 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface mt-1">
                      {order.customerName}
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      {order.address} · Zone {order.zone}
                    </p>
                  </div>

                  <span className="font-mono text-[14px] font-medium text-on-surface tabular-nums shrink-0">
                    {totalDisplay}
                  </span>
                </header>

                <p className="font-body text-[13px] text-on-surface-variant">
                  {order.itemsSummary}
                </p>

                <footer>
                  <button
                    type="button"
                    disabled={isVerified}
                    onClick={() => handleVerify(order)}
                    className={`w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold transition-all duration-150 ${
                      isVerified
                        ? 'bg-success-container text-on-success-container cursor-default'
                        : 'bg-primary text-on-primary hover:opacity-90 active:scale-[0.99]'
                    }`}
                  >
                    {isVerified
                      ? 'Accepted & Email Sent'
                      : 'Payment Verified → Send Acceptance Email'}
                  </button>
                </footer>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
