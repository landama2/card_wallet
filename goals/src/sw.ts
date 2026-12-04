/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { clientsClaim } from 'workbox-core';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any };

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

// Web fonts: cache-first, so they keep working offline once seen.
self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  if (e.request.method !== 'GET' || !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(url)) return;
  e.respondWith((async () => {
    const cache = await caches.open('fonts');
    const hit = await cache.match(e.request);
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok) await cache.put(e.request, res.clone());
    return res;
  })());
});

precacheAndRoute(self.__WB_MANIFEST);
