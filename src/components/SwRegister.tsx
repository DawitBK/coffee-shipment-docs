'use client';

import { useEffect } from 'react';

/** Registers the share-target service worker and requests persistent
 * storage so multi-day accumulated IndexedDB state is less likely to be
 * evicted under storage pressure before she taps Finalize. */
export default function SwRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    if (navigator.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }
  }, []);

  return null;
}
