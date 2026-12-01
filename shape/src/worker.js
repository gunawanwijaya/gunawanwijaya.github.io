/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { ingestOpenAPI } from "./ingesters/openapi.js";
import { evaluateSyntheticWire } from "./wire/echo.js";
import { hydrateNodeView, hydrateOpSeed } from "./worker/hydrate.js";
import {
  emitProgress,
  fetchTextWithProgress,
  parseContractText,
  readOPFSCache,
  writeOPFSCache
} from "./worker/io.js";

/** @type {any} */
let arena = null;
/** @type {any[]} */
let filteredRows = [];
let activeGroup = "all";
let activeQuery = "";

function rebuildFilter() {
  if (!arena) {
    filteredRows = [];
    return;
  }
  const q = activeQuery.trim().toLowerCase();
  filteredRows = arena.explorerRows.filter((/** @type {any} */ r) => {
    if (activeGroup !== "all" && r.group !== activeGroup) return false;
    if (!q) return true;
    return r.label.toLowerCase().includes(q) || (r.sub && r.sub.toLowerCase().includes(q));
  });
}

self.addEventListener("message", async (ev) => {
  const { id, cmd, payload } = ev.data || {};
  /**
   * @param {any} result
   * @param {string | null} [error]
   */
  const reply = (result, error = null) => self.postMessage({ id, result, error });

  try {
    if (cmd === "load") {
      const label = payload.filename || payload.url || "inline contract";
      let rawText = payload.text || "";
      if (!rawText && payload.url) {
        if (!payload.refresh) {
          emitProgress("Checking OPFS cache…", 0, 0, label);
          rawText = (await readOPFSCache(payload.url)) || "";
        }
        if (!rawText) {
          rawText = await fetchTextWithProgress(payload.url);
          await writeOPFSCache(payload.url, rawText);
        }
      }

      const byteLen = rawText.length;
      const t0 = performance.now();
      emitProgress("Parsing JSON / YAML…", byteLen, 0, label);
      const parsed = await parseContractText(rawText, payload.url || payload.filename || "");

      emitProgress("Indexing Arena graph…", byteLen, 0, label);
      arena = ingestOpenAPI(parsed);
      activeGroup = "all";
      activeQuery = "";
      rebuildFilter();
      const ms = Math.round((performance.now() - t0) * 10) / 10;

      reply({
        protocol: arena.protocol,
        info: arena.info,
        counts: {
          endpoints: arena.endpoints.length,
          operations: arena.operations.length,
          webhooks: arena.webhooks.length,
          schemas: arena.namedSchemas.length,
          auth: arena.auth.length,
          nodes: arena.nodes.length
        },
        parseMs: ms,
        totalRows: filteredRows.length,
        opList: arena.operations.map((/** @type {any} */ o, /** @type {number} */ idx) => ({ idx, id: o.id, method: o.method, path: o.path })),
        whList: arena.webhooks.map((/** @type {any} */ w, /** @type {number} */ idx) => ({ idx, id: w.id, method: w.method, path: w.path }))
      });
      return;
    }

    if (!arena) throw new Error("No contract loaded in Worker Arena");

    if (cmd === "explorer.query") {
      if (payload.group !== undefined) activeGroup = payload.group;
      if (payload.query !== undefined) activeQuery = payload.query;
      rebuildFilter();
      const offset = payload.offset || 0;
      const limit = payload.limit || 60;
      reply({ total: filteredRows.length, offset, rows: filteredRows.slice(offset, offset + limit) });
      return;
    }

    if (cmd === "inspect") {
      const { refKind, refIdx } = payload;
      if (refKind === "node") reply({ kind: "node", data: hydrateNodeView(arena, refIdx, 0) });
      else if (refKind === "operation") reply({ kind: "operation", idx: refIdx, data: hydrateOpSeed(arena, arena.operations[refIdx]) });
      else if (refKind === "webhook") reply({ kind: "webhook", idx: refIdx, data: hydrateOpSeed(arena, arena.webhooks[refIdx]) });
      else if (refKind === "endpoint") reply({ kind: "endpoint", data: arena.endpoints[refIdx] });
      else if (refKind === "auth") reply({ kind: "auth", data: arena.auth[refIdx] });
      return;
    }

    if (cmd === "wire.dispatch") {
      const list = payload.direction === "webhook" ? arena.webhooks : arena.operations;
      const op = list[payload.opIdx] || list[0];
      if (!op) throw new Error(`No ${payload.direction} entries defined in contract`);
      const echo = evaluateSyntheticWire(arena, op, payload.draft || {});
      reply({ echo, seed: hydrateOpSeed(arena, op) });
      return;
    }

    throw new Error(`Unknown worker command: ${cmd}`);
  } catch (err) {
    reply(null, err instanceof Error ? err.message : String(err));
  }
});
