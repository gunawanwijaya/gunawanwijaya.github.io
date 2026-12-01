/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

/**
 * @param {string} a
 * @param {string} b
 */
export function cmpStr(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Build the schema node arena and lower component + inline OpenAPI/JSON-Schema definitions.
 * @param {any} doc
 * @returns {{
 *   nodes: any[],
 *   namedSchemas: number[],
 *   lowerSchema: (s: any, fallbackName: string, canonicalId: string | null) => number
 * }}
 */
export function createSchemaArena(doc) {
  /** @type {any[]} */
  const nodes = [];
  /** @type {Map<string, number>} */
  const idToIdx = new Map();

  /**
   * @param {string | null} id
   * @param {string} name
   * @param {string} kind
   * @returns {number}
   */
  function allocNode(id, name, kind) {
    if (id && idToIdx.has(id)) return /** @type {number} */ (idToIdx.get(id));
    const idx = nodes.length;
    nodes.push({
      idx,
      id: id || "anon:" + String(idx),
      name,
      kind,
      summary: "",
      deprecated: false,
      facets: [],
      fields: [],
      variants: [],
      values: []
    });
    if (id) idToIdx.set(id, idx);
    return idx;
  }

  const schemasObj = (doc.components && doc.components.schemas) || doc.definitions || {};
  const schemaNames = Object.keys(schemasObj).sort(cmpStr);
  const schemaPrefix = doc.definitions ? "#/definitions/" : "#/components/schemas/";

  for (const name of schemaNames) {
    allocNode(schemaPrefix + name, name, "struct");
  }

  /**
   * @param {any} s
   * @param {string} fallbackName
   * @param {string | null} canonicalId
   * @returns {number}
   */
  function lowerSchema(s, fallbackName, canonicalId) {
    if (!s || typeof s !== "object") {
      return allocNode("scalar:any", "any", "scalar");
    }

    const refTarget = Reflect.get(s, "\x24ref");
    if (typeof refTarget === "string") {
      if (idToIdx.has(refTarget)) return /** @type {number} */ (idToIdx.get(refTarget));
      const refShort = refTarget.split("/").pop() || refTarget;
      return allocNode(refTarget, refShort, "ref");
    }

    const idx = canonicalId
      ? allocNode(canonicalId, fallbackName, "struct")
      : allocNode(null, fallbackName, "struct");
    const node = nodes[idx];
    node.summary = s.description || s.summary || "";
    if (s.deprecated) node.deprecated = true;

    let rawType = s.type;
    let nullable = Boolean(s.nullable);
    if (Array.isArray(rawType)) {
      nullable = nullable || rawType.includes("null");
      rawType = rawType.find((/** @type {string} */ t) => t !== "null") || "any";
    }

    if (s.format) node.facets.push({ k: "format", v: String(s.format) });
    if (s.default !== undefined) node.facets.push({ k: "default", v: JSON.stringify(s.default) });
    if (s.example !== undefined) node.facets.push({ k: "example", v: JSON.stringify(s.example) });
    if (s.const !== undefined) node.facets.push({ k: "const", v: JSON.stringify(s.const) });
    if (nullable) node.facets.push({ k: "nullable", v: "true" });
    if (s.deprecated) node.facets.push({ k: "deprecated", v: "true" });
    if (s.minimum !== undefined) node.facets.push({ k: "minimum", v: String(s.minimum) });
    if (s.maximum !== undefined) node.facets.push({ k: "maximum", v: String(s.maximum) });
    if (s.minLength !== undefined) node.facets.push({ k: "minLength", v: String(s.minLength) });
    if (s.maxLength !== undefined) node.facets.push({ k: "maxLength", v: String(s.maxLength) });
    if (s.minItems !== undefined) node.facets.push({ k: "minItems", v: String(s.minItems) });
    if (s.maxItems !== undefined) node.facets.push({ k: "maxItems", v: String(s.maxItems) });

    const unionList = s.oneOf || s.anyOf;
    if (Array.isArray(unionList) && unionList.length > 0) {
      node.kind = "union";
      node.facets.push({ k: "comb", v: s.oneOf ? "oneOf" : "anyOf" });
      node.variants = unionList.map((/** @type {any} */ b, /** @type {number} */ i) =>
        lowerSchema(b, fallbackName + "Variant" + String(i + 1), null)
      );
      return idx;
    }

    if (Array.isArray(s.enum) && s.enum.length > 0) {
      node.kind = "enum";
      node.values = s.enum.map((/** @type {any} */ v) => String(v));
      return idx;
    }

    if (rawType === "array" || s.items) {
      node.kind = "array";
      node.itemNode = lowerSchema(s.items || {}, fallbackName + "Item", null);
      return idx;
    }

    const props = Object.assign({}, s.properties || {});
    const reqSet = new Set(Array.isArray(s.required) ? s.required : []);
    /** @type {string[]} */
    const propOrder = Array.isArray(s["x-apic-property-order"]) ? [...s["x-apic-property-order"]] : [];
    if (Array.isArray(s.allOf)) {
      for (const part of s.allOf) {
        const partRef = part && typeof part === "object" ? Reflect.get(part, "\x24ref") : null;
        const resolved = typeof partRef === "string" && idToIdx.has(partRef)
          ? schemasObj[partRef.split("/").pop() || ""]
          : part;
        if (resolved && resolved.properties) Object.assign(props, resolved.properties);
        if (resolved && Array.isArray(resolved.required)) {
          resolved.required.forEach((/** @type {string} */ r) => reqSet.add(r));
        }
        if (resolved && Array.isArray(resolved["x-apic-property-order"])) {
          for (const k of resolved["x-apic-property-order"]) {
            if (!propOrder.includes(k)) propOrder.push(k);
          }
        }
      }
    }

    const propKeys = propOrder.length > 0
      ? propOrder.filter((/** @type {string} */ k) => Object.prototype.hasOwnProperty.call(props, k))
      : Object.keys(props);
    for (const k of Object.keys(props)) {
      if (!propKeys.includes(k)) propKeys.push(k);
    }

    if (rawType === "object" || propKeys.length > 0) {
      node.kind = "struct";
      node.fields = propKeys.map((/** @type {string} */ fname) => {
        const fSchema = props[fname] || {};
        return {
          name: fname,
          required: reqSet.has(fname),
          deprecated: Boolean(fSchema.deprecated),
          node: lowerSchema(fSchema, fname, null),
          summary: fSchema.description || ""
        };
      });
      return idx;
    }

    node.kind = "scalar";
    node.name = rawType || (s.const !== undefined ? typeof s.const : "any");
    return idx;
  }

  for (const name of schemaNames) {
    lowerSchema(schemasObj[name], name, schemaPrefix + name);
  }

  /** @type {number[]} */
  const namedSchemas = schemaNames.map((name) => /** @type {number} */ (idToIdx.get(schemaPrefix + name)));

  return { nodes, namedSchemas, lowerSchema };
}

/**
 * @param {any} arena
 * @param {number} nodeIdx
 * @param {Set<number>} [seen]
 * @param {number} [depth]
 * @returns {any}
 */
export function synthesizeSample(arena, nodeIdx, seen = new Set(), depth = 0) {
  const node = arena.nodes[nodeIdx];
  if (!node || depth > 5) return null;
  if (seen.has(nodeIdx)) return "<circular:" + String(node.name) + ">";

  const exFacet = node.facets.find(
    (/** @type {any} */ f) => f.k === "example" || f.k === "default" || f.k === "const"
  );
  if (exFacet) {
    try { return JSON.parse(exFacet.v); } catch { return exFacet.v; }
  }

  if (node.kind === "enum") return node.values[0] || "ENUM";
  if (node.kind === "union") {
    return node.variants.length ? synthesizeSample(arena, node.variants[0], seen, depth + 1) : {};
  }
  if (node.kind === "array") {
    return node.itemNode !== undefined ? [synthesizeSample(arena, node.itemNode, seen, depth + 1)] : [];
  }
  if (node.kind === "struct") {
    const nextSeen = new Set(seen);
    nextSeen.add(nodeIdx);
    /** @type {Record<string, any>} */
    const out = {};
    for (const f of node.fields) {
      if (depth >= 2 && !f.required) continue;
      out[f.name] = synthesizeSample(arena, f.node, nextSeen, depth + 1);
    }
    return out;
  }

  const fmt = (node.facets.find((/** @type {any} */ f) => f.k === "format") || {}).v || "";
  if (fmt === "uuid") return "0195f4c0-7e88-7000-8000-1a2b3c4d5e6f";
  if (fmt === "date-time") return "2026-11-30T16:45:00Z";
  if (fmt === "date") return "2026-11-30";
  if (fmt === "uri") return "https://example.com/resource";
  if (node.name === "integer" || fmt.startsWith("int")) return 1;
  if (node.name === "number" || fmt === "float" || fmt === "double") return 1.5;
  if (node.name === "boolean" || node.name === "bool") return true;
  return "string";
}
