/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { synthesizeSample } from "../ingesters/openapi.js";

/**
 * @param {any} arena
 * @param {number} nodeIdx
 * @param {number} [depth]
 */
export function hydrateNodeView(arena, nodeIdx, depth = 0) {
  const n = arena.nodes[nodeIdx];
  if (!n) return null;
  return {
    idx: n.idx,
    id: n.id,
    name: n.name,
    kind: n.kind,
    summary: n.summary,
    facets: n.facets,
    values: n.values,
    itemTarget: n.itemNode !== undefined ? { idx: n.itemNode, name: arena.nodes[n.itemNode].name } : null,
    variants: n.variants.map((/** @type {number} */ vIdx) => ({
      idx: vIdx,
      name: arena.nodes[vIdx].name,
      kind: arena.nodes[vIdx].kind
    })),
    fields: n.fields.map((/** @type {any} */ f) => {
      const tn = arena.nodes[f.node];
      return {
        name: f.name,
        required: f.required,
        summary: f.summary,
        targetIdx: f.node,
        targetName: tn ? tn.name : "any",
        targetKind: tn ? tn.kind : "scalar",
        targetFacets: tn ? tn.facets : []
      };
    }),
    sample: depth === 0 ? synthesizeSample(arena, nodeIdx) : undefined
  };
}

/**
 * @param {any} arena
 * @param {any} op
 */
export function hydrateOpSeed(arena, op) {
  if (!op) return null;
  /** @type {Record<string, string>} */
  const bindingDefaults = {};
  const bindingSpecs = op.bindings.map((/** @type {any} */ b) => {
    const sample = synthesizeSample(arena, b.node);
    bindingDefaults[b.name] = b.required ? String(sample ?? "") : "";
    return {
      in: b.in,
      name: b.name,
      required: b.required,
      typeName: arena.nodes[b.node] ? arena.nodes[b.node].name : "string",
      nodeIdx: b.node
    };
  });

  let bodySeed = "";
  let bodyMeta = null;
  if (op.body) {
    const sampleObj = synthesizeSample(arena, op.body.node);
    bodySeed = JSON.stringify(sampleObj, null, 2);
    bodyMeta = {
      mediaType: op.body.mediaType,
      required: op.body.required,
      node: hydrateNodeView(arena, op.body.node, 1)
    };
  }

  const outcomes = op.outcomes.map((/** @type {any} */ o) => ({
    code: o.code,
    isError: o.isError,
    streaming: o.streaming,
    summary: o.summary,
    mediaType: o.mediaType,
    node: o.node !== null ? hydrateNodeView(arena, o.node, 0) : null,
    headers: o.headers.map((/** @type {any} */ h) => ({
      name: h.name,
      required: h.required,
      typeName: arena.nodes[h.node] ? arena.nodes[h.node].name : "string"
    }))
  }));

  return {
    id: op.id,
    direction: op.direction,
    method: op.method,
    path: op.path,
    summary: op.summary,
    auth: op.auth,
    bindings: bindingSpecs,
    bindingDefaults,
    bodyMeta,
    bodySeed,
    outcomes
  };
}
