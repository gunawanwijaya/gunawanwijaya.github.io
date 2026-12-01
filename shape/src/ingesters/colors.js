/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

/**
 * Distinct 12-color HTTP method mapping (POST != PUT != PATCH != GET != DELETE).
 * @param {string} method
 */
export function colorForMethod(method) {
  switch (String(method).toUpperCase()) {
    case "GET":     return "green";
    case "POST":    return "blue";
    case "PUT":     return "amber";
    case "PATCH":   return "cyan";
    case "DELETE":  return "red";
    case "HEAD":    return "teal";
    case "OPTIONS": return "indigo";
    case "TRACE":   return "orange";
    case "QUERY":   return "lime";
    default:        return "purple";
  }
}

/**
 * Distinct schema kind color mapping.
 * @param {string} kind
 */
export function colorForNodeKind(kind) {
  switch (String(kind).toLowerCase()) {
    case "struct": return "indigo";
    case "enum":   return "teal";
    case "union":  return "purple";
    case "array":  return "orange";
    case "ref":    return "cyan";
    default:       return "blue";
  }
}

/**
 * HTTP status code color mapping (`2xx` green/teal, `3xx` cyan, `4xx` amber/orange/pink, `5xx` red).
 * @param {string | number} code
 * @param {boolean} [isError]
 */
export function colorForStatus(code, isError = false) {
  const n = Number(code);
  if (!Number.isNaN(n)) {
    if (n >= 500) return "red";
    if (n === 401 || n === 403) return "pink";
    if (n === 404) return "orange";
    if (n >= 400) return "amber";
    if (n >= 300) return "cyan";
    if (n === 201 || n === 202) return "teal";
    if (n >= 200) return "green";
  }
  return isError ? "red" : "green";
}
