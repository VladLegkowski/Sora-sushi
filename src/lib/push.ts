import { supabase } from './supabase';

export type PushState =
  | 'unsupported'
  | 'ios-needs-install'
  | 'default'
  | 'granted'
  | 'denied';

/** iOS Safari only exposes web push once the site is added to the Home
 * Screen (16.4+). `window.navigator.standalone` is WebKit's own flag that is
 * true exactly when the page runs from the home-screen icon. */
function isIosSafari(): boolean {
  const ua = window.navigator.userAgent;
  const isIosDevice = /iPhone|iPad|iPod/i.test(ua);
  // iPadOS 13+ masquerades as desktop Safari — touch-capable "Mac" gives it away.
  const isIpadDesktopUa =
    /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
  return isIosDevice || isIpadDesktopUa;
}

export async function getPushState(): Promise<PushState> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return 'unsupported';
  }
  if (isIosSafari() && !(window.navigator as Navigator & { standalone?: boolean }).standalone) {
    return 'ios-needs-install';
  }
  // Permission alone is not enough: a browser that granted notifications
  // earlier (e.g. during old testing) must still create a push subscription,
  // otherwise the green pill would lie and no pushes would ever arrive.
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'default';
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    const existing = registration ? await registration.pushManager.getSubscription() : null;
    return existing ? 'granted' : 'default';
  } catch {
    return 'default';
  }
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration> {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Service workers are not supported in this browser');
  }
  return navigator.serviceWorker.register('/sw.js');
}

// RFC 8291 keys arrive as base64url; the Web Push API wants raw bytes.
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export async function subscribeToPush(adminPin: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured');
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  if (!vapidPublicKey) throw new Error('Push alerts are not configured (missing VAPID key)');

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was not granted');
  }

  const registration = await registerServiceWorker();
  // subscribe() reuses an existing matching subscription instead of churning keys.
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
  });

  const { error } = await supabase.rpc('admin_save_push_subscription', {
    admin_pin: adminPin,
    subscription: subscription.toJSON(),
  });
  if (error) throw error;
}
