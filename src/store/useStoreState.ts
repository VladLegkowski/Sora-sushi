import { useCallback, useEffect, useRef, useState } from 'react';
import {
  INITIAL_CART_ITEMS,
  INITIAL_ORDERS,
  MENU_ITEMS,
} from '../data/menuData';
import {
  isSupabaseConfigured,
  supabase,
  DbMenuItemRow,
  DbOrderRow,
  DbEventInquiryRow,
  rowToMenuItem,
  rowToOrder,
  rowToEventInquiry,
} from '../lib/supabase';
import { DELIVERY_TOWNS } from '../data/menuData';
import {
  playNewOrderChime,
  readSoundPreference,
  writeSoundPreference,
} from '../utils/notificationSound';
import {
  CartItem,
  DeliveryTownId,
  DeliveryZoneId,
  EventInquiry,
  EventInquiryDraft,
  EventInquiryStatus,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethodId,
  StoreSettings,
  TrackedOrderSnapshot,
  TrackedOrderStatus,
} from '../types';

const STORAGE_KEYS = {
  settings: 'secret_kitchen_settings_v1',
  orders: 'secret_kitchen_orders_v1',
  cart: 'secret_kitchen_cart_v1',
  address: 'secret_kitchen_address_v1',
  menu: 'secret_kitchen_menu_v1',
  trackedOrder: 'secret_kitchen_active_order_v1',
  trackedSnapshot: 'secret_kitchen_tracked_snapshot_v1',
  eventInquiries: 'secret_kitchen_event_inquiries_v1',
};

const ADMIN_PIN_SESSION_KEY = 'secret_admin_pin';
// Fallback-only dev PIN. Never consulted when Supabase env vars are configured.
const DEV_ADMIN_PIN = '2468';

// A tracked order stops being polled/cleared 12h after it was placed —
// after that it belongs to last night's archive, not the live board.
const TRACKED_ORDER_MAX_AGE_MS = 12 * 60 * 60 * 1000;

const ACTIVE_TRACKED_STATUSES: OrderStatus[] = [
  'pending',
  'accepted',
  'out_for_delivery',
];

// Supabase legacy-column compatibility: the live DB still stores GBP values in
// store_settings.zone2_min_gbp (RPC arg p_zone2_min), menu_items.price_gbp
// (RPC arg p_price_gbp) and orders.total_gbp (NOT NULL, no default). Those
// columns/RPC signatures cannot change without a DB migration, so the
// frontend stays EUR-only and converts at this single seam. Do not surface
// the converted values anywhere in the UI.
const LEGACY_EUR_TO_GBP = 0.86;

const DEFAULT_SETTINGS: StoreSettings = {
  isOpen: true,
  zone1MinEur: 25,
  zone2MinEur: 35,
  pausedTowns: [],
};

interface DbSettingsRow {
  id: number;
  is_open: boolean;
  // Column names match the live table (verified via the REST API).
  zone1_min_eur: number;
  zone2_min_gbp: number;
  paused_towns?: string[] | null;
  // Legacy coarse zone flags kept for backward-compatible fallbacks.
  zone1_open?: boolean | null;
  zone2_open?: boolean | null;
}

const ALL_TOWN_IDS: DeliveryTownId[] = DELIVERY_TOWNS.map((t) => t.id);
const ZONE2_TOWN_IDS: DeliveryTownId[] = DELIVERY_TOWNS
  .filter((t) => t.zone === 2)
  .map((t) => t.id);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function readSessionPin(): string | null {
  try {
    return window.sessionStorage.getItem(ADMIN_PIN_SESSION_KEY);
  } catch {
    return null;
  }
}

function writeSessionPin(pin: string | null) {
  try {
    if (pin === null) {
      window.sessionStorage.removeItem(ADMIN_PIN_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(ADMIN_PIN_SESSION_KEY, pin);
    }
  } catch {
    // Ignore storage errors
  }
}

function randomOrderRef(): string {
  return `ML-${100000 + Math.floor(Math.random() * 900000)}`;
}

function randomEventRef(): string {
  return `EVT-${100000 + Math.floor(Math.random() * 900000)}`;
}

function readEventInquiries(): EventInquiry[] {
  return readStorage<EventInquiry[]>(STORAGE_KEYS.eventInquiries, []);
}

function finiteOrDefault(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function rawIsOpen(value: unknown): boolean {
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS.isOpen;
}

// Keep only known town ids and de-dupe — never let garbage reach the UI.
function sanitizePausedTowns(value: unknown): DeliveryTownId[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item === 'string' && ALL_TOWN_IDS.includes(item as DeliveryTownId)) {
      seen.add(item);
    }
  }
  return ALL_TOWN_IDS.filter((id) => seen.has(id));
}

function pausedTownsFromLegacyZones(
  pausedTowns: unknown,
  legacyZone1Open?: unknown,
  legacyZone2Open?: unknown
): DeliveryTownId[] {
  if (Array.isArray(pausedTowns)) return sanitizePausedTowns(pausedTowns);
  const paused: DeliveryTownId[] = [];
  if (legacyZone1Open === false) paused.push('la-linea');
  if (legacyZone2Open === false) paused.push(...ZONE2_TOWN_IDS);
  return paused;
}

// Never let NaN/undefined/garbage reach the UI — coerce to sane defaults.
function sanitizeSettings(value: unknown): StoreSettings {
  const raw = (value ?? {}) as Record<string, unknown> & Partial<StoreSettings>;
  return {
    isOpen: rawIsOpen(raw.isOpen),
    zone1MinEur: finiteOrDefault(raw.zone1MinEur, DEFAULT_SETTINGS.zone1MinEur),
    zone2MinEur:
      finiteOrDefault(
        raw.zone2MinEur,
        // Legacy stored settings kept the Zone 2 minimum in GBP — convert.
        Math.round(
          finiteOrDefault(raw.zone2MinGbp, DEFAULT_SETTINGS.zone2MinEur / LEGACY_EUR_TO_GBP) /
            LEGACY_EUR_TO_GBP
        )
      ),
    pausedTowns: pausedTownsFromLegacyZones(
      raw.pausedTowns,
      (raw as Record<string, unknown>).zone1Open,
      (raw as Record<string, unknown>).zone2Open
    ),
  };
}

// Legacy localStorage orders predate isPaid and the new status set — coerce.
// Also drop retired GBP-era fields so they never flow back into new writes.
function sanitizeOrders(value: unknown): Order[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw) => {
    const order = { ...(raw as Partial<Order>) } as Partial<Order> &
      Record<string, unknown>;
    delete order.totalGbp;
    delete order.currencyDisplay;
    return {
      ...order,
      status: (order.status as string) === 'verified' ? 'fulfilled' : (order.status ?? 'pending'),
      isPaid: order.isPaid === true,
    } as Order;
  });
}

// Town-level detection lives in utils/geocoding.ts (derived from
// DELIVERY_TOWNS) and is re-exported here for existing importers.
import { detectTownFromAddress } from '../utils/geocoding';
export { detectTownFromAddress };

// get_order_status may return a single JSON row (object) or a one-row array;
// column names are snake_case like the orders table. Coerce to TrackedOrderStatus.
function rpcRowToTrackedStatus(row: unknown, fallbackId: string): TrackedOrderStatus | null {
  if (typeof row !== 'object' || row === null) return null;
  const raw = row as Record<string, unknown>;
  const rawStatus = typeof raw.status === 'string' ? raw.status : '';
  const status: OrderStatus =
    rawStatus === 'verified'
      ? 'fulfilled'
      : (['pending', 'accepted', 'out_for_delivery', 'fulfilled', 'rejected'] as string[]).includes(rawStatus)
        ? (rawStatus as OrderStatus)
        : 'pending';
  const createdAt = raw.created_at ?? raw.createdAt;
  if (typeof createdAt !== 'string' || createdAt === '') return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    status,
    isPaid: raw.is_paid === true || raw.isPaid === true,
    createdAt,
  };
}

export function townZone(town: DeliveryTownId | null): DeliveryZoneId {
  if (!town) return 1;
  return DELIVERY_TOWNS.find((t) => t.id === town)?.zone ?? 1;
}

export function useStoreState() {
  const useDb = isSupabaseConfigured && supabase !== null;

  const [settings, setSettings] = useState<StoreSettings>(() =>
    useDb
      ? DEFAULT_SETTINGS
      : sanitizeSettings(readStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS))
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    useDb ? [] : sanitizeOrders(readStorage(STORAGE_KEYS.orders, INITIAL_ORDERS))
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage(STORAGE_KEYS.cart, INITIAL_CART_ITEMS)
  );
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() =>
    useDb ? [] : readStorage(STORAGE_KEYS.menu, MENU_ITEMS)
  );
  // Event inquiries from the Private Events page. Supabase mode loads them
  // for the admin panel only; fallback mode keeps them in localStorage so
  // both the storefront form and the #kitchen tab share one device's store.
  const [eventInquiries, setEventInquiries] = useState<EventInquiry[]>(() =>
    useDb ? [] : readEventInquiries()
  );
  const eventInquiriesRef = useRef(eventInquiries);
  eventInquiriesRef.current = eventInquiries;
  // Address is intentionally not persisted or prefilled — starts empty each visit.
  const [address, setAddress] = useState('');
  // Quick-street zone chips select a zone WITHOUT filling the address input.
  const [selectedZoneStreet, setSelectedZoneStreet] = useState<string | null>(null);
  const [verifiedPin, setVerifiedPin] = useState<string | null>(() => readSessionPin());
  const adminUnlocked = verifiedPin !== null;
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => readSoundPreference());
  const [newOrderAlertCount, setNewOrderAlertCount] = useState(0);
  // Batched one-line summaries of the freshest new orders (last 5 kept).
  const [newOrderAlertSummaries, setNewOrderAlertSummaries] = useState<string[]>([]);
  // Order IDs seen since the admin panel was unlocked. First fetch after
  // unlock seeds this silently; later IDs are "new" and fire the chime.
  const seenOrderIdsRef = useRef<Set<string> | null>(null);
  const seenEventIdsRef = useRef<Set<string> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  // Mirror of the orders list for synchronous guards inside callbacks.
  const ordersRef = useRef(orders);
  ordersRef.current = orders;

  // Last order reference placed on this device — the customer's "track my
  // order" handle. Persisted so returning visitors see their live progress.
  const [activeOrderId, setActiveOrderId] = useState<string | null>(() => {
    const stored = readStorage<string | null>(STORAGE_KEYS.trackedOrder, null);
    return typeof stored === 'string' && stored.trim() !== '' ? stored : null;
  });
  const [trackedOrderStatus, setTrackedOrderStatus] = useState<TrackedOrderStatus | null>(null);
  // Totals/zone of the last submitted order, for the tracker drawer's summary.
  const [trackedOrderSnapshot, setTrackedOrderSnapshot] = useState<TrackedOrderSnapshot | null>(
    () => {
      const stored = readStorage<TrackedOrderSnapshot | null>(
        STORAGE_KEYS.trackedSnapshot,
        null
      );
      if (!stored || typeof stored !== 'object' || typeof stored.id !== 'string') return null;
      return stored;
    }
  );
  const activeOrderIdRef = useRef(activeOrderId);
  activeOrderIdRef.current = activeOrderId;

  const persistTrackedOrderId = useCallback((id: string | null) => {
    activeOrderIdRef.current = id;
    setActiveOrderId(id);
    writeStorage(STORAGE_KEYS.trackedOrder, id);
    if (id === null) {
      writeStorage(STORAGE_KEYS.trackedSnapshot, null);
      setTrackedOrderSnapshot(null);
      setTrackedOrderStatus(null);
    }
  }, []);

  const clearTrackedOrder = useCallback(() => {
    persistTrackedOrderId(null);
  }, [persistTrackedOrderId]);

  // Persist the just-submitted order's totals/zone so the tracker drawer can
  // show a summary snapshot (the status RPC carries no totals).
  const writeTrackedSnapshot = useCallback((order: Order) => {
    const snapshot: TrackedOrderSnapshot = {
      id: order.id,
      zone: order.zone,
      totalEur: order.totalEur,
      createdAt: order.createdAt,
    };
    writeStorage(STORAGE_KEYS.trackedSnapshot, snapshot);
    setTrackedOrderSnapshot(snapshot);
  }, []);

  const refreshTrackedOrder = useCallback(
    async (orderId?: string): Promise<boolean> => {
      const targetId = orderId ?? activeOrderIdRef.current;
      if (!targetId) return false;

      // A failed manual lookup must not wipe the order this device is already
      // tracking — only refreshes of the active order may clear tracking.
      const isManualLookup = orderId !== undefined && orderId !== activeOrderIdRef.current;
      const clearTracking = (): boolean => {
        if (!isManualLookup && activeOrderIdRef.current !== null) persistTrackedOrderId(null);
        return false;
      };

      if (useDb && supabase) {
        const { data, error } = await supabase.rpc('get_order_status', {
          p_order_id: targetId,
        });
        if (error) return false; // Transient failure: keep the last known status.
        const row = Array.isArray(data) ? (data[0] ?? null) : (data ?? null);
        const tracked = rpcRowToTrackedStatus(row, targetId);
        if (tracked === null) return clearTracking();
        if (Date.now() - new Date(tracked.createdAt).getTime() > TRACKED_ORDER_MAX_AGE_MS) {
          return clearTracking();
        }
        setTrackedOrderStatus(tracked);
        if (isManualLookup) persistTrackedOrderId(targetId);
        return true;
      }

      // Fallback mode: the local orders list is the source of truth.
      const target = ordersRef.current.find((o) => o.id === targetId);
      if (!target) return clearTracking();
      if (Date.now() - new Date(target.createdAt).getTime() > TRACKED_ORDER_MAX_AGE_MS) {
        return clearTracking();
      }
      setTrackedOrderStatus({
        id: target.id,
        status: target.status,
        isPaid: target.isPaid,
        createdAt: target.createdAt,
      });
      if (isManualLookup) persistTrackedOrderId(targetId);
      return true;
    },
    [useDb, persistTrackedOrderId]
  );

  const refreshTrackedOrderRef = useRef(refreshTrackedOrder);
  refreshTrackedOrderRef.current = refreshTrackedOrder;

  // While an active order is tracked, poll every 15s and resync on focus so
  // the customer sees status flips within seconds of the kitchen acting.
  const trackedStatus = trackedOrderStatus?.status ?? null;
  useEffect(() => {
    if (!activeOrderId) return;
    const resync = () => {
      if (document.visibilityState !== 'visible') return;
      void refreshTrackedOrderRef.current();
    };
    if (!trackedStatus || !ACTIVE_TRACKED_STATUSES.includes(trackedStatus)) return;
    const interval = window.setInterval(() => {
      void refreshTrackedOrderRef.current();
    }, 15000);
    document.addEventListener('visibilitychange', resync);
    window.addEventListener('focus', resync);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', resync);
      window.removeEventListener('focus', resync);
    };
  }, [activeOrderId, trackedStatus]);

  // Initial fetch on mount / after a fresh submit (before any status exists).
  useEffect(() => {
    if (!activeOrderId) return;
    if (trackedOrderStatus !== null) return;
    void refreshTrackedOrderRef.current();
  }, [activeOrderId, trackedOrderStatus === null]);

  // Fallback mode: local admin actions mutate `orders` synchronously in this
  // tab, so mirror the tracked order's snapshot immediately (no wait for poll).
  useEffect(() => {
    if (useDb) return;
    const id = activeOrderIdRef.current;
    if (!id) return;
    const target = ordersRef.current.find((o) => o.id === id);
    if (!target) return;
    setTrackedOrderStatus({
      id: target.id,
      status: target.status,
      isPaid: target.isPaid,
      createdAt: target.createdAt,
    });
  }, [useDb, orders]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      writeSoundPreference(next);
      return next;
    });
  }, []);

  const dismissNewOrderAlert = useCallback(() => {
    setNewOrderAlertCount(0);
    setNewOrderAlertSummaries([]);
  }, []);

  const [orderRef, setOrderRef] = useState(() => randomOrderRef());
  const refreshInFlight = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const refreshAdminOrdersRef = useRef<(() => Promise<void>) | null>(null);
  const refreshAdminEventInquiriesRef = useRef<(() => Promise<void>) | null>(null);
  const eventsRefreshInFlight = useRef(false);

  // Cart stays localStorage-only in both modes.
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.cart && e.newValue) {
        setCart(JSON.parse(e.newValue));
      } else if (!useDb && e.key === STORAGE_KEYS.settings && e.newValue) {
        setSettings(JSON.parse(e.newValue));
      } else if (!useDb && e.key === STORAGE_KEYS.orders && e.newValue) {
        setOrders(sanitizeOrders(JSON.parse(e.newValue)));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [useDb]);

  // True once the real open/closed status has arrived (Supabase row applied).
  // Fallback mode reads settings synchronously from localStorage, so it is
  // ready immediately. Gate the hero status pill on this to stop the
  // Open→Sold Out flicker on first render / refresh when the kitchen is closed.
  const [settingsLoaded, setSettingsLoaded] = useState(() => !useDb);

  const applySettingsRow = useCallback((row: Partial<DbSettingsRow> | null) => {
    if (!row) return;
    setSettingsLoaded(true);
    setSettings({
      isOpen: rawIsOpen(row.is_open),
      zone1MinEur: finiteOrDefault(
        row.zone1_min_eur,
        DEFAULT_SETTINGS.zone1MinEur
      ),
      // zone2_min_gbp is a legacy GBP column — convert to the EUR the UI uses.
      zone2MinEur: Math.round(
        finiteOrDefault(
          row.zone2_min_gbp,
          DEFAULT_SETTINGS.zone2MinEur / LEGACY_EUR_TO_GBP
        ) / LEGACY_EUR_TO_GBP
      ),
      pausedTowns: pausedTownsFromLegacyZones(
        row.paused_towns,
        row.zone1_open,
        row.zone2_open
      ),
    });
  }, []);

  const fetchSettingsRow = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .single();
    if (data) applySettingsRow(data as DbSettingsRow);
  }, [applySettingsRow]);

  const fetchMenuItems = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from('menu_items')
      .select('*')
      .order('sort_order', { ascending: true });
    if (data) setMenuItems((data as DbMenuItemRow[]).map(rowToMenuItem));
  }, []);

  // Supabase mode: load + live-subscribe to menu_items so availability
  // toggles, new dishes, and reorders update every open storefront tab live.
  useEffect(() => {
    if (!useDb || !supabase) return;
    const db = supabase;

    void fetchMenuItems();

    const channel = db
      .channel('menu-items')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_items' },
        () => {
          // INSERT/UPDATE/DELETE all land here; a refetch is cheaper and
          // safer than diffing payloads (keeps sort_order authoritative).
          void fetchMenuItems();
        }
      )
      .subscribe();

    const resyncMenu = () => {
      if (document.visibilityState !== 'visible') return;
      void fetchMenuItems();
    };
    document.addEventListener('visibilitychange', resyncMenu);
    window.addEventListener('focus', resyncMenu);

    return () => {
      document.removeEventListener('visibilitychange', resyncMenu);
      window.removeEventListener('focus', resyncMenu);
      db.removeChannel(channel);
    };
  }, [useDb, fetchMenuItems]);

  // Supabase mode: load + live-subscribe to store_settings (row id = 1).
  useEffect(() => {
    if (!useDb || !supabase) return;
    const db = supabase;

    void fetchSettingsRow();

    const channel = db
      .channel('store-settings')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'store_settings',
          filter: 'id=eq.1',
        },
        (payload) => {
          if (payload.new) applySettingsRow(payload.new as DbSettingsRow);
        }
      )
      .subscribe();

    // Re-sync settings when the tab wakes up or returns to the foreground,
    // so customers coming back from a backgrounded mobile tab immediately
    // see the current open/closed state even if a realtime event was missed.
    const resyncSettings = () => {
      if (document.visibilityState !== 'visible') return;
      void fetchSettingsRow();
    };
    document.addEventListener('visibilitychange', resyncSettings);
    window.addEventListener('focus', resyncSettings);

    return () => {
      document.removeEventListener('visibilitychange', resyncSettings);
      window.removeEventListener('focus', resyncSettings);
      db.removeChannel(channel);
    };
  }, [useDb, applySettingsRow, fetchSettingsRow]);

  const pushAdminSettings = useCallback(
    (merged: StoreSettings) => {
      if (!supabase) return;
      supabase
        .rpc('admin_update_settings', {
          admin_pin: verifiedPin ?? '',
          p_is_open: merged.isOpen,
          p_zone1_min: merged.zone1MinEur,
          // Legacy p_zone2_min arg stores GBP — convert from the EUR input.
          p_zone2_min: Math.round(merged.zone2MinEur * LEGACY_EUR_TO_GBP),
          p_paused_towns: merged.pausedTowns,
          // Keep the legacy coarse zone columns in sync with the town grid:
          // Zone 1 is paused when La Línea is, Zone 2 when every Zone 2 town is.
          p_zone1_open: !merged.pausedTowns.includes('la-linea'),
          p_zone2_open: !ZONE2_TOWN_IDS.every((id) => merged.pausedTowns.includes(id)),
        })
        .then(({ error }) => {
          if (error) {
            // Invalid/expired PIN or RPC failure: drop session, realtime resyncs.
            writeSessionPin(null);
            setVerifiedPin(null);
          }
        });
    },
    [verifiedPin]
  );

  const updateSettings = useCallback(
    (next: Partial<StoreSettings>) => {
      if (useDb && supabase) {
        const merged = { ...settingsRef.current, ...next };
        settingsRef.current = merged;
        setSettings(merged);
        pushAdminSettings(merged);
        return;
      }
      setSettings((prev) => {
        const updated = { ...prev, ...next };
        writeStorage(STORAGE_KEYS.settings, updated);
        return updated;
      });
    },
    [useDb, pushAdminSettings]
  );

  const toggleStoreOpen = useCallback(() => {
    if (useDb && supabase) {
      const merged = { ...settingsRef.current, isOpen: !settingsRef.current.isOpen };
      settingsRef.current = merged;
      setSettings(merged);
      pushAdminSettings(merged);
      return;
    }
    setSettings((prev) => {
      const updated = { ...prev, isOpen: !prev.isOpen };
      writeStorage(STORAGE_KEYS.settings, updated);
      return updated;
    });
  }, [useDb, pushAdminSettings]);

  // Mirror of menuItems for synchronous reorder computations.
  const menuItemsRef = useRef(menuItems);
  menuItemsRef.current = menuItems;

  const commitFallbackMenu = useCallback((updated: MenuItem[]) => {
    setMenuItems(updated);
    writeStorage(STORAGE_KEYS.menu, updated);
  }, []);

  const upsertMenuItem = useCallback(
    (item: MenuItem) => {
      if (useDb && supabase) {
        // Optimistic: apply locally now; realtime/refetch re-syncs on error.
        setMenuItems((prev) => {
          const exists = prev.some((m) => m.id === item.id);
          const next = exists
            ? prev.map((m) => (m.id === item.id ? item : m))
            : [...prev, item];
          return [...next].sort((a, b) => a.sortOrder - b.sortOrder);
        });
        void supabase
          .rpc('admin_upsert_menu_item', {
            admin_pin: verifiedPin ?? '',
            p_id: item.id,
            p_name: item.name,
            p_category: item.category,
            p_category_label: item.categoryLabel,
            p_pieces: item.pieces,
            p_description: item.description,
            p_price_eur: item.priceEur,
            // Legacy p_price_gbp arg is required by the RPC signature — keep a
            // derived GBP value in the legacy column, never surfaced in the UI.
            p_price_gbp: Number((item.priceEur * LEGACY_EUR_TO_GBP).toFixed(2)),
            p_image_url: item.imageUrl || null,
            p_is_available: item.isAvailable,
            p_sort_order: item.sortOrder,
          })
          .then(({ error }) => {
            if (error) void fetchMenuItems();
          });
        return;
      }
      const prev = menuItemsRef.current;
      const exists = prev.some((m) => m.id === item.id);
      const next = (
        exists ? prev.map((m) => (m.id === item.id ? item : m)) : [...prev, item]
      ).sort((a, b) => a.sortOrder - b.sortOrder);
      commitFallbackMenu(next);
    },
    [useDb, verifiedPin, fetchMenuItems, commitFallbackMenu]
  );

  const deleteMenuItem = useCallback(
    (id: string) => {
      if (useDb && supabase) {
        setMenuItems((prev) => prev.filter((m) => m.id !== id));
        void supabase
          .rpc('admin_delete_menu_item', { admin_pin: verifiedPin ?? '', p_id: id })
          .then(({ error }) => {
            if (error) void fetchMenuItems();
          });
        return;
      }
      commitFallbackMenu(menuItemsRef.current.filter((m) => m.id !== id));
    },
    [useDb, verifiedPin, fetchMenuItems, commitFallbackMenu]
  );

  const moveMenuItem = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const ordered = [...menuItemsRef.current].sort(
        (a, b) => a.sortOrder - b.sortOrder
      );
      const index = ordered.findIndex((m) => m.id === id);
      if (index === -1) return;
      const target = direction === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= ordered.length) return;
      [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
      // Reassign 1..N so sort order stays dense and authoritative.
      const reordered = ordered.map((item, i) => ({ ...item, sortOrder: i + 1 }));
      const pIds = reordered.map((item) => item.id);

      if (useDb && supabase) {
        setMenuItems(reordered);
        void supabase
          .rpc('admin_reorder_menu', { admin_pin: verifiedPin ?? '', p_ids: pIds })
          .then(({ error }) => {
            if (error) void fetchMenuItems();
          });
        return;
      }
      commitFallbackMenu(reordered);
    },
    [useDb, verifiedPin, fetchMenuItems, commitFallbackMenu]
  );

  const updateAddress = useCallback((nextAddress: string) => {
    setAddress(nextAddress);
    // Typing an address takes over zone detection from any selected chip.
    setSelectedZoneStreet(null);
  }, []);

  const selectZoneStreet = useCallback((street: string | null) => {
    setSelectedZoneStreet(street);
  }, []);

  const addToCart = useCallback((item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.itemId === item.id);
      const updated = existing
        ? prev.map((c) => (c.itemId === item.id ? { ...c, qty: c.qty + 1 } : c))
        : [
            ...prev,
            {
              itemId: item.id,
              name: item.name,
              pieces: item.pieces,
              priceEur: item.priceEur,
              qty: 1,
            },
          ];
      writeStorage(STORAGE_KEYS.cart, updated);
      return updated;
    });
  }, []);

  const adjustCartQty = useCallback((itemId: string, delta: number) => {
    setCart((prev) => {
      const updated = prev
        .map((c) => (c.itemId === itemId ? { ...c, qty: Math.max(0, c.qty + delta) } : c))
        .filter((c) => c.qty > 0);
      writeStorage(STORAGE_KEYS.cart, updated);
      return updated;
    });
  }, []);

  // Zone detection source: the selected quick-street chip wins until the
  // customer types an address; then the typed text drives detection again.
  const zoneSource = selectedZoneStreet ?? address;
  const detectedTown = detectTownFromAddress(zoneSource);
  const detectedZone = townZone(detectedTown);
  const activeZoneMinEur = detectedZone === 2 ? settings.zone2MinEur : settings.zone1MinEur;

  const clearCart = useCallback(() => {
    setCart([]);
    writeStorage(STORAGE_KEYS.cart, []);
  }, []);

  const submitOrder = useCallback(
    async (payload: {
      customerName: string;
      customerPhone?: string;
      paymentMethod: PaymentMethodId;
      orderRef: string;
      cutleryCount: number;
      pinUrl?: string;
    }): Promise<Order | null> => {
      const zone = detectedZone;
      const totalEur = cart.reduce((sum, item) => sum + item.priceEur * item.qty, 0);
      const cutleryNote =
        payload.cutleryCount === 0
          ? 'No cutlery'
          : `Cutlery for ${Math.max(0, Math.min(12, payload.cutleryCount))}`;
      const itemsSummary = `${cart
        .map((item) => `${item.qty}x ${item.name}`)
        .join(', ')} · ${cutleryNote}`;
      // Pin URL rides inside the address string (no DB migration needed):
      // `${address} · https://maps.google.com/?q=...` — AdminPanel splits it.
      const storedAddress = payload.pinUrl
        ? `${address.trim()} · ${payload.pinUrl}`
        : address.trim();

      const buildOrder = (id: string): Order => ({
        id,
        customerName: payload.customerName.trim() || 'Guest Customer',
        customerPhone: payload.customerPhone?.trim() || undefined,
        address: storedAddress,
        zone,
        paymentMethod: payload.paymentMethod,
        itemsSummary,
        totalEur: Number(totalEur.toFixed(2)),
        status: 'pending',
        isPaid: false,
        createdAt: new Date().toISOString(),
      });

      const setCartEmpty = () => {
        setCart([]);
        writeStorage(STORAGE_KEYS.cart, []);
      };

      if (useDb && supabase) {
        // Await the insert so checkout failures (e.g. the store was just
        // closed while the customer was paying) surface before confirmation.
        // Duplicate-ref retries (23505) get a fresh random ref (max 5 tries);
        // the shown ref may then differ from the stored one — rare, accepted.
        const insertRow = (order: Order) => ({
          id: order.id,
          customer_name: order.customerName,
          // The provisioned table stores the customer contact in customer_email;
          // the storefront now collects a mobile phone number instead.
          customer_email: order.customerPhone ?? null,
          address: order.address,
          zone: order.zone,
          payment_method: order.paymentMethod,
          items_summary: order.itemsSummary,
          total_eur: order.totalEur,
          // Legacy NOT NULL columns the live orders table still requires:
          // total_gbp keeps a derived GBP total, currency_display is always EUR.
          total_gbp: Number((order.totalEur * LEGACY_EUR_TO_GBP).toFixed(2)),
          currency_display: 'EUR',
          status: 'pending' as const,
          is_paid: false,
          created_at: order.createdAt,
        });

        let id = payload.orderRef;
        let inserted = false;
        for (let attempt = 0; attempt < 5; attempt++) {
          const { error } = await supabase.from('orders').insert(insertRow(buildOrder(id)));
          if (!error) {
            inserted = true;
            break;
          }
          if (error.code !== '23505') break;
          id = randomOrderRef();
        }

        if (!inserted) {
          // Insert rejected: re-fetch store settings so the UI flips to
          // Sold Out, and signal failure to the checkout UI.
          await fetchSettingsRow();
          return null;
        }

        const newOrder = buildOrder(id);
        persistTrackedOrderId(newOrder.id);
        writeTrackedSnapshot(newOrder);
        setTrackedOrderStatus({
          id: newOrder.id,
          status: newOrder.status,
          isPaid: newOrder.isPaid,
          createdAt: newOrder.createdAt,
        });
        setOrderRef(randomOrderRef());
        setCartEmpty();
        return newOrder;
      }

      const newOrder = buildOrder(payload.orderRef);
      setOrders((prev) => {
        const updated = [newOrder, ...prev];
        writeStorage(STORAGE_KEYS.orders, updated);
        return updated;
      });
      persistTrackedOrderId(newOrder.id);
      writeTrackedSnapshot(newOrder);
      setTrackedOrderStatus({
        id: newOrder.id,
        status: newOrder.status,
        isPaid: newOrder.isPaid,
        createdAt: newOrder.createdAt,
      });
      setOrderRef(randomOrderRef());
      setCartEmpty();
      return newOrder;
    },
    [address, cart, useDb, detectedZone, fetchSettingsRow, persistTrackedOrderId, writeTrackedSnapshot]
  );

  const setOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      // An order can only go out for delivery once its payment is confirmed.
      const target = ordersRef.current.find((o) => o.id === orderId);
      if (status === 'out_for_delivery' && target && !target.isPaid) {
        return;
      }
      if (useDb && supabase) {
        // Optimistic: apply locally now, resync from the server if the RPC fails.
        setOrders((prev) =>
          prev.map((order) => (order.id === orderId ? { ...order, status } : order))
        );
        supabase
          .rpc('admin_set_order_status', {
            admin_pin: verifiedPin ?? '',
            order_id: orderId,
            new_status: status,
          })
          .then(({ error }) => {
            if (error) {
              // Resync from server (bad PIN, race, etc.)
              void refreshAdminOrdersRef.current?.();
            }
          });
        return;
      }
      setOrders((prev) => {
        const updated = prev.map((order) =>
          order.id === orderId ? { ...order, status } : order
        );
        writeStorage(STORAGE_KEYS.orders, updated);
        return updated;
      });
    },
    [useDb, verifiedPin]
  );

  const markOrderPaid = useCallback(
    (orderId: string) => {
      if (useDb && supabase) {
        // Optimistic: apply locally now, resync from the server if the RPC fails.
        setOrders((prev) =>
          prev.map((order) =>
            order.id === orderId ? { ...order, isPaid: true } : order
          )
        );
        supabase
          .rpc('admin_mark_order_paid', {
            admin_pin: verifiedPin ?? '',
            order_id: orderId,
          })
          .then(({ error }) => {
            if (error) {
              // Resync from server (bad PIN, race, etc.)
              void refreshAdminOrdersRef.current?.();
            }
          });
        return;
      }
      setOrders((prev) => {
        const updated = prev.map((order) =>
          order.id === orderId ? { ...order, isPaid: true } : order
        );
        writeStorage(STORAGE_KEYS.orders, updated);
        return updated;
      });
    },
    [useDb, verifiedPin]
  );

  // Storefront form: persist a private-event inquiry. Supabase mode inserts
  // into event_inquiries (anon insert is RLS-allowed); fallback mode stores
  // on this device so the #kitchen tab can still read it.
  const submitEventInquiry = useCallback(
    async (draft: EventInquiryDraft): Promise<boolean> => {
      const id = randomEventRef();
      const inquiry: EventInquiry = {
        id,
        fullName: draft.fullName.trim(),
        contact: draft.contact.trim(),
        eventDate: draft.eventDate,
        guests: draft.guests,
        experienceType: draft.experienceType,
        notes: draft.notes.trim(),
        status: 'new',
        createdAt: new Date().toISOString(),
      };

      if (useDb && supabase) {
        const insertRow = () => ({
          id: inquiry.id,
          full_name: inquiry.fullName,
          contact: inquiry.contact,
          event_date: inquiry.eventDate,
          guests: inquiry.guests,
          experience_type: inquiry.experienceType,
          notes: inquiry.notes || null,
          status: 'new' as const,
          created_at: inquiry.createdAt,
        });
        for (let attempt = 0; attempt < 5; attempt++) {
          const { error } = await supabase.from('event_inquiries').insert(insertRow());
          if (!error) return true;
          if (error.code !== '23505') return false;
          // Duplicate id (23505): retry with a fresh random ref.
          inquiry.id = randomEventRef();
        }
        return false;
      }

      setEventInquiries((prev) => {
        const updated = [inquiry, ...prev];
        writeStorage(STORAGE_KEYS.eventInquiries, updated);
        return updated;
      });
      return true;
    },
    [useDb]
  );

  // Owner action in the #kitchen Events tab: move an inquiry between
  // New / Replied / Booked / Archived.
  const setEventInquiryStatus = useCallback(
    (inquiryId: string, status: EventInquiryStatus) => {
      if (useDb && supabase) {
        setEventInquiries((prev) =>
          prev.map((e) => (e.id === inquiryId ? { ...e, status } : e))
        );
        supabase
          .rpc('admin_update_event_status', {
            admin_pin: verifiedPin ?? '',
            p_id: inquiryId,
            p_status: status,
          })
          .then(({ error }) => {
            if (error) void refreshAdminEventInquiriesRef.current?.();
          });
        return;
      }
      setEventInquiries((prev) => {
        const updated = prev.map((e) =>
          e.id === inquiryId ? { ...e, status } : e
        );
        writeStorage(STORAGE_KEYS.eventInquiries, updated);
        return updated;
      });
    },
    [useDb, verifiedPin]
  );

  const lockAdmin = useCallback(() => {
    setVerifiedPin(null);
    writeSessionPin(null);
    seenOrderIdsRef.current = null;
    seenEventIdsRef.current = null;
    if (useDb) {
      setOrders([]);
      setEventInquiries([]);
    }
  }, [useDb]);

  // Called on every admin orders fetch. The first fetch after unlocking only
  // seeds the seen-set silently; later unknown IDs raise the alert + chime.
  const absorbFetchedOrders = useCallback((nextOrders: Order[]) => {
    const seen = seenOrderIdsRef.current;
    if (seen === null) {
      seenOrderIdsRef.current = new Set(nextOrders.map((o) => o.id));
      return;
    }
    const fresh = nextOrders.filter((o) => !seen.has(o.id));
    if (fresh.length === 0) return;
    for (const o of fresh) seen.add(o.id);
    setNewOrderAlertCount((count) => count + fresh.length);
    setNewOrderAlertSummaries((prev) =>
      [
        ...prev,
        ...fresh.map((o) => `${o.customerName} · ${o.itemsSummary}`),
      ].slice(-5)
    );
    if (soundEnabledRef.current) playNewOrderChime();
  }, []);

  // Event inquiries raise the same kitchen alert as orders, prefixed so the
  // owner can tell a private-event request apart from a delivery order.
  const absorbFetchedEventInquiries = useCallback((next: EventInquiry[]) => {
    const seen = seenEventIdsRef.current;
    if (seen === null) {
      seenEventIdsRef.current = new Set(next.map((e) => e.id));
      return;
    }
    const fresh = next.filter((e) => e.status === 'new' && !seen.has(e.id));
    if (fresh.length === 0) return;
    for (const e of fresh) seen.add(e.id);
    setNewOrderAlertCount((count) => count + fresh.length);
    setNewOrderAlertSummaries((prev) =>
      [
        ...prev,
        ...fresh.map(
          (e) => `Event: ${e.fullName} · ${e.experienceType} · ${e.eventDate}`
        ),
      ].slice(-5)
    );
    if (soundEnabledRef.current) playNewOrderChime();
  }, []);

  const refreshAdminEventInquiries = useCallback(async () => {
    if (!useDb || !supabase || !verifiedPin) return;
    if (eventsRefreshInFlight.current) return;
    eventsRefreshInFlight.current = true;
    try {
      const { data, error } = await supabase.rpc('admin_get_event_inquiries', {
        admin_pin: verifiedPin,
      });
      if (error) {
        if (
          error.message?.toLowerCase().includes('invalid pin') ||
          error.code === 'P0001'
        ) {
          lockAdmin();
        }
        return;
      }
      const fetched = ((data ?? []) as DbEventInquiryRow[]).map(rowToEventInquiry);
      setEventInquiries(fetched);
      absorbFetchedEventInquiries(fetched);
    } finally {
      eventsRefreshInFlight.current = false;
    }
  }, [useDb, verifiedPin, lockAdmin, absorbFetchedEventInquiries]);

  refreshAdminEventInquiriesRef.current = refreshAdminEventInquiries;

  const refreshAdminOrders = useCallback(async () => {
    if (!useDb || !supabase || !verifiedPin) return;
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    try {
      const { data, error } = await supabase.rpc('admin_get_orders', {
        admin_pin: verifiedPin,
      });
      if (error) {
        if (
          error.message?.toLowerCase().includes('invalid pin') ||
          error.code === 'P0001'
        ) {
          lockAdmin();
        }
        return;
      }
      const fetched = ((data ?? []) as DbOrderRow[]).map(rowToOrder);
      setOrders(fetched);
      absorbFetchedOrders(fetched);
    } finally {
      refreshInFlight.current = false;
    }
  }, [useDb, verifiedPin, lockAdmin, absorbFetchedOrders]);

  refreshAdminOrdersRef.current = refreshAdminOrders;

  const unlockAdmin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (useDb && supabase) {
        const { data, error } = await supabase.rpc('admin_get_orders', {
          admin_pin: pin,
        });
        if (error) {
          writeSessionPin(null);
          setVerifiedPin(null);
          return false;
        }
        writeSessionPin(pin);
        setVerifiedPin(pin);
        const fetched = ((data ?? []) as DbOrderRow[]).map(rowToOrder);
        seenOrderIdsRef.current = new Set(fetched.map((o) => o.id));
        setOrders(fetched);
        // Seed the event-inquiry seen-set silently on unlock, same as orders,
        // so the first admin fetch doesn't fire a chime for older inquiries.
        const { data: events } = await supabase.rpc('admin_get_event_inquiries', {
          admin_pin: pin,
        });
        const fetchedEvents = ((events ?? []) as DbEventInquiryRow[]).map(
          rowToEventInquiry
        );
        seenEventIdsRef.current = new Set(fetchedEvents.map((e) => e.id));
        setEventInquiries(fetchedEvents);
        return true;
      }
      // Fallback mode: dev PIN, orders already loaded from localStorage.
      if (pin === DEV_ADMIN_PIN) {
        writeSessionPin(pin);
        setVerifiedPin(pin);
        return true;
      }
      return false;
    },
    [useDb]
  );

  // Realtime + ~20s polling net for orders while the panel is unlocked.
  useEffect(() => {
    if (!useDb || !supabase || !adminUnlocked) return;
    const db = supabase;

    void refreshAdminOrders();
    void refreshAdminEventInquiriesRef.current?.();

    const channel = db
      .channel('orders-admin')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          void refreshAdminOrders();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'event_inquiries' },
        () => {
          void refreshAdminEventInquiriesRef.current?.();
        }
      )
      .subscribe();

    // Fast polling net for orders while the panel is unlocked, so the chime
    // fires within seconds of a new order even if realtime drops an event.
    const interval = window.setInterval(() => {
      void refreshAdminOrders();
      void refreshAdminEventInquiriesRef.current?.();
    }, 8000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshAdminOrders();
        void refreshAdminEventInquiriesRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      void db.removeChannel(channel);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [useDb, adminUnlocked, refreshAdminOrders]);

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const cartTotalEur = cart.reduce((sum, i) => sum + i.priceEur * i.qty, 0);

  return {
    settings,
    settingsLoaded,
    orders,
    eventInquiries,
    submitEventInquiry,
    setEventInquiryStatus,
    cart,
    menuItems,
    upsertMenuItem,
    deleteMenuItem,
    moveMenuItem,
    address,
    zoneSource,
    detectedZone,
    activeZoneMinEur,
    cartCount,
    cartTotalEur,
    nextOrderRef: orderRef,
    adminUnlocked,
    verifiedPin,
    unlockAdmin,
    lockAdmin,
    soundEnabled,
    toggleSound,
    newOrderAlertCount,
    newOrderAlertSummaries,
    dismissNewOrderAlert,
    updateSettings,
    toggleStoreOpen,
    updateAddress,
    selectZoneStreet,
    addToCart,
    adjustCartQty,
    clearCart,
    submitOrder,
    setOrderStatus,
    markOrderPaid,
    activeOrderId,
    trackedOrderStatus,
    trackedOrderSnapshot,
    refreshTrackedOrder,
    clearTrackedOrder,
  };
}
