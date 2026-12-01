/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

/** @param {string} s */
function shSingleQuote(s) {
  return "'" + String(s).replace(/'/g, "'\\''") + "'";
}

/**
 * Build a copyable request snippet in `curl`, `fetch`, `xhr`, or `http` format.
 * @param {"curl" | "fetch" | "xhr" | "http"} fmt
 * @param {any} seed
 * @param {string} baseUrl
 * @param {{ authToken: string, bindings: Record<string, string>, bodyText: string }} draft
 * @param {string} wireFrame
 */
export function formatRequestSnippet(fmt, seed, baseUrl, draft, wireFrame) {
  if (fmt === "http") return wireFrame;

  const method = String(seed.method || "GET").toUpperCase();
  let relPath = String(seed.path || "/");
  const query = new URLSearchParams();
  /** @type {Array<[string, string]>} */
  const headers = [];

  for (const b of seed.bindings || []) {
    const val = String(draft.bindings?.[b.name] || "").trim();
    if (!val) continue;
    if (b.in === "path") relPath = relPath.replace("{" + b.name + "}", encodeURIComponent(val));
    else if (b.in === "query") query.append(b.name, val);
    else if (b.in === "header") headers.push([b.name, val]);
    else if (b.in === "cookie") headers.push(["Cookie", `${b.name}=${val}`]);
  }
  if (seed.auth?.length > 0 && draft.authToken.trim()) {
    headers.push(["Authorization", "Bearer " + draft.authToken.trim()]);
  }
  const rawBody = draft.bodyText.trim();
  const canHaveBody = method !== "GET" && method !== "HEAD";
  if (seed.bodyMeta && rawBody && canHaveBody) {
    headers.push(["Content-Type", String(seed.bodyMeta.mediaType)]);
  }

  const cleanBase = String(baseUrl || "https://sandbox.shape.local").replace(/\/+$/, "");
  const qs = query.toString();
  const fullUrl = cleanBase + (relPath.startsWith("/") ? relPath : "/" + relPath) + (qs ? "?" + qs : "");

  if (fmt === "curl") {
    const parts = [`curl -X ${method} ${shSingleQuote(fullUrl)}`];
    for (const [k, v] of headers) parts.push(`  -H ${shSingleQuote(`${k}:${v}`)}`);
    if (canHaveBody && rawBody) parts.push(`  --data-raw ${shSingleQuote(rawBody)}`);
    return parts.join(" \\\n");
  }

  if (fmt === "fetch") {
    /** @type {Record<string, string>} */
    const hObj = {};
    for (const [k, v] of headers) hObj[k] = v;
    const lines = [`const res = await fetch(${JSON.stringify(fullUrl)}, {`, `  method: ${JSON.stringify(method)}`];
    if (headers.length > 0) {
      lines[lines.length - 1] += ",";
      lines.push(
        "  headers: " +
          JSON.stringify(hObj, null, 2)
            .split("\n")
            .map((l, idx) => (idx === 0 ? l : "  " + l))
            .join("\n")
      );
    }
    if (canHaveBody && rawBody) {
      lines[lines.length - 1] += ",";
      try {
        const parsed = JSON.parse(rawBody);
        const pretty = JSON.stringify(parsed, null, 2)
          .split("\n")
          .map((l, idx) => (idx === 0 ? l : "  " + l))
          .join("\n");
        lines.push(`  body: JSON.stringify(${pretty})`);
      } catch {
        lines.push(`  body: ${JSON.stringify(rawBody)}`);
      }
    }
    lines.push("});");
    return lines.join("\n");
  }

  const xhrLines = [
    "const xhr = new XMLHttpRequest();",
    `xhr.open(${JSON.stringify(method)}, ${JSON.stringify(fullUrl)});`
  ];
  for (const [k, v] of headers) {
    xhrLines.push(`xhr.setRequestHeader(${JSON.stringify(k)}, ${JSON.stringify(v)});`);
  }
  xhrLines.push(canHaveBody && rawBody ? `xhr.send(${JSON.stringify(rawBody)});` : "xhr.send();");
  return xhrLines.join("\n");
}
