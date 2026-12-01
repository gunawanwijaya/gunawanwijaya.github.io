/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const ENTITY_HASH_KEYS = ["op", "wh", "struct", "enum", "union", "schema", "srv", "auth"];

export function readHashParams() {
  const raw = location.hash.startsWith("#") ? location.hash.slice(1) : location.hash;
  return new URLSearchParams(raw);
}

/**
 * @param {Record<string, string>} patch
 * @param {{ push?: boolean }} [opts]
 */
export function updateHash(patch, opts = {}) {
  const params = readHashParams();
  for (const [k, v] of Object.entries(patch)) {
    if (v) params.set(k, v);
    else params.delete(k);
  }
  const encoded = params.toString();
  const nextHash = encoded ? "#" + encoded : "";
  if (location.hash !== nextHash) {
    const nextUrl = location.pathname + location.search + nextHash;
    if (opts.push) history.pushState(null, "", nextUrl);
    else history.replaceState(null, "", nextUrl);
  }
}

/**
 * Set a single entity deep-link key (`op`, `wh`, `struct`, `enum`, `union`, `schema`, `srv`, or `auth`), clearing the others.
 * @param {string} key
 * @param {string} val
 * @param {boolean} [push]
 */
export function setEntityHash(key, val, push = true) {
  /** @type {Record<string, string>} */
  const patch = {};
  for (const k of ENTITY_HASH_KEYS) patch[k] = k === key ? val : "";
  updateHash(patch, { push });
}

/**
 * Map an Arena schema `nodeIdx` to its `{ hashKey, hashVal, rowKey }` representation.
 * @param {any} meta
 * @param {number} nodeIdx
 */
export function resolveNodeHash(meta, nodeIdx) {
  const list = Array.isArray(meta?.schemaList) ? meta.schemaList : [];
  const entry = list.find((/** @type {any} */ s) => s.idx === nodeIdx);
  if (entry) {
    const kindKey = entry.kind === "struct" || entry.kind === "enum" || entry.kind === "union"
      ? entry.kind
      : "schema";
    return { hashKey: kindKey, hashVal: String(entry.name), rowKey: String(entry.key) };
  }
  return { hashKey: "schema", hashVal: String(nodeIdx), rowKey: "sc:" + String(nodeIdx) };
}

/**
 * Resolve `#op`, `#wh`, `#struct`, `#enum`, `#union`, `#schema`, `#srv`, or `#auth` against loaded contract metadata.
 * @param {any} meta
 * @returns {{
 *   composerDir?: "request" | "webhook",
 *   reqIdx?: number,
 *   whIdx?: number,
 *   selectedKey: string,
 *   initialInspect: { refKind: string, refIdx: number }
 * } | null}
 */
export function resolveDeepLinkFromHash(meta) {
  const hash = readHashParams();
  const opParam = hash.get("op");
  const whParam = hash.get("wh");
  const srvParam = hash.get("srv");
  const authParam = hash.get("auth");
  const nodeParam = hash.get("struct") || hash.get("enum") || hash.get("union") || hash.get("schema");

  if (opParam && Array.isArray(meta?.opList)) {
    const idx = meta.opList.findIndex((/** @type {any} */ o) => String(o.id) === opParam || String(o.idx) === opParam);
    if (idx >= 0) {
      return {
        composerDir: "request",
        reqIdx: idx,
        selectedKey: "op:" + String(idx),
        initialInspect: { refKind: "operation", refIdx: idx }
      };
    }
  } else if (whParam && Array.isArray(meta?.whList)) {
    const idx = meta.whList.findIndex((/** @type {any} */ w) => String(w.id) === whParam || String(w.idx) === whParam);
    if (idx >= 0) {
      return {
        composerDir: "webhook",
        whIdx: idx,
        selectedKey: "wh:" + String(idx),
        initialInspect: { refKind: "webhook", refIdx: idx }
      };
    }
  } else if (srvParam && /^\d+$/.test(srvParam) && typeof meta?.counts?.endpoints === "number") {
    const idx = Number(srvParam);
    if (idx >= 0 && idx < meta.counts.endpoints) {
      return {
        selectedKey: "ep:" + String(idx),
        initialInspect: { refKind: "endpoint", refIdx: idx }
      };
    }
  } else if (authParam && /^\d+$/.test(authParam) && typeof meta?.counts?.auth === "number") {
    const idx = Number(authParam);
    if (idx >= 0 && idx < meta.counts.auth) {
      return {
        selectedKey: "au:" + String(idx),
        initialInspect: { refKind: "auth", refIdx: idx }
      };
    }
  } else if (nodeParam) {
    const list = Array.isArray(meta?.schemaList) ? meta.schemaList : [];
    const lower = nodeParam.toLowerCase();
    const byName =
      list.find((/** @type {any} */ s) => s.name === nodeParam) ||
      list.find((/** @type {any} */ s) => String(s.name).toLowerCase() === lower);

    if (byName) {
      return {
        selectedKey: String(byName.key),
        initialInspect: { refKind: "node", refIdx: byName.idx }
      };
    }
    if (/^\d+$/.test(nodeParam) && typeof meta?.counts?.nodes === "number") {
      const scIdx = Number(nodeParam);
      if (scIdx >= 0 && scIdx < meta.counts.nodes) {
        return {
          selectedKey: "sc:" + String(scIdx),
          initialInspect: { refKind: "node", refIdx: scIdx }
        };
      }
    }
  }
  return null;
}
