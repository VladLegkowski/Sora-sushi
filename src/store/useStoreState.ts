import { useCallback, useEffect, useState } from 'react';
import { EUR_TO_GBP, INITIAL_CART_ITEMS, INITIAL_ORDERS } from '../data/menuData';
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

const DEFAULT_SETTINGS: StoreSettings = {
  isOpen: true,
  zone1MinEur: 25,
  zone2MinGbp: 30,
};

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

export function detectZoneFromAddress(address: string): DeliveryZoneId {
  const lower = address.toLowerCase();
  if (
    lower.includes('gibraltar') ||
    lower.includes('main st') ||
    lower.includes('campamento') ||
    lower.includes('san roque') ||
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
  const [settings, setSettings] = useState<StoreSettings>(() =>
    readStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    readStorage(STORAGE_KEYS.orders, INITIAL_ORDERS)
  );
  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage(STORAGE_KEYS.cart, INITIAL_CART_ITEMS)
  );
  const [address, setAddress] = useState<string>(() =>
    readStorage(STORAGE_KEYS.address, 'Calle Real 42, La Línea')
  );

  // Sync across tabs if user opens Storefront and Admin simultaneously
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.settings && e.newValue) {
        setSettings(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.orders && e.newValue) {
        setOrders(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.cart && e.newValue) {
        setCart(JSON.parse(e.newValue));
      } else if (e.key === STORAGE_KEYS.address && e.newValue) {
        setAddress(JSON.parse(e.newValue));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const updateSettings = useCallback((next: Partial<StoreSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...next };
      writeStorage(STORAGE_KEYS.settings, updated);
      return updated;
    });
  }, []);

  const toggleStoreOpen = useCallback(() => {
    setSettings((prev) => {
      const updated = { ...prev, isOpen: !prev.isOpen };
      writeStorage(STORAGE_KEYS.settings, updated);
      return updated;
    });
  }, []);

  const updateAddress = useCallback((nextAddress: string) => {
    setAddress(nextAddress);
    writeStorage(STORAGE_KEYS.address, nextAddress);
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

  const clearCart = useCallback(() => {
    setCart([]);
    writeStorage(STORAGE_KEYS.cart, []);
  }, []);

  const submitOrder = useCallback(
    (payload: {
      customerName: string;
      customerEmail?: string;
      paymentMethod: PaymentMethodId;
      orderRef: string;
    }): Order => {
      const zone = detectZoneFromAddress(address);
      const totalEur = cart.reduce((sum, item) => sum + item.priceEur * item.qty, 0);
      const totalGbp = cart.reduce((sum, item) => sum + item.priceGbp * item.qty, 0);
      const itemsSummary = cart.map((item) => `${item.qty}x ${item.name}`).join(', ');

      const newOrder: Order = {
        id: payload.orderRef,
        customerName: payload.customerName.trim() || 'Guest Customer',
        customerEmail: payload.customerEmail?.trim() || undefined,
        address: address.trim() || 'Calle Real 42, La Línea',
        zone,
        paymentMethod: payload.paymentMethod,
        itemsSummary,
        totalEur: Number(totalEur.toFixed(2)),
        totalGbp: Number(totalGbp.toFixed(2)),
        currencyDisplay: zone === 2 ? 'GBP' : 'EUR',
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      setOrders((prev) => {
        const updated = [newOrder, ...prev];
        writeStorage(STORAGE_KEYS.orders, updated);
        return updated;
      });
      setCart([]);
      writeStorage(STORAGE_KEYS.cart, []);
      return newOrder;
    },
    [address, cart]
  );

  const verifyOrder = useCallback((orderId: string) => {
    setOrders((prev) => {
      const updated = prev.map((order) =>
        order.id === orderId ? { ...order, status: 'verified' as const } : order
      );
      writeStorage(STORAGE_KEYS.orders, updated);
      return updated;
    });
  }, []);

  const detectedZone = detectZoneFromAddress(address);
  const zone2MinEur = Math.round(settings.zone2MinGbp / EUR_TO_GBP);
  const activeZoneMinEur = detectedZone === 2 ? zone2MinEur : settings.zone1MinEur;

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const cartTotalEur = cart.reduce((sum, i) => sum + i.priceEur * i.qty, 0);
  const cartTotalGbp = cart.reduce((sum, i) => sum + i.priceGbp * i.qty, 0);
  const nextOrderNumber = 409 + Math.max(0, orders.length - INITIAL_ORDERS.length);

  return {
    settings,
    orders,
    cart,
    address,
    detectedZone,
    zone2MinEur,
    activeZoneMinEur,
    cartCount,
    cartTotalEur,
    cartTotalGbp,
    nextOrderRef: `ML-${nextOrderNumber}`,
    updateSettings,
    toggleStoreOpen,
    updateAddress,
    addToCart,
    adjustCartQty,
    clearCart,
    submitOrder,
    verifyOrder,
  };
}
