import { useCallback, useEffect, useRef, useState } from 'react';
import { EUR_TO_GBP, INITIAL_CART_ITEMS, INITIAL_ORDERS } from '../data/menuData';
import { isSupabaseConfigured, supabase, DbOrderRow, rowToOrder } from '../lib/supabase';
import {
  CartItem,
  DeliveryZoneId,
  MenuItem,
  Order,
  PaymentMethodId,
  StoreSettings,
} from '../types';

const STORAGE_KEYS = {
  settings: 'sora_sushi_settings_v1',
  orders: 'sora_sushi_orders_v1',
  cart: 'sora_sushi_cart_v1',
  address: 'sora_sushi_address_v1',
};

const ADMIN_PIN_SESSION_KEY = 'sora_admin_pin';
// Fallback-only dev PIN. Never consulted when Supabase env vars are configured.
const DEV_ADMIN_PIN = '2468';

const DEFAULT_SETTINGS: StoreSettings = {
  isOpen: true,
  zone1MinEur: 25,
  zone2MinGbp: 30,
};

interface DbSettingsRow {
  id: number;
  is_open: boolean;
  zone1_min: number;
  zone2_min: number;
}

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
  return `ML-${1000 + Math.floor(Math.random() * 9000)}`;
}

function finiteOrDefault(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function rawIsOpen(value: unknown): boolean {
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS.isOpen;
}

// Never let NaN/undefined/garbage reach the UI — coerce to sane defaults.
function sanitizeSettings(value: unknown): StoreSettings {
  const raw = (value ?? {}) as Partial<StoreSettings>;
  return {
    isOpen: rawIsOpen(raw.isOpen),
    zone1MinEur: finiteOrDefault(raw.zone1MinEur, DEFAULT_SETTINGS.zone1MinEur),
    zone2MinGbp: finiteOrDefault(raw.zone2MinGbp, DEFAULT_SETTINGS.zone2MinGbp),
  };
}

export function detectZoneFromAddress(address: string): DeliveryZoneId {
  const lower = address.toLowerCase();
  if (
    lower.includes('gibraltar') ||
    lower.includes('main st') ||
    lower.includes('campamento') ||
    lower.includes('san roque') ||
    lower.includes('san roque club') ||
    lower.includes('alcaidesa') ||
    lower.includes('sotogrande') ||
    lower.includes('europa') ||
    lower.includes('ocean village')
  ) {
    return 2;
  }
  return 1;
}

export function useStoreState() {
  const useDb = isSupabaseConfigured && supabase !== null;

  const [settings, setSettings] = useState<StoreSettings>(() =>
    useDb
      ? DEFAULT_SETTINGS
      : sanitizeSettings(readStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS))
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    useDb ? [] : readStorage(STORAGE_KEYS.orders, INITIAL_ORDERS)
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage(STORAGE_KEYS.cart, INITIAL_CART_ITEMS)
  );
  // Address is intentionally not persisted or prefilled — starts empty each visit.
  const [address, setAddress] = useState('');
  // Quick-street zone chips select a zone WITHOUT filling the address input.
  const [selectedZoneStreet, setSelectedZoneStreet] = useState<string | null>(null);
  const [verifiedPin, setVerifiedPin] = useState<string | null>(() => readSessionPin());
  const adminUnlocked = verifiedPin !== null;

  const [orderRef, setOrderRef] = useState(() => randomOrderRef());
  const refreshInFlight = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const refreshAdminOrdersRef = useRef<(() => Promise<void>) | null>(null);

  // Cart stays localStorage-only in both modes.
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.cart && e.newValue) {
        setCart(JSON.parse(e.newValue));
      } else if (!useDb && e.key === STORAGE_KEYS.settings && e.newValue) {
        setSettings(JSON.parse(e.newValue));
      } else if (!useDb && e.key === STORAGE_KEYS.orders && e.newValue) {
        setOrders(JSON.parse(e.newValue));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [useDb]);

  const applySettingsRow = useCallback((row: Partial<DbSettingsRow> | null) => {
    if (!row) return;
    setSettings({
      isOpen: rawIsOpen(row.is_open),
      zone1MinEur: finiteOrDefault(row.zone1_min, DEFAULT_SETTINGS.zone1MinEur),
      zone2MinGbp: finiteOrDefault(row.zone2_min, DEFAULT_SETTINGS.zone2MinGbp),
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
          p_zone2_min: merged.zone2MinGbp,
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
              priceGbp: item.priceGbp,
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
  const detectedZone = detectZoneFromAddress(zoneSource);
  const zone2MinEur = Math.round(settings.zone2MinGbp / EUR_TO_GBP);
  const activeZoneMinEur = detectedZone === 2 ? zone2MinEur : settings.zone1MinEur;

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
    }): Promise<Order | null> => {
      const zone = detectedZone;
      const totalEur = cart.reduce((sum, item) => sum + item.priceEur * item.qty, 0);
      const totalGbp = cart.reduce((sum, item) => sum + item.priceGbp * item.qty, 0);
      const itemsSummary = cart.map((item) => `${item.qty}x ${item.name}`).join(', ');

      const buildOrder = (id: string): Order => ({
        id,
        customerName: payload.customerName.trim() || 'Guest Customer',
        customerPhone: payload.customerPhone?.trim() || undefined,
        address: address.trim(),
        zone,
        paymentMethod: payload.paymentMethod,
        itemsSummary,
        totalEur: Number(totalEur.toFixed(2)),
        totalGbp: Number(totalGbp.toFixed(2)),
        currencyDisplay: zone === 2 ? 'GBP' : 'EUR',
        status: 'pending',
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
          total_gbp: order.totalGbp,
          currency_display: order.currencyDisplay,
          status: 'pending' as const,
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
      setOrderRef(randomOrderRef());
      setCartEmpty();
      return newOrder;
    },
    [address, cart, useDb, detectedZone, fetchSettingsRow]
  );

  const verifyOrder = useCallback(
    (orderId: string) => {
      if (useDb && supabase) {
        supabase
          .rpc('admin_verify_order', { admin_pin: verifiedPin ?? '', order_id: orderId })
          .then(({ error }) => {
            if (error) {
              // Resync from server (bad PIN, race, etc.)
              void refreshAdminOrdersRef.current?.();
              return;
            }
            setOrders((prev) =>
              prev.map((order) =>
                order.id === orderId ? { ...order, status: 'verified' as const } : order
              )
            );
          });
        return;
      }
      setOrders((prev) => {
        const updated = prev.map((order) =>
          order.id === orderId ? { ...order, status: 'verified' as const } : order
        );
        writeStorage(STORAGE_KEYS.orders, updated);
        return updated;
      });
    },
    [useDb, verifiedPin]
  );

  const lockAdmin = useCallback(() => {
    setVerifiedPin(null);
    writeSessionPin(null);
    if (useDb) setOrders([]);
  }, [useDb]);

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
      setOrders(((data ?? []) as DbOrderRow[]).map(rowToOrder));
    } finally {
      refreshInFlight.current = false;
    }
  }, [useDb, verifiedPin, lockAdmin]);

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
        setOrders(((data ?? []) as DbOrderRow[]).map(rowToOrder));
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

    const channel = db
      .channel('orders-admin')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          void refreshAdminOrders();
        }
      )
      .subscribe();

    const interval = window.setInterval(() => {
      void refreshAdminOrders();
    }, 20000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refreshAdminOrders();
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
  const cartTotalGbp = cart.reduce((sum, i) => sum + i.priceGbp * i.qty, 0);

  return {
    settings,
    orders,
    cart,
    address,
    zoneSource,
    detectedZone,
    zone2MinEur,
    activeZoneMinEur,
    cartCount,
    cartTotalEur,
    cartTotalGbp,
    nextOrderRef: orderRef,
    adminUnlocked,
    unlockAdmin,
    lockAdmin,
    updateSettings,
    toggleStoreOpen,
    updateAddress,
    selectZoneStreet,
    addToCart,
    adjustCartQty,
    clearCart,
    submitOrder,
    verifyOrder,
  };
}
