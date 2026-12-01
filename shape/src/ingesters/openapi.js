/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { colorForMethod, colorForNodeKind } from "./colors.js";
import { cmpStr, createSchemaArena, synthesizeSample } from "./schema.js";

export { colorForMethod, colorForNodeKind, synthesizeSample };

const HTTP_METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace", "query"];

/**
 * @param {string} a
 * @param {string} b
 */
function cmpStatus(a, b) {
  if (a === "default") return 1;
  if (b === "default") return -1;
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  return cmpStr(a, b);
}

/** @param {any} doc */
export function ingestOpenAPI(doc) {
  const protocolVer = doc.openapi
    ? "openapi@" + String(doc.openapi)
    : doc.swagger
      ? "swagger@" + String(doc.swagger)
      : "openapi@unknown";

  const { nodes, namedSchemas, lowerSchema } = createSchemaArena(doc);

  /** @type {any[]} */
  const endpoints = [];
  if (Array.isArray(doc.servers)) {
    doc.servers.forEach((/** @type {any} */ srv, /** @type {number} */ i) => {
      const vars = [];
      if (srv.variables) {
        for (const vk of Object.keys(srv.variables).sort(cmpStr)) {
          const v = srv.variables[vk];
          vars.push({ name: vk, default: v.default || "", values: Array.isArray(v.enum) ? v.enum : [] });
        }
      }
      endpoints.push({ id: "server-" + String(i), url: srv.url || "/", summary: srv.description || "", variables: vars });
    });
  } else if (doc.host) {
    const scheme = Array.isArray(doc.schemes) && doc.schemes[0] ? doc.schemes[0] : "https";
    endpoints.push({
      id: "server-0",
      url: scheme + "://" + String(doc.host) + String(doc.basePath || ""),
      summary: "Swagger 2.0 host",
      variables: []
    });
  }

  /** @type {any[]} */
  const auth = [];
  const secSchemes = (doc.components && doc.components.securitySchemes) || doc.securityDefinitions || {};
  for (const ak of Object.keys(secSchemes).sort(cmpStr)) {
    const sc = secSchemes[ak] || {};
    const facets = [];
    if (sc.scheme) facets.push({ k: "scheme", v: sc.scheme });
    if (sc.in) facets.push({ k: "in", v: sc.in });
    if (sc.name) facets.push({ k: "headerOrParam", v: sc.name });
    if (sc.bearerFormat) facets.push({ k: "format", v: sc.bearerFormat });
    auth.push({ id: ak, kind: sc.type || "unknown", facets });
  }

  /**
   * @param {string} method
   * @param {string} pathOrName
   * @param {any} op
   * @param {string} direction
   * @param {any[]} [inheritedParams]
   */
  function lowerOperation(method, pathOrName, op, direction, inheritedParams) {
    const opId = op.operationId || method + "_" + pathOrName.replace(/[^a-zA-Z0-9]/g, "_");
    const mergedParams = [...(inheritedParams || []), ...(Array.isArray(op.parameters) ? op.parameters : [])];
    const bindings = [];
    let body = null;

    for (const p of mergedParams) {
      if (!p) continue;
      if (p.in === "body" && p.schema) {
        body = {
          mediaType: "application/json",
          required: Boolean(p.required),
          node: lowerSchema(p.schema, opId + "Body", null)
        };
        continue;
      }
      const pSchema = p.schema || { type: p.type || "string", format: p.format };
      bindings.push({
        in: p.in || "query",
        name: p.name || "param",
        required: Boolean(p.required || p.in === "path"),
        node: lowerSchema(pSchema, p.name || "param", null)
      });
    }

    if (op.requestBody && op.requestBody.content) {
      const mt = Object.keys(op.requestBody.content).sort(cmpStr)[0];
      if (mt) {
        const mediaObj = op.requestBody.content[mt] || {};
        body = {
          mediaType: mt,
          required: Boolean(op.requestBody.required),
          node: lowerSchema(mediaObj.schema || mediaObj.itemSchema || {}, opId + "Input", null)
        };
      }
    }

    const outcomes = [];
    const responses = op.responses || {};
    for (const code of Object.keys(responses).sort(cmpStatus)) {
      const r = responses[code] || {};
      let mediaType = "";
      let streaming = false;
      let outNode = null;

      if (r.content) {
        mediaType = Object.keys(r.content).sort(cmpStr)[0] || "";
        if (mediaType) {
          const mo = r.content[mediaType] || {};
          streaming = Boolean(mo.itemSchema) || mediaType.includes("event-stream") || mediaType.includes("ndjson");
          outNode = lowerSchema(mo.itemSchema || mo.schema || {}, opId + "_" + code, null);
        }
      } else if (r.schema) {
        mediaType = "application/json";
        outNode = lowerSchema(r.schema, opId + "_" + code, null);
      }

      const headers = [];
      if (r.headers) {
        for (const hk of Object.keys(r.headers).sort(cmpStr)) {
          const hObj = r.headers[hk] || {};
          headers.push({
            name: hk,
            required: Boolean(hObj.required),
            node: lowerSchema(hObj.schema || { type: hObj.type || "string" }, hk, null)
          });
        }
      }

      const numCode = Number(code);
      outcomes.push({
        code,
        isError: code === "default" || (!Number.isNaN(numCode) && numCode >= 400),
        streaming,
        summary: r.description || "",
        mediaType,
        node: outNode,
        headers
      });
    }

    const secList = op.security !== undefined ? op.security : doc.security;
    /** @type {string[]} */
    const opAuth = [];
    if (Array.isArray(secList)) {
      for (const reqObj of secList) {
        for (const k of Object.keys(reqObj || {})) {
          if (!opAuth.includes(k)) opAuth.push(k);
        }
      }
    }

    return {
      id: opId,
      direction,
      method: method.toUpperCase(),
      path: pathOrName,
      summary: op.summary || op.description || "",
      auth: opAuth,
      bindings,
      body,
      outcomes
    };
  }

  /** @type {any[]} */
  const operations = [];
  const pathsObj = doc.paths || {};
  for (const pathKey of Object.keys(pathsObj).sort(cmpStr)) {
    const item = pathsObj[pathKey] || {};
    const commonParams = Array.isArray(item.parameters) ? item.parameters : [];
    for (const m of HTTP_METHODS) {
      if (item[m] && typeof item[m] === "object") {
        operations.push(lowerOperation(m, pathKey, item[m], "request", commonParams));
      }
    }
    if (item.additionalOperations && typeof item.additionalOperations === "object") {
      for (const customM of Object.keys(item.additionalOperations).sort(cmpStr)) {
        operations.push(lowerOperation(customM, pathKey, item.additionalOperations[customM], "request", commonParams));
      }
    }
  }

  /** @type {any[]} */
  const webhooks = [];
  const whObj = doc.webhooks || {};
  for (const whName of Object.keys(whObj).sort(cmpStr)) {
    const item = whObj[whName] || {};
    for (const m of HTTP_METHODS) {
      if (item[m] && typeof item[m] === "object") {
        webhooks.push(lowerOperation(m, whName, item[m], "webhook", item.parameters));
      }
    }
  }

  /** @type {any[]} */
  const explorerRows = [];
  endpoints.forEach((ep, i) => {
    explorerRows.push({ key: "ep:" + String(i), group: "endpoints", badge: "SRV", badgeColor: "cyan", label: ep.url, sub: ep.summary, refKind: "endpoint", refIdx: i });
  });
  operations.forEach((op, i) => {
    explorerRows.push({ key: "op:" + String(i), group: "operations", badge: op.method, badgeColor: colorForMethod(op.method), label: String(op.path), sub: op.id, refKind: "operation", refIdx: i });
  });
  webhooks.forEach((wh, i) => {
    explorerRows.push({ key: "wh:" + String(i), group: "webhooks", badge: "HOOK", badgeColor: "purple", label: wh.path, sub: wh.id, refKind: "webhook", refIdx: i });
  });
  namedSchemas.forEach((/** @type {number} */ nodeIdx) => {
    const n = nodes[nodeIdx];
    explorerRows.push({ key: "sc:" + String(nodeIdx), group: "schemas", badge: n.kind.toUpperCase(), badgeColor: colorForNodeKind(n.kind), label: n.name, sub: n.fields.length ? String(n.fields.length) + " fields" : "", refKind: "node", refIdx: nodeIdx });
  });
  auth.forEach((au, i) => {
    explorerRows.push({ key: "au:" + String(i), group: "auth", badge: "AUTH", badgeColor: "pink", label: au.id, sub: au.kind, refKind: "auth", refIdx: i });
  });

  return {
    protocol: protocolVer,
    info: {
      title: (doc.info && doc.info.title) || "Untitled Contract",
      version: (doc.info && doc.info.version) || "0.0.0",
      summary: (doc.info && (doc.info.summary || doc.info.description)) || ""
    },
    endpoints,
    auth,
    operations,
    webhooks,
    nodes,
    namedSchemas,
    explorerRows
  };
}
