import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  EventInquiry,
  EventInquiryStatus,
  MenuCategory,
  MenuItem,
  Order,
  OrderStatus,
  StoreSettings,
} from '../types';
import { DELIVERY_TOWNS } from '../data/menuData';
import { extractAddressAndPin } from '../utils/geocoding';
import {
  PAYMENT_DISPLAY_LABEL,
  buildAcceptanceMessage,
  buildFulfilledMessage,
  buildOutForDeliveryMessage,
  buildPaymentReceivedMessage,
  buildRejectionMessage,
  buildWhatsAppUrl,
  orderTotalDisplay,
} from '../utils/whatsapp';
import { installAudioUnlockListeners, playNewOrderChime, unlockAudioContext } from '../utils/notificationSound';
import {
  getPushState,
  registerServiceWorker,
  subscribeToPush,
  type PushState,
} from '../lib/push';

interface AdminPanelProps {
  settings: StoreSettings;
  /** True once the real settings row has loaded — gates the Master Store
   * Toggle so the default `isOpen` value never flashes before it arrives. */
  settingsLoaded: boolean;
  orders: Order[];
  eventInquiries: EventInquiry[];
  onSetEventInquiryStatus: (inquiryId: string, status: EventInquiryStatus) => void;
  onToggleStoreOpen: () => void;
  onUpdateSettings: (next: Partial<StoreSettings>) => void;
  onSetOrderStatus: (orderId: string, status: OrderStatus) => void;
  onMarkOrderPaid: (orderId: string) => void;
  onExitKitchen: () => void;
  /** Validated kitchen PIN — required to subscribe this device to push. */
  verifiedPin: string | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  newOrderAlertCount: number;
  newOrderAlertSummaries: string[];
  onDismissNewOrderAlert: () => void;
  menuItems: MenuItem[];
  onUpsertMenuItem: (item: MenuItem) => void;
  onDeleteMenuItem: (id: string) => void;
  onMoveMenuItem: (id: string, direction: 'up' | 'down') => void;
}

const ACTIVE_STATUSES: OrderStatus[] = ['pending', 'accepted', 'out_for_delivery'];

// Orders explicitly closed out by the owner live here so the Active queue
// never shuffles on its own — not even across page refreshes.
const ARCHIVED_IDS_KEY = 'sora_archived_order_ids';
// Orders whose final IG-tag / thank-you WhatsApp message was already sent.
const IG_SENT_IDS_KEY = 'sora_ig_sent_ids';
// Unarchived closed orders stay in the Active tab for this long after creation.
const CLOSED_RETENTION_MS = 12 * 60 * 60 * 1000;

function readStoredIdSet(key: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(parsed) ? (parsed as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeStoredIdSet(key: string, ids: Set<string>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Storage unavailable (private mode etc.) — archiving just won't persist.
  }
}

const STAGE_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'pending', label: '1. New' },
  { status: 'accepted', label: '2. Rolling' },
  { status: 'out_for_delivery', label: '3. On the Way' },
  { status: 'fulfilled', label: '4. Fulfilled' },
];

const STATUS_PILL: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: 'New', className: 'bg-secondary-container text-on-secondary-container' },
  accepted: { label: 'Rolling', className: 'bg-primary-container text-on-primary-container' },
  out_for_delivery: {
    label: 'Out for Delivery',
    className: 'bg-primary text-on-primary',
  },
  fulfilled: { label: 'Fulfilled', className: 'bg-success-container text-on-success-container' },
  rejected: { label: 'Rejected', className: 'bg-error-container text-on-error-container' },
};

// Two-tap reject action, always available on active order cards: first tap
// arms the confirm state, second tap within 4s actually rejects.
function RejectButton({
  orderId,
  rejectConfirmId,
  onTap,
}: {
  orderId: string;
  rejectConfirmId: string | null;
  onTap: () => void;
}) {
  const confirming = rejectConfirmId === orderId;
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={
        confirming
          ? `Confirm rejection of order ${orderId}`
          : `Reject order ${orderId}`
      }
      className={`w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold transition-all duration-150 ${
        confirming
          ? 'bg-error text-on-error'
          : 'bg-surface-container-low border border-outline-variant text-error hover:bg-surface-container'
      }`}
    >
      {confirming ? 'Confirm Reject?' : 'Reject (WA)'}
    </button>
  );
}

// Interactive 4-stage stepper: clicking any segment moves the order forward
// OR backward immediately. No WhatsApp popup is fired from the stepper —
// sending the customer notice is a separate, deliberate button in the footer.
function StageStepper({
  order,
  onSetOrderStatus,
}: {
  order: Order;
  onSetOrderStatus: AdminPanelProps['onSetOrderStatus'];
}) {
  const currentIdx = STAGE_STEPS.findIndex((s) => s.status === order.status);
  return (
    <div
      className="grid grid-cols-4 gap-1"
      role="group"
      aria-label={`Order ${order.id} delivery stage stepper`}
    >
      {STAGE_STEPS.map((stage, idx) => {
        const isCurrent = idx === currentIdx;
        const isPast = currentIdx >= 0 && idx < currentIdx;
        const paymentLocked =
          !order.isPaid &&
          order.paymentMethod !== 'cash' &&
          (stage.status === 'out_for_delivery' || stage.status === 'fulfilled');
        const base =
          'flex-1 rounded-[8px] px-1 py-2 font-label text-[11px] leading-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-primary';
        const stateClass = isCurrent
          ? 'bg-primary text-on-primary font-semibold'
          : isPast
            ? 'bg-success-container text-on-success-container font-medium hover:opacity-90'
            : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container';
        return (
          <button
            key={stage.status}
            type="button"
            disabled={paymentLocked}
            title={paymentLocked ? 'Confirm payment first' : `Move to ${stage.label}`}
            aria-pressed={isCurrent}
            aria-label={
              paymentLocked
                ? `${stage.label} (locked until payment confirmed)`
                : `Set order ${order.id} to stage ${stage.label}`
            }
            onClick={() => onSetOrderStatus(order.id, stage.status)}
            className={`${base} ${stateClass} inline-flex items-center justify-center gap-1 ${
              paymentLocked ? 'cursor-not-allowed opacity-60' : ''
            }`}
          >
            {isPast && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
            <span>{stage.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function formatAge(createdAt: string, now: number): string {  const minutes = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const DISH_CATEGORIES: { id: Exclude<MenuCategory, 'all'>; label: string }[] = [
  { id: 'classic-maki', label: 'Classic Maki' },
  { id: 'nigiri', label: 'Nigiri' },
  { id: 'signature', label: 'Signature Rolls & Combos' },
];

interface MenuFormState {
  editingId: string | null;
  name: string;
  category: Exclude<MenuCategory, 'all'>;
  pieces: string;
  description: string;
  priceEur: string;
  imageUrl: string;
}

const EMPTY_MENU_FORM: MenuFormState = {
  editingId: null,
  name: '',
  category: 'classic-maki',
  pieces: '6',
  description: '',
  priceEur: '',
  imageUrl: '',
};

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'dish'
  );
}

export function AdminPanel({
  settings,
  settingsLoaded,
  orders,
  eventInquiries,
  onSetEventInquiryStatus,
  onToggleStoreOpen,
  onUpdateSettings,
  onSetOrderStatus,
  onMarkOrderPaid,
  onExitKitchen,
  verifiedPin,
  soundEnabled,
  onToggleSound,
  newOrderAlertCount,
  newOrderAlertSummaries,
  onDismissNewOrderAlert,
  menuItems,
  onUpsertMenuItem,
  onDeleteMenuItem,
  onMoveMenuItem,
}: AdminPanelProps) {
  const [zone1Input, setZone1Input] = useState(String(settings.zone1MinEur));
  const [zone2Input, setZone2Input] = useState(String(settings.zone2MinEur));
  const [savedNotice, setSavedNotice] = useState(false);
  const [emailToast, setEmailToast] = useState<string | null>(null);
  const [adminTab, setAdminTab] = useState<'orders' | 'events' | 'menu'>('orders');
  const [menuFormOpen, setMenuFormOpen] = useState(false);
  const [menuForm, setMenuForm] = useState<MenuFormState>(EMPTY_MENU_FORM);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [menuSavedNotice, setMenuSavedNotice] = useState(false);
  const [queueView, setQueueView] = useState<'active' | 'history'>('active');
  const [eventsView, setEventsView] = useState<'new' | 'handled'>('new');
  const [rejectConfirmId, setRejectConfirmId] = useState<string | null>(null);
  // Orders the owner explicitly archived to the Completed/Rejected tab.
  // Fulfilled/rejected orders stay visible in the Active tab until archived.
  const [archivedOrderIds, setArchivedOrderIds] = useState<Set<string>>(() =>
    readStoredIdSet(ARCHIVED_IDS_KEY)
  );
  // Orders whose final IG-tag / thank-you message was already sent.
  const [igSentIds, setIgSentIds] = useState<Set<string>>(() =>
    readStoredIdSet(IG_SENT_IDS_KEY)
  );
  // Web Push pill state ('unsupported' hides the pill entirely).
  const [pushState, setPushState] = useState<PushState>('unsupported');
  const [pushTooltipOpen, setPushTooltipOpen] = useState(false);
  const [pushToast, setPushToast] = useState<string | null>(null);

  useEffect(() => {
    writeStoredIdSet(ARCHIVED_IDS_KEY, archivedOrderIds);
  }, [archivedOrderIds]);

  useEffect(() => {
    writeStoredIdSet(IG_SENT_IDS_KEY, igSentIds);
  }, [igSentIds]);

  // Ticks once a minute so relative age badges stay fresh.
  const [nowTs, setNowTs] = useState(() => Date.now());
  // Last user interaction, used to only auto-dismiss the new-order alert
  // while the owner is actually at the screen.
  const lastActivityRef = useRef(Date.now());

  useEffect(() => {
    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', markActivity);
    window.addEventListener('pointermove', markActivity);
    window.addEventListener('keydown', markActivity);
    window.addEventListener('wheel', markActivity, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', markActivity);
      window.removeEventListener('pointermove', markActivity);
      window.removeEventListener('keydown', markActivity);
      window.removeEventListener('wheel', markActivity);
    };
  }, []);

  // Auto-dismiss the new-order banner 5s after it (re)appears — but only
  // while the user is active (activity within the last 10s). If they stepped
  // away, the banner stays so the alert isn't missed, and dismisses on the
  // next 5s check after they return.
  useEffect(() => {
    if (newOrderAlertCount === 0) return;
    let cancelled = false;
    let timer = 0;
    const check = () => {
      if (cancelled) return;
      if (Date.now() - lastActivityRef.current < 10000) {
        onDismissNewOrderAlert();
        return;
      }
      timer = window.setTimeout(check, 5000);
    };
    timer = window.setTimeout(check, 5000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [newOrderAlertCount, onDismissNewOrderAlert]);

  useEffect(() => {
    // Unlock audio on the first gesture (Safari keeps the context suspended
    // otherwise, e.g. when the session PIN restored the panel after refresh).
    installAudioUnlockListeners();
    // Pre-register /sw.js so the push pill is ready the moment it's tapped.
    // Registration failure just means no push — the in-tab chime stays up.
    if ('serviceWorker' in navigator) {
      registerServiceWorker().catch(() => undefined);
    }
    const interval = window.setInterval(() => setNowTs(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, []);

  // Refresh the pill when the tab regains focus — the owner may have flipped
  // the browser permission or (iOS) installed the Home Screen app elsewhere.
  useEffect(() => {
    let cancelled = false;
    const syncPushState = () => {
      getPushState().then((state) => {
        if (!cancelled) setPushState(state);
      });
    };
    syncPushState();
    window.addEventListener('focus', syncPushState);
    document.addEventListener('visibilitychange', syncPushState);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', syncPushState);
      document.removeEventListener('visibilitychange', syncPushState);
    };
  }, []);

  const handleEnablePush = async () => {
    if (!verifiedPin) {
      setPushToast('Kitchen PIN unavailable — reopen the panel and try again');
      window.setTimeout(() => setPushToast(null), 4000);
      return;
    }
    try {
      await subscribeToPush(verifiedPin);
      setPushState(await getPushState());
      setPushToast('Push alerts enabled on this device');
      window.setTimeout(() => setPushToast(null), 4000);
    } catch (err) {
      setPushToast(
        err instanceof Error ? err.message : 'Could not enable push alerts'
      );
      window.setTimeout(() => setPushToast(null), 5000);
    }
  };

  useEffect(() => {
    setZone1Input(String(settings.zone1MinEur));
    setZone2Input(String(settings.zone2MinEur));
  }, [settings.zone1MinEur, settings.zone2MinEur]);

  useEffect(() => {
    document.title =
      newOrderAlertCount > 0
        ? `(${newOrderAlertCount} NEW) Secret Sushi Kitchen — Kitchen`
        : 'Secret Sushi Kitchen — Kitchen';
    return () => {
      document.title = 'Secret Sushi Kitchen';
    };
  }, [newOrderAlertCount]);

  const handleSoundPill = () => {
    unlockAudioContext();
    playNewOrderChime();
    onToggleSound();
  };

  const isClosedOrder = (o: Order) =>
    o.status === 'fulfilled' || o.status === 'rejected';

  const isRecent = (o: Order) =>
    Date.now() - new Date(o.createdAt).getTime() < CLOSED_RETENTION_MS;

  const activeOrders = orders
    .filter(
      (o) =>
        ACTIVE_STATUSES.includes(o.status) ||
        (isClosedOrder(o) &&
          !archivedOrderIds.has(o.id) &&
          isRecent(o))
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const historyOrders = orders
    .filter(
      (o) =>
        isClosedOrder(o) &&
        (archivedOrderIds.has(o.id) || !isRecent(o))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const fulfilledTotalEur = historyOrders
    .filter((o) => o.status === 'fulfilled')
    .reduce((sum, o) => sum + o.totalEur, 0);

  // Event queues: fresh requests vs ones already replied/booked/archived.
  const newEventInquiries = eventInquiries
    .filter((e) => e.status === 'new')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const handledEventInquiries = eventInquiries
    .filter((e) => e.status !== 'new')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Upcoming event date shows as DD/MM/YYYY, matching the storefront form.
  const eventDateDisplay = (iso: string) => {
    const [y, m, d] = iso.split('-');
    return y && m && d ? `${d}/${m}/${y}` : iso;
  };

  const eventStatusPill: Record<EventInquiryStatus, { label: string; className: string }> = {
    new: { label: 'New Request', className: 'bg-surface-container-high text-amber border border-amber/40' },
    replied: { label: 'Replied', className: 'bg-secondary-container text-on-secondary-container border border-secondary/40' },
    booked: { label: 'Booked', className: 'bg-success-container text-on-success-container border border-primary/40' },
    archived: { label: 'Archived', className: 'bg-surface-container-low text-on-surface-variant border border-outline-variant' },
  };

  const handleSaveZoneRules = (e: React.FormEvent) => {
    e.preventDefault();
    const z1 = Math.max(1, Number(zone1Input) || 25);
    const z2 = Math.max(1, Number(zone2Input) || 35);
    onUpdateSettings({ zone1MinEur: z1, zone2MinEur: z2 });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const openNewDishForm = () => {
    setMenuForm(EMPTY_MENU_FORM);
    setMenuFormOpen(true);
    setDeleteConfirmId(null);
  };

  const openEditDishForm = (item: MenuItem) => {
    setMenuForm({
      editingId: item.id,
      name: item.name,
      category: item.category,
      pieces: String(item.pieces),
      description: item.description,
      priceEur: String(item.priceEur),
      imageUrl: item.imageUrl,
    });
    setMenuFormOpen(true);
    setDeleteConfirmId(null);
  };

  const closeMenuForm = () => {
    setMenuFormOpen(false);
    setMenuForm(EMPTY_MENU_FORM);
  };

  const handlePriceEurChange = (value: string) => {
    setMenuForm((prev) => ({ ...prev, priceEur: value }));
  };

  const handleSaveDish = (e: React.FormEvent) => {
    e.preventDefault();
    const name = menuForm.name.trim();
    const priceEur = Number(menuForm.priceEur);
    if (!name || !Number.isFinite(priceEur) || priceEur <= 0) return;
    const pieces = Math.max(1, Math.round(Number(menuForm.pieces) || 1));
    const existing = menuForm.editingId
      ? menuItems.find((m) => m.id === menuForm.editingId)
      : undefined;
    const item: MenuItem = {
      id: existing?.id ?? `${slugify(name)}-${Math.floor(100 + Math.random() * 900)}`,
      name,
      category: menuForm.category,
      categoryLabel:
        DISH_CATEGORIES.find((c) => c.id === menuForm.category)?.label ?? 'Classic Maki',
      pieces,
      description: menuForm.description.trim(),
      priceEur: Number(priceEur.toFixed(2)),
      imageUrl: menuForm.imageUrl.trim(),
      isAvailable: existing?.isAvailable ?? true,
      sortOrder: existing?.sortOrder ?? menuItems.length + 1,
    };
    onUpsertMenuItem(item);
    setMenuForm(EMPTY_MENU_FORM);
    setMenuFormOpen(false);
    setMenuSavedNotice(true);
    window.setTimeout(() => setMenuSavedNotice(false), 2000);
  };

  const handleDeleteTap = (id: string) => {
    if (deleteConfirmId === id) {
      onDeleteMenuItem(id);
      setDeleteConfirmId(null);
      return;
    }
    setDeleteConfirmId(id);
    window.setTimeout(
      () => setDeleteConfirmId((prev) => (prev === id ? null : prev)),
      4000
    );
  };

  const handleWhatsApp = (order: Order, message: string, toast: string) => {
    const url = order.customerPhone
      ? buildWhatsAppUrl(order.customerPhone, message)
      : null;
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      setEmailToast(toast);
      window.setTimeout(() => setEmailToast(null), 3500);
    }
  };

  // Forward actions combine the status move AND the WhatsApp notice in one tap.
  // The stepper bar stays silent for backward/manual adjustments.
  const handleAccept = (order: Order) => {
    onSetOrderStatus(order.id, 'accepted');
    handleWhatsApp(
      order,
      buildAcceptanceMessage(order),
      `WhatsApp acceptance opened for ${order.customerName} (#${order.id})`
    );
  };

  const handleOutForDelivery = (order: Order) => {
    onSetOrderStatus(order.id, 'out_for_delivery');
    handleWhatsApp(
      order,
      buildOutForDeliveryMessage(order),
      `WhatsApp delivery notice opened for ${order.customerName} (#${order.id})`
    );
  };

  const handleFulfilledWithWA = (order: Order) => {
    onSetOrderStatus(order.id, 'fulfilled');
    setIgSentIds((prev) => new Set(prev).add(order.id));
    handleWhatsApp(
      order,
      buildFulfilledMessage(order),
      `WhatsApp thank-you note opened for ${order.customerName} (#${order.id})`
    );
  };

  // Send the thank-you / IG-tag note for an already fulfilled order without
  // touching its status.
  const handleSendThankYou = (order: Order) => {
    if (order.status !== 'fulfilled') return;
    setIgSentIds((prev) => new Set(prev).add(order.id));
    handleWhatsApp(
      order,
      buildFulfilledMessage(order),
      `WhatsApp thank-you note opened for ${order.customerName} (#${order.id})`
    );
  };

  // Archive a closed order into the Completed/Rejected tab — only on explicit
  // click, never automatically when the status flips to fulfilled/rejected.
  const handleArchiveOrder = (orderId: string) => {
    setArchivedOrderIds((prev) => {
      const next = new Set(prev);
      next.add(orderId);
      return next;
    });
  };

  const handleReopenOrder = (order: Order) => {
    setArchivedOrderIds((prev) => {
      const next = new Set(prev);
      next.delete(order.id);
      return next;
    });
    onSetOrderStatus(order.id, 'accepted');
  };

  const handleRejectTap = (order: Order) => {
    if (rejectConfirmId !== order.id) {
      setRejectConfirmId(order.id);
      window.setTimeout(
        () => setRejectConfirmId((prev) => (prev === order.id ? null : prev)),
        4000
      );
      return;
    }
    setRejectConfirmId(null);
    onSetOrderStatus(order.id, 'rejected');
    handleWhatsApp(
      order,
      buildRejectionMessage(order),
      `WhatsApp rejection notice opened for ${order.customerName} (#${order.id})`
    );
  };

  const handleConfirmPayment = (order: Order) => {
    onMarkOrderPaid(order.id);
    if (order.paymentMethod === 'cash') return;
    handleWhatsApp(
      order,
      buildPaymentReceivedMessage(order),
      `WhatsApp payment confirmation opened for ${order.customerName} (#${order.id})`
    );
  };

  return (
    <div className="max-w-4xl w-full mx-auto px-4 py-6 flex flex-col gap-8">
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
        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
          <span className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-mono text-[12px] font-medium text-on-surface whitespace-nowrap">
            {settings.isOpen ? 'Kitchen Live' : 'Batch Paused'}
          </span>
          {pushState === 'unsupported' && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[12px] font-semibold bg-surface-container-low border border-outline-variant text-on-surface-variant whitespace-nowrap"
              title="This browser can't receive web push notifications — the in-tab chime still works"
            >
              <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
              No Push Support
            </span>
          )}
          {pushState === 'ios-needs-install' && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={pushTooltipOpen}
                aria-label="How to install the app for push alerts"
                onClick={() => setPushTooltipOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[12px] font-semibold border bg-surface-container-low border-outline-variant text-on-surface-variant hover:bg-surface-container transition-colors whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                Install for Alerts
              </button>
              {pushTooltipOpen && (
                <div
                  role="tooltip"
                  className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl bg-surface-container-highest border border-outline-variant px-3.5 py-2.5 font-body text-[12px] leading-[18px] text-on-surface shadow-lg"
                >
                  On iPhone: tap Share → Add to Home Screen, then reopen to
                  enable push alerts.
                </div>
              )}
            </div>
          )}
          {pushState === 'default' && (
            <button
              type="button"
              onClick={handleEnablePush}
              aria-label="Enable web push alerts for new orders"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[12px] font-semibold border bg-surface-container-low border-outline-variant text-on-surface-variant hover:bg-surface-container transition-colors whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              Enable Push Alerts
            </button>
          )}
          {pushState === 'granted' && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[12px] font-semibold bg-success-container text-on-success-container whitespace-nowrap"
              title="This device will receive push alerts for new orders"
            >
              <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
              Push Alerts On
            </span>
          )}
          {pushState === 'denied' && (
            <div className="relative">
              <button
                type="button"
                aria-expanded={pushTooltipOpen}
                aria-label="Push alerts are blocked — how to unblock"
                onClick={() => setPushTooltipOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[12px] font-semibold bg-surface-container-low border border-outline-variant text-on-surface-variant hover:bg-surface-container transition-colors whitespace-nowrap"
              >
                <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
                Alerts Blocked
              </button>
              {pushTooltipOpen && (
                <div
                  role="tooltip"
                  className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl bg-surface-container-highest border border-outline-variant px-3.5 py-2.5 font-body text-[12px] leading-[18px] text-on-surface shadow-lg"
                >
                  Notifications are blocked for this site. Click the lock (or
                  sliders) icon left of the address bar → Site settings →
                  Notifications → Allow, then reload this page.
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={handleSoundPill}
            aria-label={soundEnabled ? 'Mute new order chime' : 'Unmute new order chime'}
            title={
              soundEnabled
                ? 'Sound on — click to mute or to test the chime'
                : 'Muted — click to unmute and test the chime'
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[12px] font-semibold border transition-colors whitespace-nowrap ${
              soundEnabled
                ? 'bg-primary text-on-primary border-primary hover:opacity-90'
                : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:bg-surface-container'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {soundEnabled ? 'Sound On (Test)' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={onExitKitchen}
            className="rounded-[8px] border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors whitespace-nowrap"
          >
            Back to Storefront
          </button>
        </div>
      </div>

      {/* Segmented tab switcher */}
      {pushToast && (
        <div
          role="status"
          className="rounded-xl bg-surface-container-low border border-outline-variant px-4 py-2.5 flex items-center gap-2 font-body text-[13px] text-on-surface"
        >
          <Bell className="w-4 h-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
          <span>{pushToast}</span>
        </div>
      )}
      <div
        className="grid grid-cols-3 gap-1 rounded-full bg-surface-container-low border border-outline-variant p-1"
        role="tablist"
        aria-label="Admin sections"
      >
        {(
          [
            { id: 'orders' as const, label: 'Orders & Store' },
            { id: 'events' as const, label: 'Events' },
            { id: 'menu' as const, label: 'Menu Positions' },
          ]
        ).map((tab) => {
          const active = adminTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setAdminTab(tab.id)}
              className={`py-2 rounded-full font-label text-[13px] font-semibold transition-colors ${
                active
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {newOrderAlertCount > 0 && (
        <div
          role="alert"
          className="rounded-xl bg-secondary-container border border-secondary px-4 py-3 flex items-center justify-between gap-3 text-on-secondary-container"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[16px] shrink-0" aria-hidden="true">
              🔔
            </span>
            <div className="min-w-0">
              <p className="font-label text-[14px] font-semibold">
                {newOrderAlertCount > 1
                  ? `${newOrderAlertCount} new orders waiting`
                  : 'New order just arrived!'}
              </p>
              {newOrderAlertSummaries.length > 0 && (
                <p className="font-body text-[12px] truncate">
                  {[...newOrderAlertSummaries]
                    .slice(-3)
                    .reverse()
                    .join(' · ')}
                  {newOrderAlertSummaries.length > 3
                    ? ` · +${newOrderAlertSummaries.length - 3} more`
                    : ''}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissNewOrderAlert}
            className="shrink-0 rounded-[8px] bg-surface-container-lowest border border-outline-variant px-3 py-1.5 font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      {adminTab === 'orders' && (
        <>
      {/* 1. Massive Master Store Toggle */}
      <section aria-labelledby="master-toggle-heading">
        <div
          className={`rounded-2xl border p-5 flex items-center justify-between gap-4 transition-colors duration-150 ${
            !settingsLoaded
              ? 'bg-surface-container-lowest border-outline-variant'
              : settings.isOpen
                ? 'bg-success-container border-primary/30'
                : 'bg-error-container border-error/30'
          }`}
        >
          <div className="flex flex-col gap-1">
            <span
              className={`font-label text-[11px] font-semibold uppercase tracking-wider ${
                !settingsLoaded
                  ? 'text-on-surface-variant'
                  : settings.isOpen
                    ? 'text-on-success-container'
                    : 'text-on-error-container'
              }`}
            >
              Master Store Toggle
            </span>
            <h2
              id="master-toggle-heading"
              className={`font-headline text-[22px] leading-[28px] ${
                !settingsLoaded
                  ? 'text-on-surface-variant'
                  : settings.isOpen
                    ? 'text-on-success-container'
                    : 'text-on-error-container'
              }`}
            >
              {!settingsLoaded
                ? 'Checking status…'
                : settings.isOpen
                  ? 'Open for Orders'
                  : 'Orders Paused'}
            </h2>
            <p
              className={`font-body text-[13px] ${
                !settingsLoaded
                  ? 'text-on-surface-variant'
                  : settings.isOpen
                    ? 'text-on-success-container'
                    : 'text-on-error-container'
              }`}
            >
              {!settingsLoaded
                ? 'Syncing the live storefront state…'
                : settings.isOpen
                  ? "Storefront shows: Open for Tonight's Batch"
                  : 'Storefront shows: Sold Out - Back Soon'}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settingsLoaded ? settings.isOpen : undefined}
            aria-label="Master Store Toggle Open or Pause Orders"
            disabled={!settingsLoaded}
            onClick={onToggleStoreOpen}
            className={`relative inline-flex h-10 w-[72px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary disabled:cursor-wait ${
              !settingsLoaded
                ? 'bg-surface-container'
                : settings.isOpen
                  ? 'bg-primary'
                  : 'bg-error'
            }`}
          >
            <span
              className={`inline-block h-8 w-8 rounded-full transition-transform duration-150 ${
                !settingsLoaded
                  ? 'translate-x-0 bg-on-surface-variant'
                  : settings.isOpen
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
                Zone 2: Gibraltar (€)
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

          {/* Per-town Active / Paused toggle grid */}
          <div className="flex flex-col gap-2" role="group" aria-label="Active delivery towns">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-label text-[12px] font-semibold text-on-surface">
                Active Delivery Towns
              </span>
              <span className="font-body text-[11px] text-on-surface-variant">
                Tap a town to pause or resume its deliveries instantly
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {DELIVERY_TOWNS.map((town) => {
                const active = !settings.pausedTowns.includes(town.id);
                return (
                  <button
                    key={town.id}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    title={
                      active
                        ? `${town.label} (${town.postcodes.join(', ')}) is accepting deliveries — tap to pause`
                        : `${town.label} (${town.postcodes.join(', ')}) is paused — tap to resume deliveries`
                    }
                    onClick={() =>
                      onUpdateSettings({
                        pausedTowns: active
                          ? [...settings.pausedTowns, town.id]
                          : settings.pausedTowns.filter((t) => t !== town.id),
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-label text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary ${
                      active
                        ? 'bg-success-container border-primary/40 text-on-success-container'
                        : 'bg-error-container border-error/40 text-on-error-container'
                    }`}
                  >
                    <span className={`inline-flex flex-col items-start leading-tight ${active ? '' : 'line-through'}`}>
                      <span>{town.label}</span>
                      <span className="font-mono text-[10px] font-medium opacity-75">
                        {town.postcodes.join(', ')}
                      </span>
                    </span>
                    <span
                      className={`font-label text-[10px] font-bold uppercase tracking-wider ${
                        active ? 'text-primary' : 'text-error'
                      }`}
                    >
                      {active ? 'Active' : 'Paused'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="self-start px-4 py-2 rounded-[8px] bg-surface-container-low border border-outline-variant font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors"
          >
            Update Minimums
          </button>
        </form>
      </section>

      {/* 3. Incoming Orders List — active kitchen queue + history sub-filter */}
      <section className="flex flex-col gap-3" aria-labelledby="orders-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="orders-heading"
            className="font-headline text-[18px] leading-[24px] text-on-surface"
          >
            Incoming Orders
          </h2>
          <div
            className="inline-flex items-center gap-1 rounded-full bg-surface-container-low border border-outline-variant p-0.5"
            role="group"
            aria-label="Order queue filter"
          >
            {(
              [
                {
                  id: 'active' as const,
                  label: `Active (${activeOrders.length})`,
                },
                {
                  id: 'history' as const,
                  label: `Completed / Rejected (${historyOrders.length})`,
                },
              ]
            ).map((view) => {
              const active = queueView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setQueueView(view.id)}
                  className={`px-3 py-1 rounded-full font-label text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {view.label}
                </button>
              );
            })}
          </div>
        </div>
        {queueView === 'history' && fulfilledTotalEur > 0 && (
          <p className="font-mono text-[12px] font-medium text-on-surface-variant tabular-nums">
            Fulfilled total: €{fulfilledTotalEur.toFixed(2)}
          </p>
        )}

        {emailToast && (
          <div className="rounded-xl bg-success-container border border-primary/25 px-3.5 py-2.5 flex items-center gap-2 text-on-success-container font-body text-[13px]">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{emailToast}</span>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {(queueView === 'active' ? activeOrders : historyOrders).map((order) => {
            const pill = STATUS_PILL[order.status];
            const totalDisplay = orderTotalDisplay(order);
            const paymentLabel = PAYMENT_DISPLAY_LABEL[order.paymentMethod];
            const isActive = ACTIVE_STATUSES.includes(order.status);
            const { address: streetAddress, pinUrl } = extractAddressAndPin(order.address);

            return (
              <article
                key={order.id}
                className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex flex-col gap-3"
              >
                <header className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-medium text-primary">
                        #{order.id}
                      </span>
                      {!isActive && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold ${pill.className}`}
                        >
                          {pill.label}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold ${
                          order.isPaid
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-error-container text-on-error-container'
                        }`}
                      >
                        {order.isPaid
                          ? 'Paid ✓'
                          : `Unpaid · ${paymentLabel}`}
                      </span>
                    </div>
                    <h3 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface mt-1">
                      {order.customerName}
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant">
                      {streetAddress} · Zone {order.zone} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatAge(order.createdAt, nowTs)}
                      </span>
                    </p>
                    <div className="flex items-center gap-3 font-body text-[12px] text-on-surface-variant">
                      {order.customerPhone && (
                        <span>📱 {order.customerPhone}</span>
                      )}
                      {pinUrl && (
                        <a
                          href={pinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-label text-[12px] font-semibold text-primary hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                          Open Map Pin
                        </a>
                      )}
                    </div>
                  </div>

                  <span className="font-mono text-[14px] font-medium text-on-surface tabular-nums shrink-0">
                    {totalDisplay}
                  </span>
                </header>

                <p className="font-body text-[13px] text-on-surface-variant">
                  {order.itemsSummary}
                </p>

                {queueView === 'active' && isActive && (
                  <footer className="flex flex-col gap-2">
                    <StageStepper order={order} onSetOrderStatus={onSetOrderStatus} />

                    {order.status === 'pending' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleAccept(order)}
                          className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-primary text-on-primary hover:opacity-90 active:scale-[0.99] transition-all duration-150"
                        >
                          Accept &amp; Notify (WA)
                        </button>
                        <RejectButton
                          orderId={order.id}
                          rejectConfirmId={rejectConfirmId}
                          onTap={() => handleRejectTap(order)}
                        />
                      </div>
                    )}

                    {order.status === 'accepted' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {order.isPaid || order.paymentMethod === 'cash' ? (
                          <button
                            type="button"
                            onClick={() => handleOutForDelivery(order)}
                            className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-primary text-on-primary hover:opacity-90 active:scale-[0.99] transition-all duration-150"
                          >
                            Out for Delivery (WA)
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            title="Confirm payment first — the order can only go out for delivery once it's paid"
                            className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-surface-container text-on-surface-variant cursor-not-allowed"
                          >
                            Out for Delivery (Confirm payment first)
                          </button>
                        )}
                        <RejectButton
                          orderId={order.id}
                          rejectConfirmId={rejectConfirmId}
                          onTap={() => handleRejectTap(order)}
                        />
                      </div>
                    )}

                    {order.status === 'out_for_delivery' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleFulfilledWithWA(order)}
                          className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-primary text-on-primary hover:opacity-90 active:scale-[0.99] transition-all duration-150"
                        >
                          Delivered · Ask for IG Tag (WA)
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetOrderStatus(order.id, 'fulfilled')}
                          className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-150"
                        >
                          Mark Delivered (No WA)
                        </button>
                      </div>
                    )}

                    {!order.isPaid && (
                      <button
                        type="button"
                        onClick={() => handleConfirmPayment(order)}
                        className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-primary text-on-primary hover:opacity-90 active:scale-[0.99] transition-all duration-150"
                      >
                        {order.paymentMethod === 'cash'
                          ? 'Mark Cash Paid (No WA)'
                          : `Confirm Payment (WA · ${paymentLabel})`}
                      </button>
                    )}
                  </footer>
                )}

                {queueView === 'active' && !isActive && (
                  <footer className="flex flex-col gap-2">
                    <div
                      role="status"
                      className={`rounded-[8px] px-3 py-2 font-label text-[12px] font-semibold ${
                        order.status === 'fulfilled'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-error-container text-on-error-container'
                      }`}
                    >
                      {order.status === 'fulfilled'
                        ? 'Order Delivered — ready to close out'
                        : 'Order Rejected'}
                    </div>

                    {order.status === 'fulfilled' && (
                      <button
                        type="button"
                        onClick={() => handleSendThankYou(order)}
                        className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-150"
                      >
                        {igSentIds.has(order.id)
                          ? 'Resend IG Tag (WA)'
                          : 'Send IG Tag / Thank You (WA)'}
                      </button>
                    )}

                    {!order.isPaid && (
                      <button
                        type="button"
                        onClick={() => handleConfirmPayment(order)}
                        className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-primary text-on-primary hover:opacity-90 active:scale-[0.99] transition-all duration-150"
                      >
                        {order.paymentMethod === 'cash'
                          ? 'Mark Cash Paid (No WA)'
                          : `Confirm Payment (WA · ${paymentLabel})`}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleArchiveOrder(order.id)}
                      className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-primary text-on-primary hover:opacity-90 active:scale-[0.99] transition-all duration-150"
                    >
                      Move to Completed ✓
                    </button>
                  </footer>
                )}

                {queueView !== 'active' && (
                  <footer className="flex flex-col gap-2">
                    {order.status === 'fulfilled' && (
                      <button
                        type="button"
                        onClick={() => handleSendThankYou(order)}
                        className="w-full rounded-[8px] px-4 py-2 font-label text-[12px] font-semibold bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-150"
                      >
                        {igSentIds.has(order.id)
                          ? 'Resend IG Tag (WA)'
                          : 'Send Thank You (WA)'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleReopenOrder(order)}
                      title="Reopen this order back to 2. Rolling without sending a WhatsApp message"
                      className="self-start rounded-[8px] px-3 py-1.5 font-label text-[11px] font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors duration-150"
                    >
                      Reopen to Rolling
                    </button>
                  </footer>
                )}
              </article>
            );
          })}
          {(queueView === 'active' ? activeOrders : historyOrders).length === 0 && (
            <p className="font-body text-[13px] text-on-surface-variant px-1 py-4">
              {queueView === 'active'
                ? 'No active orders right now — the kitchen queue is clear.'
                : 'No completed or rejected orders yet tonight.'}
            </p>
          )}
        </div>
      </section>
        </>
      )}

      {adminTab === 'events' && (
        <section className="flex flex-col gap-3" aria-labelledby="events-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="events-heading"
              className="font-headline text-[18px] leading-[24px] text-on-surface"
            >
              Private Event Inquiries
            </h2>
            <div
              className="inline-flex items-center gap-1 rounded-full bg-surface-container-low border border-outline-variant p-0.5"
              role="group"
              aria-label="Event inquiry filter"
            >
              {(
                [
                  {
                    id: 'new' as const,
                    label: `New (${newEventInquiries.length})`,
                  },
                  {
                    id: 'handled' as const,
                    label: `Handled (${handledEventInquiries.length})`,
                  },
                ]
              ).map((view) => {
                const active = eventsView === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEventsView(view.id)}
                    className={`px-3 py-1 rounded-full font-label text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    {view.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="font-body text-[12px] text-on-surface-variant">
            Requests from the Private Events page arrive here in real time. Reply
            within 24 hours with the custom menu and quote.
          </p>

          <div className="flex flex-col gap-3">
            {(eventsView === 'new' ? newEventInquiries : handledEventInquiries).map(
              (inquiry) => {
                const pill = eventStatusPill[inquiry.status];
                const whatsappLink = buildWhatsAppUrl(
                  inquiry.contact,
                  `Hi ${inquiry.fullName}! Thanks for your private event inquiry (EVT ref #${inquiry.id}) — here's your custom menu proposal…`
                );
                return (
                  <article
                    key={inquiry.id}
                    className="rounded-xl bg-surface-container-lowest border border-outline-variant p-4 flex flex-col gap-3"
                  >
                    <header className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[12px] font-medium text-primary">
                            #{inquiry.id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold ${pill.className}`}
                          >
                            {pill.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-[11px] font-semibold whitespace-nowrap">
                            {inquiry.experienceType}
                          </span>
                        </div>
                        <h3 className="font-title text-[16px] leading-[22px] font-semibold text-on-surface mt-1">
                          {inquiry.fullName}
                        </h3>
                        <p className="font-body text-[12px] text-on-surface-variant">
                          {eventDateDisplay(inquiry.eventDate)} ·{' '}
                          {inquiry.guests} guests ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatAge(inquiry.createdAt, nowTs)}
                          </span>
                        </p>
                        <p className="font-body text-[12px] text-on-surface-variant">
                          📍 {inquiry.contact}
                        </p>
                      </div>
                    </header>

                    {inquiry.notes && (
                      <p className="font-body text-[13px] leading-[19px] text-on-surface-variant border-l-2 border-outline-variant pl-3">
                        {inquiry.notes}
                      </p>
                    )}

                    <footer className="flex flex-wrap items-center gap-2 pt-1 border-t border-outline-variant">
                      {whatsappLink && (
                        <a
                          href={whatsappLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-[8px] border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          WhatsApp
                        </a>
                      )}
                      {inquiry.status === 'new' && (
                        <button
                          type="button"
                          onClick={() =>
                            onSetEventInquiryStatus(inquiry.id, 'replied')
                          }
                          className="rounded-[8px] border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors"
                        >
                          Mark Replied
                        </button>
                      )}
                      {inquiry.status !== 'booked' && (
                        <button
                          type="button"
                          onClick={() =>
                            onSetEventInquiryStatus(inquiry.id, 'booked')
                          }
                          className="rounded-[8px] bg-primary text-on-primary px-3 py-1.5 font-label text-[12px] font-semibold hover:opacity-90 transition-opacity"
                        >
                          Book Event
                        </button>
                      )}
                      {inquiry.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={() =>
                            onSetEventInquiryStatus(inquiry.id, 'archived')
                          }
                          className="rounded-[8px] border border-outline-variant bg-surface-container-low px-3 py-1.5 font-label text-[12px] font-semibold text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
                        >
                          Archive
                        </button>
                      )}
                    </footer>
                  </article>
                );
              }
            )}
            {(eventsView === 'new' ? newEventInquiries : handledEventInquiries)
              .length === 0 && (
              <p className="font-body text-[13px] text-on-surface-variant px-1 py-4">
                {eventsView === 'new'
                  ? 'No new event inquiries right now.'
                  : 'No replied, booked or archived event inquiries yet.'}
              </p>
            )}
          </div>
        </section>
      )}

      {adminTab === 'menu' && (
        <section aria-labelledby="menu-manager-heading" className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between">
            <div>
              <h2
                id="menu-manager-heading"
                className="font-headline text-[18px] leading-[24px] text-on-surface"
              >
                Menu Positions
              </h2>
              <p className="font-body text-[13px] text-on-surface-variant">
                Reorder dishes, 86 sold-out items, or add new ones to tonight&apos;s menu
              </p>
            </div>
            {menuSavedNotice && (
              <span className="font-label text-[12px] font-semibold text-primary">
                Saved
              </span>
            )}
          </div>

          {/* Add / Edit Dish collapsible form */}
          <div className="rounded-xl bg-surface-container-lowest border border-outline-variant">
            <button
              type="button"
              onClick={() =>
                menuFormOpen ? (setMenuForm(EMPTY_MENU_FORM), setMenuFormOpen(false)) : openNewDishForm()
              }
              aria-expanded={menuFormOpen}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 font-label text-[13px] font-semibold text-on-surface hover:bg-surface-container transition-colors rounded-t-xl"
            >
              <span className="inline-flex items-center gap-2">
                <Plus className="w-4 h-4" aria-hidden="true" />
                {menuForm.editingId ? 'Edit Dish' : 'Add New Dish'}
              </span>
              <span className="text-on-surface-variant">{menuFormOpen ? '−' : '+'}</span>
            </button>

            {menuFormOpen && (
              <form onSubmit={handleSaveDish} className="px-4 pb-4 flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-on-surface">
                    Dish Name
                  </span>
                  <input
                    type="text"
                    required
                    value={menuForm.name}
                    onChange={(e) => setMenuForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Spicy Tuna Roll"
                    className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2 font-body text-[13px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[12px] font-semibold text-on-surface">
                      Category
                    </span>
                    <select
                      value={menuForm.category}
                      onChange={(e) =>
                        setMenuForm((p) => ({
                          ...p,
                          category: e.target.value as Exclude<MenuCategory, 'all'>,
                        }))
                      }
                      className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2 font-body text-[13px] text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    >
                      {DISH_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[12px] font-semibold text-on-surface">
                      Pieces
                    </span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={menuForm.pieces}
                      onChange={(e) => setMenuForm((p) => ({ ...p, pieces: e.target.value }))}
                      className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2 font-mono text-[14px] font-medium text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-on-surface">
                    Description
                  </span>
                  <textarea
                    rows={2}
                    value={menuForm.description}
                    onChange={(e) =>
                      setMenuForm((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="Short appetizing description"
                    className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2 font-body text-[13px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-on-surface">
                    Price EUR (€)
                  </span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    required
                    value={menuForm.priceEur}
                    onChange={(e) => handlePriceEurChange(e.target.value)}
                    className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2 font-mono text-[14px] font-medium text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-semibold text-on-surface">
                    Image URL (optional)
                  </span>
                  <input
                    type="text"
                    value={menuForm.imageUrl}
                    onChange={(e) => setMenuForm((p) => ({ ...p, imageUrl: e.target.value }))}
                    placeholder="Leave blank to use the default sushi image"
                    className="w-full rounded-[8px] bg-surface border border-outline-variant px-3 py-2 font-body text-[13px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-[8px] bg-primary text-on-primary font-label text-[12px] font-semibold hover:opacity-90 transition-opacity"
                  >
                    {menuForm.editingId ? 'Save Changes' : 'Add Dish to Menu'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuForm(EMPTY_MENU_FORM);
                      setMenuFormOpen(false);
                    }}
                    className="px-4 py-2 rounded-[8px] bg-surface-container-low border border-outline-variant font-label text-[12px] font-semibold text-on-surface hover:bg-surface-container transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Current Menu List */}
          <div className="flex flex-col gap-2">
            {[...menuItems]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((item, index, sorted) => (
                <article
                  key={item.id}
                  className="rounded-xl bg-surface-container-lowest border border-outline-variant p-3.5 flex flex-col gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={index === 0}
                        aria-label={`Move ${item.name} up`}
                        onClick={() => onMoveMenuItem(item.id, 'up')}
                        className="w-7 h-7 rounded border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === sorted.length - 1}
                        aria-label={`Move ${item.name} down`}
                        onClick={() => onMoveMenuItem(item.id, 'down')}
                        className="w-7 h-7 rounded border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-title text-[15px] leading-[20px] font-semibold text-on-surface truncate">
                        {item.name}
                      </p>
                      <p className="font-body text-[12px] text-on-surface-variant truncate">
                        {item.categoryLabel} · {item.pieces} pcs ·{' '}
                        <span className="font-mono tabular-nums">
                          €{item.priceEur.toFixed(2)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditDishForm(item)}
                        aria-label={`Edit ${item.name}`}
                        className="w-7 h-7 rounded border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTap(item.id)}
                        aria-label={
                          deleteConfirmId === item.id
                            ? `Confirm delete ${item.name}`
                            : `Delete ${item.name}`
                        }
                        className={`px-2 h-7 rounded border font-label text-[11px] font-semibold transition-colors ${
                          deleteConfirmId === item.id
                            ? 'bg-error text-on-error border-error'
                            : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        {deleteConfirmId === item.id ? 'Confirm?' : <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  {/* In Stock / Sold Out toggle */}
                  <div className="flex items-center justify-between pt-1 border-t border-outline-variant">
                    <span
                      className={`font-label text-[12px] font-semibold ${
                        item.isAvailable ? 'text-on-surface' : 'text-error'
                      }`}
                    >
                      {item.isAvailable ? 'In Stock' : 'Sold Out'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.isAvailable}
                      aria-label={`Toggle availability for ${item.name}`}
                      onClick={() => onUpsertMenuItem({ ...item, isAvailable: !item.isAvailable })}
                      className={`relative inline-flex h-7 w-[52px] shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary ${
                        item.isAvailable ? 'bg-primary' : 'bg-error'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full transition-transform duration-150 ${
                          item.isAvailable ? 'translate-x-[26px] bg-on-primary' : 'translate-x-0 bg-on-error'
                        }`}
                      />
                    </button>
                  </div>
                </article>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
