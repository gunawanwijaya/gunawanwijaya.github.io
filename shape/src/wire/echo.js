/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { validateValueAgainstNode } from "./validate.js";

/**
 * Coerce a raw string value to the scalar type expected by `node`.
 * @param {any} node
 * @param {string} raw
 * @returns {any}
 */
function coerceScalar(node, raw) {
  if (!node) return raw;
  if (node.name === "integer" || node.name === "number") {
    const n = Number(raw);
    return Number.isNaN(n) ? raw : n;
  }
  if (node.name === "boolean" || node.name === "bool") {
    return raw === "true" ? true : raw === "false" ? false : raw;
  }
  return raw;
}

/**
 * Evaluate a synthetic request or webhook draft against its Arena contract operation.
 *
 * @param {any} arena
 * @param {any} op
 * @param {any} draft
 */
export function evaluateSyntheticWire(arena, op, draft) {
  /** @type {Array<{ severity: string, path: string, msg: string }>} */
  const issues = [];
  /** @type {Array<{ loc: string, name: string, required: boolean, value: string, entity: string, ok: boolean }>} */
  const boundEntries = [];

  let resolvedPath = op.path;
  const queryPairs = [];
  const headers = [];

  if (op.auth.length > 0) {
    const token = (draft.authToken || "").trim();
    if (!token) {
      issues.push({ severity: "err", path: `auth.${op.auth[0]}`, msg: "Missing required credential" });
      boundEntries.push({ loc: "auth", name: op.auth[0], required: true, value: "(empty)", entity: "securityScheme", ok: false });
    } else {
      headers.push(`Authorization: Bearer ${token}`);
      boundEntries.push({ loc: "auth", name: op.auth[0], required: true, value: `Bearer ${token.slice(0, 12)}…`, entity: "securityScheme", ok: true });
    }
  }

  for (const b of op.bindings) {
    const rawVal = draft.bindings && draft.bindings[b.name] !== undefined ? String(draft.bindings[b.name]).trim() : "";
    const targetNode = arena.nodes[b.node];
    const req = Boolean(b.required);
    if (!rawVal) {
      if (req) issues.push({ severity: "err", path: `${b.in}.${b.name}`, msg: `Missing required ${b.in} parameter` });
      boundEntries.push({ loc: b.in, name: b.name, required: req, value: "(empty)", entity: targetNode ? targetNode.name : "string", ok: !req });
      continue;
    }

    /** @type {any} */
    let typedVal = rawVal;
    if (targetNode && targetNode.kind === "array") {
      const itemNode = targetNode.itemNode !== undefined ? arena.nodes[targetNode.itemNode] : null;
      if (rawVal.startsWith("[")) {
        try {
          const parsed = JSON.parse(rawVal);
          typedVal = Array.isArray(parsed)
            ? parsed.map((v) => (typeof v === "string" ? coerceScalar(itemNode, v) : v))
            : [coerceScalar(itemNode, rawVal)];
        } catch {
          typedVal = rawVal.split(",").map((s) => coerceScalar(itemNode, s.trim())).filter((v) => v !== "");
        }
      } else {
        typedVal = rawVal.split(",").map((s) => coerceScalar(itemNode, s.trim())).filter((v) => v !== "");
      }
    } else {
      typedVal = coerceScalar(targetNode, rawVal);
    }

    const before = issues.length;
    validateValueAgainstNode(arena, b.node, typedVal, `${b.in}.${b.name}`, issues);
    const ok = issues.length === before;
    boundEntries.push({ loc: b.in, name: b.name, required: req, value: rawVal, entity: targetNode ? targetNode.name : "scalar", ok });

    if (b.in === "path") {
      resolvedPath = resolvedPath.replace(`{${b.name}}`, encodeURIComponent(rawVal));
    } else if (b.in === "query") {
      if (Array.isArray(typedVal)) {
        for (const item of typedVal) {
          queryPairs.push(`${encodeURIComponent(b.name)}=${encodeURIComponent(String(item))}`);
        }
      } else {
        queryPairs.push(`${encodeURIComponent(b.name)}=${encodeURIComponent(rawVal)}`);
      }
    } else if (b.in === "header") {
      headers.push(`${b.name}: ${rawVal}`);
    } else if (b.in === "cookie") {
      headers.push(`Cookie: ${b.name}=${rawVal}`);
    }
  }

  const rawBodyText = (draft.bodyText || "").trim();
  if (op.body) {
    const bodyReq = Boolean(op.body.required);
    const bodyNode = arena.nodes[op.body.node];
    const bodyEntity = bodyNode ? bodyNode.name : "payload";
    headers.push(`Content-Type: ${op.body.mediaType}`);

    if (!rawBodyText) {
      if (bodyReq) issues.push({ severity: "err", path: "body", msg: "Request body is required" });
      boundEntries.push({ loc: "body", name: op.body.mediaType, required: bodyReq, value: "(empty)", entity: bodyEntity, ok: !bodyReq });
    } else if (op.body.mediaType.includes("json")) {
      const before = issues.length;
      try {
        const parsedBody = JSON.parse(rawBodyText);
        validateValueAgainstNode(arena, op.body.node, parsedBody, "body", issues);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        issues.push({ severity: "err", path: "body", msg: `Malformed JSON: ${msg}` });
      }
      boundEntries.push({ loc: "body", name: op.body.mediaType, required: bodyReq, value: `${rawBodyText.length} bytes`, entity: bodyEntity, ok: issues.length === before });
    } else {
      boundEntries.push({ loc: "body", name: op.body.mediaType, required: bodyReq, value: `${rawBodyText.length} bytes`, entity: bodyEntity, ok: true });
    }
  }

  issues.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "err" ? -1 : 1));

  const baseUrl = (arena.endpoints[0] && arena.endpoints[0].url) || "https://sandbox.shape.local";
  const qs = queryPairs.length ? `?${queryPairs.join("&")}` : "";
  const wireFrame = [
    `${op.method} ${resolvedPath}${qs} HTTP/1.1`,
    `Host: ${baseUrl.replace(/^https?:\/\//, "")}`,
    ...headers,
    "",
    rawBodyText || "(empty body)"
  ].join("\n");

  return {
    dispatchedAt: new Date().toISOString(),
    direction: op.direction,
    opId: op.id,
    wireFrame,
    boundEntries,
    issues
  };
}
