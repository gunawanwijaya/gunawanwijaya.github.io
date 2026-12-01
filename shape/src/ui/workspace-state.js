/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { create } from "../core/mount.js";
import { signal } from "../core/signal.js";
import { resolveDeepLinkFromHash } from "./router.js";

/** @param {string | undefined} refKind */
export function isWireKind(refKind) {
  return refKind === "operation" || refKind === "webhook";
}

/**
 * @param {any} spec
 * @param {string} targetKind
 * @returns {boolean}
 */
export function treeContainsKind(spec, targetKind) {
  if (!spec || typeof spec !== "object") return false;
  if (spec.kind === targetKind) return true;
  const kids = Array.isArray(spec.panes) ? spec.panes : Array.isArray(spec.children) ? spec.children : null;
  return kids ? kids.some((/** @type {any} */ c) => treeContainsKind(c, targetKind)) : false;
}

/** @param {string} shapeRoot */
export function buildBrandStage(shapeRoot) {
  const stage = create("div", "sh-brand-stage");
  const lockup = create("div", "sh-brand-lockup");
  const mark = create("img", "sh-brand-mark");
  mark.src = new URL("favicon.svg", shapeRoot).href;
  mark.alt = "";
  mark.width = 48;
  mark.height = 48;
  const wordmark = create("span", "sh-brand-type", "Shape");
  lockup.append(mark, wordmark);

  const sub = create("p", "sh-brand-sub", "Declarative Contract & Graph Workbench");
  const hint = create("span", "sh-badge mono", "Select an operation or webhook to compose");
  stage.append(lockup, sub, hint);
  return stage;
}

export function createWorkspaceState() {
  const lastDispatch = signal(/** @type {any} */ (null));

  /** @type {{ group: string, query: string, selectedKey: string, initialInspect: { refKind: string, refIdx: number } | null }} */
  const explorerCtx = {
    group: "all",
    query: "",
    selectedKey: "",
    initialInspect: null
  };

  /** @type {Map<string, number>} */
  const outcomeSelectionMap = new Map();
  /** @type {Map<string, { authToken: string, bindings: Record<string, string>, bodyText: string }>} */
  const draftMap = new Map();

  const state = {
    lastDispatch,
    explorerCtx,
    outcomeSelectionMap,
    draftMap,
    /** @type {"request" | "webhook"} */
    composerDir: "request",
    reqIdx: 0,
    whIdx: 0,
    dispatchedOnce: false,
    mobileTabIdx: 0,

    activeEntryKey() {
      return state.composerDir === "webhook" ? `wh:${state.whIdx}` : `op:${state.reqIdx}`;
    },

    /**
     * @param {number} count
     * @param {number} fallback
     */
    getSelectedOutcomeIdx(count, fallback) {
      const saved = outcomeSelectionMap.get(state.activeEntryKey());
      return saved !== undefined && saved >= 0 && saved < count ? saved : fallback;
    },

    /** @param {any} meta */
    seedDefaultSelection(meta) {
      if (Array.isArray(meta?.opList) && meta.opList.length > 0) {
        state.composerDir = "request";
        state.reqIdx = 0;
        state.dispatchedOnce = false;
        explorerCtx.selectedKey = "op:0";
        explorerCtx.initialInspect = { refKind: "operation", refIdx: 0 };
      } else if (Array.isArray(meta?.whList) && meta.whList.length > 0) {
        state.composerDir = "webhook";
        state.whIdx = 0;
        state.dispatchedOnce = false;
        explorerCtx.selectedKey = "wh:0";
        explorerCtx.initialInspect = { refKind: "webhook", refIdx: 0 };
      } else {
        explorerCtx.selectedKey = "";
        explorerCtx.initialInspect = null;
      }
    },

    /** @param {any} meta */
    applyHash(meta) {
      const hit = resolveDeepLinkFromHash(meta);
      if (!hit) {
        state.seedDefaultSelection(meta);
        return;
      }
      if (hit.composerDir) {
        state.composerDir = hit.composerDir;
        if (hit.reqIdx !== undefined) state.reqIdx = hit.reqIdx;
        if (hit.whIdx !== undefined) state.whIdx = hit.whIdx;
        state.dispatchedOnce = false;
      }
      explorerCtx.selectedKey = hit.selectedKey;
      explorerCtx.initialInspect = hit.initialInspect;
    },

    /** @param {any} meta */
    resetForMeta(meta) {
      state.composerDir = meta.opList.length > 0 ? "request" : "webhook";
      state.reqIdx = 0;
      state.whIdx = 0;
      state.dispatchedOnce = false;
      outcomeSelectionMap.clear();
      draftMap.clear();
      lastDispatch.set(null);
      explorerCtx.group = "all";
      explorerCtx.query = "";
      explorerCtx.selectedKey = "";
      explorerCtx.initialInspect = null;
      state.applyHash(meta);
    }
  };

  return state;
}
