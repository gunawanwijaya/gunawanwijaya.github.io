/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { create } from "../core/mount.js";
import { attachMultiSplitResizer, attachSplitResizer } from "./resizer.js";

const LEAF_LABELS = /** @type {Record<string, string>} */ ({
  "arena-explorer": "Explorer",
  "wire-composer": "Composer",
  "echo-outcomes": "Outcomes"
});

/** @param {any} spec */
export function isSplitNode(spec) {
  return Boolean(spec && (spec.kind === "split-tree" || spec.kind === "split"));
}

/**
 * Extract child specs from either `panes: [...]` or legacy `first` / `second`.
 * @param {any} spec
 * @returns {any[]}
 */
export function getSplitChildren(spec) {
  if (Array.isArray(spec.panes) && spec.panes.length > 0) {
    return spec.panes;
  }
  /** @type {any[]} */
  const out = [];
  const ratio = typeof spec.ratio === "number" ? spec.ratio : 50;
  if (spec.first) out.push({ ...spec.first, size: ratio });
  if (spec.second) out.push({ ...spec.second, size: 100 - ratio });
  return out;
}

/**
 * Mount a formation view definition (`split-tree`, `split`, `pairWith`, or single leaf)
 * into `workspaceEl`, handling desktop N-way resizers and mobile `tabs` / `stack` collapse.
 *
 * @param {HTMLElement} workspaceEl
 * @param {{
 *   viewDef: any,
 *   views: any[],
 *   activeId: string,
 *   split: "horizontal" | "vertical",
 *   isMobile: boolean,
 *   getMobileTabIdx: () => number,
 *   setMobileTabIdx: (idx: number) => void,
 *   mountLeaf: (spec: any) => HTMLElement,
 *   onCleanup: (fn: () => void) => void
 * }} opts
 * @returns {{ focusKind: (kind: string) => void }}
 */
export function mountWorkspaceLayout(workspaceEl, opts) {
  const {
    viewDef,
    views,
    activeId,
    split,
    isMobile,
    getMobileTabIdx,
    setMobileTabIdx,
    mountLeaf,
    onCleanup
  } = opts;

  /** @type {Array<(kind: string) => void>} */
  const mobileTabSwitchers = [];

  /** @param {any} spec */
  const resolveNodeSpec = (spec) => {
    if (!spec || typeof spec !== "object") return null;
    if (typeof spec.view === "string") {
      return views.find((/** @type {any} */ v) => v.id === spec.view) || null;
    }
    return spec;
  };

  /**
   * @param {any} rawSpec
   * @param {number} [depth]
   * @param {any[]} [out]
   * @returns {any[]}
   */
  const flattenLeaves = (rawSpec, depth = 0, out = []) => {
    const spec = resolveNodeSpec(rawSpec);
    if (!spec) return out;
    if (isSplitNode(spec) && depth < 6) {
      for (const child of getSplitChildren(spec)) {
        flattenLeaves(child, depth + 1, out);
      }
    } else {
      out.push(spec);
    }
    return out;
  };

  /** @param {any} spec */
  const buildCollapsedTabs = (spec) => {
    const leaves = flattenLeaves(spec);
    const wrap = create("div", "sh-collapse-tabs");
    const stage = create("div", "sh-tab-stage");
    const bar = create("div", "sh-tab-bar");
    bar.setAttribute("role", "tablist");

    let currentIdx = getMobileTabIdx();
    if (currentIdx >= leaves.length) {
      currentIdx = 0;
      setMobileTabIdx(0);
    }

    /** @type {HTMLElement[]} */
    const panels = [];
    /** @type {HTMLButtonElement[]} */
    const buttons = [];

    /** @param {number} idx */
    const selectTab = (idx) => {
      setMobileTabIdx(idx);
      panels.forEach((p, i) => { p.hidden = i !== idx; });
      buttons.forEach((b, i) => {
        b.setAttribute("aria-selected", String(i === idx));
        b.tabIndex = i === idx ? 0 : -1;
      });
    };

    leaves.forEach((leaf, idx) => {
      const panel = mountLeaf(leaf);
      panel.classList.add("sh-tab-panel");
      panel.setAttribute("role", "tabpanel");
      panel.dataset.kind = String(leaf.kind || "");
      panel.hidden = idx !== currentIdx;
      stage.append(panel);
      panels.push(panel);

      const btn = /** @type {HTMLButtonElement} */ (
        create("button", "sh-tab-btn", String(leaf.label || LEAF_LABELS[leaf.kind] || leaf.kind))
      );
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(idx === currentIdx));
      btn.tabIndex = idx === currentIdx ? 0 : -1;
      btn.addEventListener("click", () => selectTab(idx));
      bar.append(btn);
      buttons.push(btn);
    });

    mobileTabSwitchers.push((kind) => {
      const idx = leaves.findIndex((l) => l.kind === kind);
      if (idx >= 0) selectTab(idx);
    });

    wrap.append(stage, bar);
    return wrap;
  };

  /** @param {any} spec */
  const buildCollapsedStack = (spec) => {
    const stack = create("div", "sh-stack");
    stack.dataset.collapse = "stack";
    for (const leaf of flattenLeaves(spec)) {
      stack.append(mountLeaf(leaf));
    }
    return stack;
  };

  /**
   * @param {any} rawSpec
   * @param {string} treePath
   * @param {number} depth
   * @returns {HTMLElement}
   */
  const buildLayoutNode = (rawSpec, treePath, depth) => {
    const spec = resolveNodeSpec(rawSpec);
    if (!spec) return create("section", "sh-pane");

    if (isSplitNode(spec) && depth < 6) {
      const collapseMode = spec.collapse === "tabs" ? "tabs" : "stack";
      if (isMobile) {
        return collapseMode === "tabs" ? buildCollapsedTabs(spec) : buildCollapsedStack(spec);
      }

      const children = getSplitChildren(spec);
      if (children.length === 1) return buildLayoutNode(children[0], treePath + ".0", depth + 1);

      const splitGrid = create("div", "sh-split");
      const baseAxis = spec.axis === "row" ? "row" : "col";
      const desiredAxis = split === "vertical" ? (baseAxis === "col" ? "row" : "col") : baseAxis;
      splitGrid.dataset.axis = desiredAxis;

      /** @type {HTMLElement[]} */
      const handles = [];
      /** @type {number[]} */
      const defaultSizes = [];

      children.forEach((child, idx) => {
        if (idx > 0) {
          const resizer = create("div", "sh-resizer");
          resizer.setAttribute("role", "separator");
          resizer.tabIndex = 0;
          resizer.title = "Drag to resize \u00b7 Double-click to reset";
          resizer.setAttribute("aria-label", "Resize split panes (double-click to reset)");
          splitGrid.append(resizer);
          handles.push(resizer);
        }
        splitGrid.append(buildLayoutNode(child, treePath + "." + String(idx), depth + 1));
        defaultSizes.push(typeof child.size === "number" ? child.size : 100 / children.length);
      });

      const stop = attachMultiSplitResizer(
        splitGrid,
        handles,
        () => desiredAxis,
        "shape-tree-" + String(activeId) + "-" + treePath + "-" + desiredAxis,
        defaultSizes
      );
      onCleanup(stop);
      return splitGrid;
    }

    return mountLeaf(spec);
  };

  if (isSplitNode(viewDef)) {
    workspaceEl.dataset.mode = "single";
    workspaceEl.replaceChildren(buildLayoutNode(viewDef, "root", 0));
  } else {
    const usePaired = Boolean(viewDef.pairWith);
    workspaceEl.dataset.mode = usePaired ? "split-" + split : "single";

    const primaryPane = buildLayoutNode(viewDef, "primary", 0);
    if (!usePaired) {
      workspaceEl.replaceChildren(primaryPane);
    } else {
      const wsResizer = create("div", "sh-resizer");
      wsResizer.setAttribute("role", "separator");
      wsResizer.tabIndex = 0;
      wsResizer.title = "Drag to resize \u00b7 Double-click to reset";
      wsResizer.setAttribute("aria-label", "Resize composer and response panes (double-click to reset)");

      const pairedSpec = resolveNodeSpec({ view: viewDef.pairWith }) || { kind: "echo-outcomes" };
      const pairedPane = buildLayoutNode(pairedSpec, "paired", 0);

      workspaceEl.replaceChildren(primaryPane, wsResizer, pairedPane);
      const getAxis = () => (split === "vertical" || isMobile ? "row" : "col");
      onCleanup(
        attachSplitResizer(workspaceEl, wsResizer, getAxis, "shape-ws-ratio-" + split, split === "vertical" ? 50 : 47)
      );
    }
  }

  return {
    focusKind: (kind) => {
      for (const fn of mobileTabSwitchers) fn(kind);
    }
  };
}
