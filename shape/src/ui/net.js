/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

/**
 * Stage the chosen valid contract outcome in `sw.js` and fire a `fetch()` against `./__wire/...`
 * so DevTools Network records the full wire exchange when controlled by the Service Worker.
 *
 * @param {any} seed
 * @param {Record<string, string>} bindings
 * @param {string} authToken
 * @param {string} bodyText
 * @param {number} outcomeIdx
 */
export async function executeInterceptedNetworkFetch(seed, bindings, authToken, bodyText, outcomeIdx) {
  const outcome = seed.outcomes[outcomeIdx] || seed.outcomes[0] || { code: "200", mediaType: "application/json", headers: [] };
  const numericStatus = /^\d{3}$/.test(String(outcome.code)) ? Number(outcome.code) : 200;
  const mediaType = outcome.mediaType || "application/json";

  const swCtrl = navigator.serviceWorker ? navigator.serviceWorker.controller : null;
  if (!swCtrl) {
    return { status: numericStatus, intercepted: false, elapsedMs: 0, selectedCode: String(outcome.code) };
  }

  const samplePayload = outcome.node && outcome.node.sample !== undefined
    ? (mediaType.includes("event-stream")
        ? "event: message\ndata: " + JSON.stringify(outcome.node.sample) + "\n\n"
        : JSON.stringify(outcome.node.sample, null, 2))
    : "";

  /** @type {Record<string, string>} */
  const respHeaders = {};
  for (const h of outcome.headers || []) {
    respHeaders[h.name] = h.typeName === "integer" ? "42" : "shape-contract-val";
  }

  let relPath = String(seed.path || "/").replace(/^\//, "");
  const query = new URLSearchParams();
  const reqHeaders = new Headers();

  for (const b of seed.bindings || []) {
    const val = (bindings[b.name] || "").trim();
    if (!val) continue;
    if (b.in === "path") relPath = relPath.replace("{" + b.name + "}", encodeURIComponent(val));
    else if (b.in === "query") query.set(b.name, val);
    else if (b.in === "header") reqHeaders.set(b.name, val);
  }
  if (authToken) reqHeaders.set("Authorization", "Bearer " + authToken);
  if (seed.bodyMeta && bodyText) reqHeaders.set("Content-Type", seed.bodyMeta.mediaType);

  const wireId = String(Date.now()) + "-" + Math.random().toString(36).slice(2, 8);
  reqHeaders.set("X-Shape-Wire-Id", wireId);

  await new Promise((resolve) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => resolve(true);
    swCtrl.postMessage(
      { cmd: "stage-wire", wireId, spec: { status: numericStatus, mediaType, headers: respHeaders, body: samplePayload } },
      [ch.port2]
    );
    setTimeout(() => resolve(false), 120);
  });

  const isBundled = import.meta.url.includes("/dist/");
  const shapeRoot = new URL(isBundled ? "../" : "../../", import.meta.url).href;
  const qs = query.toString();
  const targetUrl = new URL("__wire/" + relPath + (qs ? "?" + qs : ""), shapeRoot).href;
  const method = String(seed.method || "GET").toUpperCase();
  const canHaveBody = method !== "GET" && method !== "HEAD";

  try {
    const t0 = performance.now();
    const res = await fetch(targetUrl, {
      method,
      headers: reqHeaders,
      body: canHaveBody && bodyText ? bodyText : undefined
    });
    const elapsed = Math.round((performance.now() - t0) * 10) / 10;
    const intercepted = res.headers.get("X-Shape-Intercepted") === "1";
    return {
      status: intercepted ? res.status : numericStatus,
      intercepted,
      elapsedMs: elapsed,
      selectedCode: String(outcome.code)
    };
  } catch {
    return { status: numericStatus, intercepted: false, elapsedMs: 0, selectedCode: String(outcome.code) };
  }
}
