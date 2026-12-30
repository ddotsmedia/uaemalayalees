'use client';

import { useEffect } from 'react';

// Registers the service worker that makes the site installable and shows web push alerts.
export default function ServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);
  return null;
}
