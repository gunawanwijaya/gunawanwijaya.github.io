/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Recursively validate a decoded JS value against an Arena schema node.
 *
 * @param {any} arena
 * @param {number} nodeIdx
 * @param {any} val
 * @param {string} path
 * @param {Array<{ severity: string, path: string, msg: string }>} issues
 * @param {Set<number>} [seen]
 */
export function validateValueAgainstNode(arena, nodeIdx, val, path, issues, seen = new Set()) {
  const node = arena.nodes[nodeIdx];
  if (!node || seen.has(nodeIdx)) return;

  const isNull = val === null || val === undefined;
  const nullable = node.facets.some((/** @type {any} */ f) => f.k === "nullable" && f.v === "true");
  if (isNull) {
    if (!nullable) issues.push({ severity: "err", path, msg: `Expected ${node.name}, got null/undefined` });
    return;
  }

  if (node.kind === "enum") {
    if (!node.values.includes(String(val))) {
      issues.push({ severity: "err", path, msg: `Invalid enum "${val}" (allowed: ${node.values.join(", ")})` });
    }
    return;
  }

  if (node.kind === "union") {
    const branchErrors = node.variants.map((/** @type {number} */ vIdx) => {
      /** @type {Array<{ severity: string, path: string, msg: string }>} */
      const sub = [];
      validateValueAgainstNode(arena, vIdx, val, path, sub, seen);
      return sub;
    });
    if (branchErrors.every((/** @type {any[]} */ b) => b.length > 0)) {
      issues.push({ severity: "err", path, msg: `Value did not satisfy any ${node.name} union variant` });
    }
    return;
  }

  if (node.kind === "array") {
    if (!Array.isArray(val)) {
      issues.push({ severity: "err", path, msg: `Expected array, got ${typeof val}` });
      return;
    }
    val.slice(0, 25).forEach((item, i) => {
      validateValueAgainstNode(arena, node.itemNode, item, `${path}[${i}]`, issues, seen);
    });
    return;
  }

  if (node.kind === "struct") {
    if (typeof val !== "object" || Array.isArray(val)) {
      issues.push({ severity: "err", path, msg: `Expected object (${node.name}), got ${typeof val}` });
      return;
    }
    const nextSeen = new Set(seen);
    nextSeen.add(nodeIdx);
    const known = new Set();
    for (const f of node.fields) {
      known.add(f.name);
      const hasProp = Object.prototype.hasOwnProperty.call(val, f.name);
      if (!hasProp || val[f.name] === undefined) {
        if (f.required) issues.push({ severity: "err", path: `${path}.${f.name}`, msg: "Missing required property" });
        continue;
      }
      validateValueAgainstNode(arena, f.node, val[f.name], `${path}.${f.name}`, issues, nextSeen);
    }
    for (const extra of Object.keys(val)) {
      if (!known.has(extra)) {
        issues.push({ severity: "warn", path: `${path}.${extra}`, msg: `Undeclared field on ${node.name}` });
      }
    }
    return;
  }

  const fmt = (node.facets.find((/** @type {any} */ f) => f.k === "format") || {}).v || "";
  if ((node.name === "integer" || fmt.startsWith("int")) && !Number.isInteger(val)) {
    issues.push({ severity: "err", path, msg: `Expected integer, got ${JSON.stringify(val)}` });
  } else if (node.name === "number" && typeof val !== "number") {
    issues.push({ severity: "err", path, msg: `Expected number, got ${typeof val}` });
  } else if ((node.name === "boolean" || node.name === "bool") && typeof val !== "boolean") {
    issues.push({ severity: "err", path, msg: `Expected boolean, got ${typeof val}` });
  } else if (node.name === "string" && typeof val !== "string") {
    issues.push({ severity: "err", path, msg: `Expected string, got ${typeof val}` });
  } else if (fmt === "uuid" && typeof val === "string" && !UUID_RE.test(val)) {
    issues.push({ severity: "warn", path, msg: `Value "${val}" is not canonical UUID format` });
  }
}
