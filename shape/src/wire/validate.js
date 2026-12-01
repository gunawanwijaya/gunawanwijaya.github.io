/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @param {Array<{ k: string, v: string }> | undefined} facets
 * @param {string} key
 * @returns {string | undefined}
 */
function getFacet(facets, key) {
  if (!Array.isArray(facets)) return undefined;
  const hit = facets.find((f) => f.k === key);
  return hit ? String(hit.v) : undefined;
}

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

  if (node.deprecated || getFacet(node.facets, "deprecated") === "true") {
    issues.push({ severity: "warn", path, msg: `Deprecated schema (${node.name})` });
  }

  const isNull = val === null || val === undefined;
  const nullable = getFacet(node.facets, "nullable") === "true";
  if (isNull) {
    if (!nullable) issues.push({ severity: "err", path, msg: `Expected ${node.name}, got null` });
    return;
  }

  if (node.kind === "enum") {
    if (!node.values.includes(String(val))) {
      issues.push({ severity: "err", path, msg: `Invalid enum "${val}" (expected: ${node.values.join(" | ")})` });
    }
    return;
  }

  if (node.kind === "union") {
    /** @type {Array<{ name: string, errs: Array<{ severity: string, path: string, msg: string }> }>} */
    const branches = node.variants.map((/** @type {number} */ vIdx) => {
      /** @type {Array<{ severity: string, path: string, msg: string }>} */
      const sub = [];
      validateValueAgainstNode(arena, vIdx, val, path, sub, seen);
      return {
        name: arena.nodes[vIdx]?.name || String(vIdx),
        errs: sub.filter((i) => i.severity === "err")
      };
    });

    if (branches.every((b) => b.errs.length > 0)) {
      const closest = branches.slice().sort((a, b) => a.errs.length - b.errs.length)[0];
      const hint = closest?.errs[0]
        ? ` (closest ${closest.name}: ${closest.errs[0].path} — ${closest.errs[0].msg})`
        : "";
      issues.push({
        severity: "err",
        path,
        msg: `Did not match any ${node.name} union variant${hint}`
      });
    }
    return;
  }

  if (node.kind === "array") {
    if (!Array.isArray(val)) {
      issues.push({ severity: "err", path, msg: `Expected array, got ${typeof val}` });
      return;
    }
    const minItems = getFacet(node.facets, "minItems");
    const maxItems = getFacet(node.facets, "maxItems");
    if (minItems !== undefined && val.length < Number(minItems)) {
      issues.push({ severity: "err", path, msg: `Array has ${val.length} items (minItems: ${minItems})` });
    }
    if (maxItems !== undefined && val.length > Number(maxItems)) {
      issues.push({ severity: "err", path, msg: `Array has ${val.length} items (maxItems: ${maxItems})` });
    }
    const limit = Math.min(val.length, 250);
    for (let i = 0; i < limit; i++) {
      validateValueAgainstNode(arena, node.itemNode, val[i], `${path}[${i}]`, issues, seen);
    }
    return;
  }

  if (node.kind === "struct") {
    if (typeof val !== "object" || Array.isArray(val)) {
      issues.push({ severity: "err", path, msg: `Expected object (${node.name}), got ${Array.isArray(val) ? "array" : typeof val}` });
      return;
    }
    const nextSeen = new Set(seen);
    nextSeen.add(nodeIdx);
    const known = new Set();
    for (const f of node.fields) {
      known.add(f.name);
      const fieldPath = `${path}.${f.name}`;
      const hasProp = Object.prototype.hasOwnProperty.call(val, f.name);
      if (!hasProp || val[f.name] === undefined) {
        if (f.required) issues.push({ severity: "err", path: fieldPath, msg: "Missing required field" });
        continue;
      }
      if (f.deprecated || getFacet(f.facets, "deprecated") === "true") {
        issues.push({ severity: "warn", path: fieldPath, msg: "Deprecated field" });
      }
      validateValueAgainstNode(arena, f.node, val[f.name], fieldPath, issues, nextSeen);
    }
    for (const extra of Object.keys(val)) {
      if (!known.has(extra)) {
        issues.push({ severity: "warn", path: `${path}.${extra}`, msg: `Unknown field (not in ${node.name})` });
      }
    }
    return;
  }

  const fmt = getFacet(node.facets, "format") || "";
  if ((node.name === "integer" || fmt.startsWith("int")) && !Number.isInteger(val)) {
    issues.push({ severity: "err", path, msg: `Expected integer, got ${JSON.stringify(val)}` });
    return;
  }
  if (node.name === "number" && (typeof val !== "number" || Number.isNaN(val))) {
    issues.push({ severity: "err", path, msg: `Expected number, got ${JSON.stringify(val)}` });
    return;
  }
  if ((node.name === "boolean" || node.name === "bool") && typeof val !== "boolean") {
    issues.push({ severity: "err", path, msg: `Expected boolean, got ${JSON.stringify(val)}` });
    return;
  }
  if (node.name === "string" && typeof val !== "string") {
    issues.push({ severity: "err", path, msg: `Expected string, got ${Array.isArray(val) ? "array" : typeof val}` });
    return;
  }

  if (typeof val === "number") {
    const min = getFacet(node.facets, "minimum");
    const max = getFacet(node.facets, "maximum");
    if (min !== undefined && val < Number(min)) {
      issues.push({ severity: "err", path, msg: `Value ${val} is below minimum ${min}` });
    }
    if (max !== undefined && val > Number(max)) {
      issues.push({ severity: "err", path, msg: `Value ${val} exceeds maximum ${max}` });
    }
  } else if (typeof val === "string") {
    const minLen = getFacet(node.facets, "minLength");
    const maxLen = getFacet(node.facets, "maxLength");
    if (minLen !== undefined && val.length < Number(minLen)) {
      issues.push({ severity: "err", path, msg: `Length ${val.length} is shorter than minLength ${minLen}` });
    }
    if (maxLen !== undefined && val.length > Number(maxLen)) {
      issues.push({ severity: "err", path, msg: `Length ${val.length} exceeds maxLength ${maxLen}` });
    }
    if (fmt === "uuid" && !UUID_RE.test(val)) {
      issues.push({ severity: "warn", path, msg: `Value "${val}" is not canonical UUID format` });
    }
  }
}
