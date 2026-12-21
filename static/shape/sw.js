/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 *
 * Self-destructing Service Worker for retired /shape/ PWA.
 * Purges legacy shape-shell-* caches, unregisters itself, and navigates
 * controlled /shape/ tabs to /apic/inspector/.
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith("shape-")).map((k) => caches.delete(k)),
      );
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clients) {
        if (new URL(client.url).pathname.startsWith("/shape")) {
          client.navigate("/apic/inspector/").catch(() => {});
        }
      }
    })(),
  );
});
