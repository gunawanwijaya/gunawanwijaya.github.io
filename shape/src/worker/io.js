/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const JSYAML_ESM_URL = "https://cdn.jsdelivr.net/npm/js-yaml@5.5.0/dist/js-yaml.mjs";

/** @typedef {{ load: (str: string, opts?: any) => any, JSON_SCHEMA: any }} JsYamlModule */

/** @type {JsYamlModule | null} */
let yamlMod = null;

/** @returns {Promise<JsYamlModule>} */
async function loadYamlModule() {
  if (!yamlMod) {
    yamlMod = /** @type {JsYamlModule} */ (await import(JSYAML_ESM_URL));
  }
  return yamlMod;
}

/**
 * @param {string} phase
 * @param {number} [loaded]
 * @param {number} [total]
 * @param {string} [note]
 */
export function emitProgress(phase, loaded = 0, total = 0, note = "") {
  self.postMessage({ event: "progress", phase, loaded, total, note });
}

/**
 * @param {string} cacheKey
 * @param {string} text
 */
export async function writeOPFSCache(cacheKey, text) {
  try {
    if (!navigator.storage || !navigator.storage.getDirectory) return;
    const root = await navigator.storage.getDirectory();
    const fh = await root.getFileHandle(encodeURIComponent(cacheKey).slice(0, 96) + ".spec", { create: true });
    const writable = await fh.createWritable();
    await writable.write(text);
    await writable.close();
  } catch { /* OPFS optional */ }
}

/** @param {string} cacheKey */
export async function readOPFSCache(cacheKey) {
  try {
    if (!navigator.storage || !navigator.storage.getDirectory) return null;
    const root = await navigator.storage.getDirectory();
    const fh = await root.getFileHandle(encodeURIComponent(cacheKey).slice(0, 96) + ".spec");
    const file = await fh.getFile();
    return await file.text();
  } catch {
    return null;
  }
}

/**
 * Remove all cached `.spec` entries from OPFS.
 * @returns {Promise<number>} number of removed entries
 */
export async function clearOPFSCache() {
  let cleared = 0;
  try {
    if (!navigator.storage || !navigator.storage.getDirectory) return 0;
    const root = await navigator.storage.getDirectory();
    for await (const [name] of /** @type {any} */ (root).entries()) {
      if (typeof name === "string" && name.endsWith(".spec")) {
        await root.removeEntry(name);
        cleared++;
      }
    }
  } catch { /* OPFS optional */ }
  return cleared;
}

/** @param {string} url */
export async function fetchTextWithProgress(url) {
  emitProgress("Connecting…", 0, 0, url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);

  const total = Number(res.headers.get("content-length") || 0);
  if (!res.body) {
    const txt = await res.text();
    emitProgress("Downloaded", txt.length, txt.length, url);
    return txt;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let loaded = 0;
  let lastEmit = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    loaded += value.byteLength;
    chunks.push(decoder.decode(value, { stream: true }));

    const now = performance.now();
    if (now - lastEmit > 45) {
      lastEmit = now;
      emitProgress("Downloading contract…", loaded, total, url);
    }
  }
  chunks.push(decoder.decode());
  emitProgress("Download complete", loaded, total || loaded, url);
  return chunks.join("");
}

/**
 * @param {string} rawText
 * @param {string} [sourceHint]
 */
export async function parseContractText(rawText, sourceHint = "") {
  const trimmed = rawText.trim();
  if (!trimmed) throw new Error("Contract file is empty");

  const looksLikeYamlExt = /\.(ya?ml)(\?|#|$)/i.test(sourceHint);
  const startsLikeJson = trimmed[0] === "{" || trimmed[0] === "[";

  if (startsLikeJson && !looksLikeYamlExt) {
    try {
      return JSON.parse(trimmed);
    } catch { /* fall through to YAML 1.2 */ }
  }

  const yaml = await loadYamlModule();
  const doc = yaml.load(trimmed, { schema: yaml.JSON_SCHEMA, json: true });

  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    throw new Error("Parsed YAML root must be a mapping/object (OpenAPI document)");
  }
  return doc;
}
