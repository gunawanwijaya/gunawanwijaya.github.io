/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { attachJsonHighlight } from "../core/highlight.js";
import { isSplitNode } from "./layout.js";

/**
 * @typedef {(pane: HTMLElement, spec: any, api: any) => void} PaneRenderer
 * @type {Map<string, PaneRenderer>}
 */
const paneRegistry = new Map();

/**
 * Register a declarative leaf pane renderer by `kind`.
 * @param {string} kind
 * @param {PaneRenderer} renderer
 */
export function registerPane(kind, renderer) {
  paneRegistry.set(kind, renderer);
}

/** @param {string} kind */
export function getPaneRenderer(kind) {
  return paneRegistry.get(kind);
}

/**
 * @param {string | null | undefined} val
 * @returns {"horizontal" | "vertical"}
 */
export function normalizeSplit(val) {
  return val === "vertical" ? "vertical" : "horizontal";
}

/**
 * Validate a `.shape.json` formation object before applying it.
 * @param {any} doc
 * @returns {string | null} error message, or null if valid
 */
export function validateFormation(doc) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
    return "Formation root must be a JSON object.";
  }
  if (!Array.isArray(doc.views) || doc.views.length === 0) {
    return 'Formation must define a non-empty "views" array.';
  }
  const ids = new Set();
  for (const v of doc.views) {
    if (!v || typeof v !== "object" || !v.id || !v.kind) {
      return 'Every view must include "id" and "kind".';
    }
    if (ids.has(v.id)) return `Duplicate view id "${v.id}".`;
    ids.add(v.id);
    if (isSplitNode(v) && (!Array.isArray(v.panes) || v.panes.length === 0)) {
      return `Split view "${v.id}" must define a non-empty "panes" array.`;
    }
  }
  return null;
}

/** @param {any} doc */
export function renderFormationEditor(doc) {
  const area = document.getElementById("drawer-formation");
  const errEl = document.getElementById("drawer-formation-err");
  if (errEl) errEl.hidden = true;
  if (area) {
    area.textContent = JSON.stringify(doc, null, 2);
    attachJsonHighlight(area);
  }
}

/**
 * Parse and validate the `.shape.json` text in `#drawer-formation`.
 * Displays inline error banner on failure.
 * @returns {any | null}
 */
export function parseDrawerFormation() {
  const area = document.getElementById("drawer-formation");
  const errEl = document.getElementById("drawer-formation-err");
  if (!area) return null;
  try {
    const next = JSON.parse(area.textContent || "");
    const errMsg = validateFormation(next);
    if (errMsg) throw new Error(errMsg);
    if (errEl) errEl.hidden = true;
    return next;
  } catch (err) {
    if (errEl) {
      errEl.textContent = "Invalid .shape.json: " + (err instanceof Error ? err.message : String(err));
      errEl.hidden = false;
    }
    return null;
  }
}
