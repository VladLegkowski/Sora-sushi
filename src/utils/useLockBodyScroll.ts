import { useEffect } from 'react';

// Locks body scrolling while `locked` is true (slide-over drawers), restoring
// the previous overflow value on close or unmount. Both drawers can safely
// share it: the restore always puts back what was there before this lock.
export function useLockBodyScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [locked]);
}
