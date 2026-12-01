/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */

const CACHE_NAME = "shape-shell-v20";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./favicon.svg",
  "./manifest.webmanifest",
  "./dist/boot.min.js",
  "./dist/shape.min.css",
  "./dist/shape.min.js",
  "./dist/worker.min.js",
  "./presets/openapi.shape.json",
  "./presets/sample-openapi.json"
];

/** @type {Map<string, { status: number, mediaType: string, headers: Record<string, string>, body: string }>} */
const stagedWireResponses = new Map();

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(SHELL_ASSETS.map((asset) => cache.add(asset)));
      await self.skipWaiting();
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.cmd === "stage-wire" && data.wireId) {
    stagedWireResponses.set(data.wireId, data.spec);
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ ok: true });
    }
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  if (req.method === "GET" && url.href === "https://cdn.jsdelivr.net/npm/js-yaml@5.5.0/dist/js-yaml.mjs") {
    event.respondWith(
      caches.match(req).then((cached) =>
        cached || fetch(req).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
      )
    );
    return;
  }

  if (url.origin === self.location.origin && url.pathname.includes("/__wire/")) {
    event.respondWith((async () => {
      const wireId = req.headers.get("X-Shape-Wire-Id") || "";
      const staged = stagedWireResponses.get(wireId);
      if (wireId) stagedWireResponses.delete(wireId);

      const status = staged && staged.status ? staged.status : 200;
      const headers = new Headers(staged && staged.headers ? staged.headers : {});
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", (staged && staged.mediaType) || "application/json");
      }
      headers.set("X-Shape-Host", "self-service-worker");
      headers.set("X-Shape-Intercepted", "1");

      const body = status === 204 ? null : (staged ? staged.body : JSON.stringify({ intercepted: true }));
      return new Response(body, { status, headers });
    })());
    return;
  }

  if (req.method !== "GET") return;
  if (url.origin !== self.location.origin || !url.pathname.includes("/shape/")) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
