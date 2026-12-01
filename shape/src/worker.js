/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { ingestOpenAPI } from "./ingesters/openapi.js";
import { evaluateSyntheticWire } from "./wire/echo.js";
import { hydrateNodeView, hydrateOpSeed } from "./worker/hydrate.js";
import {
  clearOPFSCache,
  emitProgress,
  fetchTextWithProgress,
  parseContractText,
  readOPFSCache,
  writeOPFSCache
} from "./worker/io.js";

const BADGE_TOKENS = new Set([
  "get", "post", "put", "patch", "delete", "head", "options", "trace", "query",
  "hook", "struct", "enum", "union", "auth", "srv"
]);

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

  const base = activeGroup === "all"
    ? arena.explorerRows
    : arena.explorerRows.filter((/** @type {any} */ r) => r.group === activeGroup);

  const tokens = activeQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    filteredRows = base;
    return;
  }

  // Leading verb/kind token + extra terms (e.g. "get /orgs", "post orders") filters badge strictly
  if (tokens.length > 1 && BADGE_TOKENS.has(tokens[0])) {
    const [badgeTok, ...rest] = tokens;
    filteredRows = base.filter((/** @type {any} */ r) => {
      if (String(r.badge || "").toLowerCase() !== badgeTok) return false;
      const lbl = String(r.label || "").toLowerCase();
      const sub = String(r.sub || "").toLowerCase();
      return rest.every((t) => lbl.includes(t) || sub.includes(t));
    });
    return;
  }

  /** @type {Array<{ row: any, score: number }>} */
  const scored = [];
  const singleBadge = tokens.length === 1 && BADGE_TOKENS.has(tokens[0]) ? tokens[0] : "";

  for (const r of base) {
    const badge = String(r.badge || "").toLowerCase();
    const lbl = String(r.label || "").toLowerCase();
    const sub = String(r.sub || "").toLowerCase();

    let ok = true;
    let score = 0;

    for (const t of tokens) {
      if (badge === t) {
        score += 4;
      } else if (lbl.startsWith(t)) {
        score += 3;
      } else if (lbl.includes(t)) {
        score += 2;
      } else if (sub.includes(t)) {
        score += 1;
      } else {
        ok = false;
        break;
      }
    }

    if (ok) {
      if (singleBadge && badge === singleBadge) score += 10;
      scored.push({ row: r, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  filteredRows = scored.map((s) => s.row);
}

self.addEventListener("message", async (ev) => {
  const { id, cmd, payload } = ev.data || {};
  /**
   * @param {any} result
   * @param {string | null} [error]
   */
  const reply = (result, error = null) => self.postMessage({ id, result, error });

  try {
    if (cmd === "cache.clear") {
      const cleared = await clearOPFSCache();
      reply({ cleared });
      return;
    }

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

      const schemaRows = arena.explorerRows.filter(
        (/** @type {any} */ r) => r.group === "schemas" && r.refKind === "node"
      );
      const schemaList = schemaRows.map((/** @type {any} */ r) => {
        const node = arena.nodes[r.refIdx];
        return {
          idx: r.refIdx,
          key: String(r.key),
          name: String(r.label || node?.name || r.refIdx),
          kind: String(node?.kind || "schema")
        };
      });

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
        whList: arena.webhooks.map((/** @type {any} */ w, /** @type {number} */ idx) => ({ idx, id: w.id, method: w.method, path: w.path })),
        schemaList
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
