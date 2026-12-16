import { useEffect } from 'react';

// iOS-safe body scroll lock for slide-over drawers.
//
// `overflow: hidden` on <body> alone does NOT stop touch scrolling on iOS
// Safari. The only reliable approach is `position: fixed` with a negative
// `top` equal to the current scroll offset, so the body is pinned and the
// page cannot move under the drawer. On unlock the inline styles are cleared
// and the exact scroll position is restored (instantly — no smooth jump,
// which the global `html { scroll-behavior: smooth }` would otherwise cause).
//
// Locks are ref-counted so back-to-back drawer transitions (CartDrawer ->
// OrderTrackerDrawer) don't release the lock while another drawer is open.
let lockCount = 0;
let lockedScrollY = 0;

function lockBody() {
  if (lockCount > 0) {
    lockCount += 1;
    return;
  }
  lockCount = 1;
  lockedScrollY = window.scrollY;

  const body = document.body;
  const html = document.documentElement;
  html.style.overscrollBehavior = 'none';
  body.style.position = 'fixed';
  body.style.top = `-${lockedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';
}

function unlockBody() {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0) return;

  const body = document.body;
  const html = document.documentElement;
  body.style.position = '';
  body.style.top = '';
  body.style.left = '';
  body.style.right = '';
  body.style.width = '';
  body.style.overflow = '';
  body.style.overscrollBehavior = '';
  html.style.overscrollBehavior = '';

  // Restore the exact scroll position instantly, bypassing the global
  // `scroll-behavior: smooth` that would animate the jump.
  const htmlPrev = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(0, lockedScrollY);
  html.style.scrollBehavior = htmlPrev;
}

export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockBody();
    return () => unlockBody();
  }, [locked]);
}
