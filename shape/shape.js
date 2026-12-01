/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { cloneTemplate, create, wire } from "./src/core/mount.js";
import { signal } from "./src/core/signal.js";
import { hydrateIcons, icon } from "./src/core/svg.js";
import { createWorkerBridge } from "./src/ui/bridge.js";
import {
  attachSplitResizer,
  mountComposerView,
  mountEchoOutcomesView,
  mountExplorerView,
  pushWireToast
} from "./src/ui/views.js";

const appEl = /** @type {HTMLElement | null} */ (document.getElementById("shape-app"));
const railViewsEl = /** @type {HTMLElement | null} */ (document.getElementById("rail-views"));
const workspaceEl = /** @type {HTMLElement | null} */ (document.getElementById("workspace"));
const drawerEl = /** @type {HTMLElement | null} */ (document.getElementById("shape-drawer"));

/** @param {string | null | undefined} val */
function normalizeSplit(val) {
  return val === "vertical" ? "vertical" : "horizontal";
}

const formationSig = signal(/** @type {any} */ (null));
const metaSig = signal(/** @type {any} */ (null));
const activeViewSig = signal("workbench");
const splitModeSig = signal(normalizeSplit(localStorage.getItem("shape-split")));
const railStateSig = signal(localStorage.getItem("shape-rail") || "collapsed");
const lastDispatchSig = signal(/** @type {any} */ (null));

const explorerCtx = {
  group: "all",
  query: "",
  selectedKey: "",
  initialInspect: /** @type {{ refKind: string, refIdx: number } | null} */ (null)
};

/** @type {"request" | "webhook"} */
let composerDir = "request";
let reqIdx = 0;
let whIdx = 0;
let dispatchedOnce = false;
/** @type {Array<() => void>} */
let workspaceCleanups = [];

function clearWorkspaceResizers() {
  for (const stop of workspaceCleanups) stop();
  workspaceCleanups = [];
}

const { rpc, updateLoadingUI, getShapeRoot, ensureWireServiceWorker } = createWorkerBridge(
  workspaceEl,
  clearWorkspaceResizers
);

/** @param {() => void} fn */
function transitionRender(fn) {
  const doc = /** @type {Document & { startViewTransition?: (cb: () => void) => unknown }} */ (document);
  if (typeof doc.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    doc.startViewTransition(fn);
  } else {
    fn();
  }
}

function hideDrawer() {
  const pop = /** @type {HTMLElement & { hidePopover?: () => void } | null} */ (drawerEl);
  if (pop && typeof pop.hidePopover === "function") pop.hidePopover();
}

function renderNavRail() {
  const formation = formationSig();
  if (!formation || !railViewsEl) return;

  const items = (formation.views || []).map((/** @type {any} */ v) => {
    const viewId = String(v.id);
    const isActive = viewId === activeViewSig();
    const { fragment, root, refs } = cloneTemplate("tpl-nav-btn", { label: v.label });
    root.id = "tab-" + viewId;
    root.dataset.view = viewId;
    root.title = String(v.label);
    root.tabIndex = isActive ? 0 : -1;
    root.setAttribute("aria-selected", String(isActive));
    const svg = icon(String(v.icon || "tree"));
    if (svg && refs.icon) refs.icon.replaceChildren(svg);
    return fragment;
  });

  railViewsEl.replaceChildren(...items);
}

function syncOptionControls() {
  if (!drawerEl) return;
  const theme = localStorage.getItem("shape-theme") || "system";
  const rawDensity = document.documentElement.getAttribute("data-density");
  const density = rawDensity === "compact" ? "compact" : "comfortable";
  const split = splitModeSig();
  const rail = railStateSig();

  if (appEl) appEl.dataset.rail = rail;
  document.getElementById("rail-toggle-btn")?.setAttribute("aria-expanded", String(rail === "expanded"));

  for (const b of drawerEl.querySelectorAll('[data-action="set-theme"]')) {
    if (b instanceof HTMLElement) b.setAttribute("aria-checked", String(b.dataset.value === theme));
  }
  for (const b of drawerEl.querySelectorAll('[data-action="set-split"]')) {
    if (b instanceof HTMLElement) b.setAttribute("aria-checked", String(b.dataset.value === split));
  }
  for (const b of drawerEl.querySelectorAll('[data-action="set-density"]')) {
    if (b instanceof HTMLElement) b.setAttribute("aria-checked", String(b.dataset.value === density));
  }

  document.getElementById("rail-split-btn")?.setAttribute("aria-pressed", String(split === "vertical"));
  const lbl = document.getElementById("hdr-split-label");
  if (lbl) lbl.textContent = split;
}

function renderWorkspace() {
  const formation = formationSig();
  const meta = metaSig();
  if (!formation || !meta || !workspaceEl || !railViewsEl) return;

  clearWorkspaceResizers();

  const activeId = activeViewSig();
  for (const btn of railViewsEl.querySelectorAll("[data-view]")) {
    if (btn instanceof HTMLElement) {
      const selected = btn.dataset.view === activeId;
      btn.setAttribute("aria-selected", String(selected));
      btn.tabIndex = selected ? 0 : -1;
    }
  }
  workspaceEl.setAttribute("aria-labelledby", "tab-" + activeId);

  const views = Array.isArray(formation.views) ? formation.views : [];
  const viewDef = views.find((/** @type {any} */ v) => v.id === activeId) || views[0];
  if (!viewDef) return;

  const split = splitModeSig();

  /** @type {HTMLElement[]} */
  const echoTargets = [];
  /** @type {Array<{ pane: HTMLElement, spec: any }>} */
  const explorerTargets = [];
  /** @type {Array<{ pane: HTMLElement, mode: string }>} */
  const composerTargets = [];

  /** @param {number} nodeIdx */
  const jumpToNode = (nodeIdx) => {
    explorerCtx.initialInspect = { refKind: "node", refIdx: nodeIdx };
    explorerCtx.selectedKey = "sc:" + String(nodeIdx);
    if (explorerTargets.length > 0) {
      for (const t of explorerTargets) mountLeafExplorer(t.pane, t.spec);
    } else {
      const expView = views.find((/** @type {any} */ v) => v.kind === "arena-explorer") || views[0];
      if (expView) activeViewSig.set(expView.id);
      transitionRender(renderWorkspace);
    }
  };

  /** @param {boolean} [flash] */
  const repaintAllEchoPanes = (flash = false) => {
    for (const pane of echoTargets) {
      mountEchoOutcomesView(pane, lastDispatchSig(), jumpToNode);
      if (flash) {
        const scroller = pane.querySelector(".sh-scroll");
        if (scroller instanceof HTMLElement) scroller.scrollTo({ top: 0, behavior: "smooth" });
        const firstCard = pane.querySelector(".sh-card");
        if (firstCard instanceof HTMLElement) {
          firstCard.classList.remove("sh-flash");
          void firstCard.offsetWidth;
          firstCard.classList.add("sh-flash");
        }
      }
    }
  };

  /** @param {any} snap */
  const restoreSnapshotFromToast = (snap) => {
    lastDispatchSig.set(snap);
    if (echoTargets.length > 0) {
      repaintAllEchoPanes(true);
    } else {
      const echoView = views.find((/** @type {any} */ v) => v.kind === "echo-outcomes" || v.kind === "split-tree");
      if (echoView) {
        activeViewSig.set(echoView.id);
        transitionRender(() => {
          renderWorkspace();
          repaintAllEchoPanes(true);
        });
      }
    }
  };

  /**
   * @param {HTMLElement} pane
   * @param {any} [leafDef]
   */
  const mountLeafExplorer = (pane, leafDef) => {
    const groups = leafDef?.groups || ["endpoints", "operations", "webhooks", "schemas", "auth"];
    mountExplorerView(pane, {
      groups,
      splitMode: split,
      get group() { return explorerCtx.group; },
      set group(v) { explorerCtx.group = v; },
      get query() { return explorerCtx.query; },
      set query(v) { explorerCtx.query = v; },
      get selectedKey() { return explorerCtx.selectedKey; },
      initialInspect: explorerCtx.initialInspect,
      rpc,
      onSelectRow: (/** @type {any} */ row) => {
        explorerCtx.selectedKey = row.key;
        explorerCtx.initialInspect = { refKind: row.refKind, refIdx: row.refIdx };
      },
      onOpenComposer: (/** @type {"request" | "webhook"} */ targetDir, /** @type {number} */ idx) => {
        composerDir = targetDir;
        if (targetDir === "webhook") whIdx = idx;
        else reqIdx = idx;
        dispatchedOnce = false;

        if (composerTargets.length > 0) {
          for (const ct of composerTargets) mountLeafComposer(ct.pane, ct.mode);
        } else {
          const wb = views.find((/** @type {any} */ v) => v.kind === "split-tree" || v.kind === "wire-composer");
          if (wb) activeViewSig.set(wb.id);
          transitionRender(renderWorkspace);
        }
      }
    });
  };

  /**
   * @param {HTMLElement} pane
   * @param {string} mode
   */
  const mountLeafComposer = (pane, mode) => {
    mountComposerView(pane, {
      mode,
      activeDir: mode === "webhook" ? "webhook" : mode === "request" ? "request" : composerDir,
      reqIdx,
      whIdx,
      opList: meta.opList,
      whList: meta.whList,
      hasDispatchedOnce: dispatchedOnce,
      markDispatchedOnce: () => { dispatchedOnce = true; },
      rpc,
      onSelectEntry: (/** @type {"request" | "webhook"} */ dir, /** @type {number} */ idx) => {
        composerDir = dir;
        if (dir === "webhook") whIdx = idx;
        else reqIdx = idx;
        dispatchedOnce = false;
        mountLeafComposer(pane, mode);
      },
      onDispatched: (/** @type {any} */ res) => {
        lastDispatchSig.set(res);
        repaintAllEchoPanes(Boolean(res.userInitiated));
        if (res.userInitiated) {
          pushWireToast(res, restoreSnapshotFromToast);
        }
      }
    });
  };

  /**
   * @param {any} spec
   * @returns {any}
   */
  const resolveNodeSpec = (spec) => {
    if (!spec || typeof spec !== "object") return null;
    if (typeof spec.view === "string") {
      return views.find((/** @type {any} */ v) => v.id === spec.view) || null;
    }
    return spec;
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

    if (spec.kind === "split-tree" && depth < 6) {
      const splitGrid = create("div", "sh-split");
      const baseAxis = spec.axis === "row" ? "row" : "col";
      const desiredAxis = split === "vertical" ? (baseAxis === "col" ? "row" : "col") : baseAxis;
      splitGrid.dataset.axis = desiredAxis;

      const childA = buildLayoutNode(spec.first, treePath + ".0", depth + 1);
      const resizer = create("div", "sh-resizer");
      resizer.setAttribute("role", "separator");
      resizer.tabIndex = 0;
      resizer.title = "Drag to resize \u00b7 Double-click to reset";
      resizer.setAttribute("aria-label", "Resize split panes (double-click to reset)");
      const childB = buildLayoutNode(spec.second, treePath + ".1", depth + 1);

      splitGrid.append(childA, resizer, childB);

      const defaultPct = typeof spec.ratio === "number" ? spec.ratio : 50;
      const getAxis = () => (window.innerWidth <= 780 ? "row" : desiredAxis);
      const stop = attachSplitResizer(
        splitGrid,
        resizer,
        getAxis,
        "shape-tree-" + String(activeId) + "-" + treePath + "-" + desiredAxis,
        defaultPct
      );
      workspaceCleanups.push(stop);
      return splitGrid;
    }

    const pane = create("section", "sh-pane");
    if (spec.kind === "arena-explorer") {
      explorerTargets.push({ pane, spec });
      mountLeafExplorer(pane, spec);
    } else if (spec.kind === "wire-composer") {
      const mode = spec.direction === "webhook" || spec.direction === "request" ? spec.direction : "auto";
      composerTargets.push({ pane, mode });
      mountLeafComposer(pane, mode);
    } else if (spec.kind === "echo-outcomes") {
      echoTargets.push(pane);
      mountEchoOutcomesView(pane, lastDispatchSig(), jumpToNode);
    }
    return pane;
  };

  if (viewDef.kind === "split-tree") {
    workspaceEl.dataset.mode = "single";
    const rootTree = buildLayoutNode(viewDef, "root", 0);
    workspaceEl.replaceChildren(rootTree);
    repaintAllEchoPanes();
    return;
  }

  const usePaired = Boolean(viewDef.pairWith);
  workspaceEl.dataset.mode = usePaired ? "split-" + split : "single";

  const primaryPane = buildLayoutNode(viewDef, "primary", 0);
  if (!usePaired) {
    workspaceEl.replaceChildren(primaryPane);
    return;
  }

  const wsResizer = create("div", "sh-resizer");
  wsResizer.setAttribute("role", "separator");
  wsResizer.tabIndex = 0;
  wsResizer.title = "Drag to resize \u00b7 Double-click to reset";
  wsResizer.setAttribute("aria-label", "Resize composer and response panes (double-click to reset)");

  const pairedSpec = resolveNodeSpec({ view: viewDef.pairWith }) || { kind: "echo-outcomes" };
  const pairedPane = buildLayoutNode(pairedSpec, "paired", 0);

  workspaceEl.replaceChildren(primaryPane, wsResizer, pairedPane);

  const getAxis = () => (split === "vertical" || window.innerWidth <= 780 ? "row" : "col");
  workspaceCleanups.push(
    attachSplitResizer(workspaceEl, wsResizer, getAxis, "shape-ws-ratio-" + split, split === "vertical" ? 50 : 47)
  );
  repaintAllEchoPanes();
}

/** @param {{ url?: string, text?: string, filename?: string, refresh?: boolean }} payload */
async function loadSource(payload) {
  const label = payload.filename || payload.url || "contract";
  updateLoadingUI(true, { phase: "Preparing source\u2026", loaded: payload.text ? payload.text.length : 0, total: 0, note: label });
  const titleEl = document.getElementById("hdr-title");
  if (titleEl) titleEl.textContent = "Loading contract\u2026";

  try {
    const resolvedPayload = payload.url
      ? { ...payload, url: new URL(payload.url, getShapeRoot()).href }
      : payload;
    const meta = await rpc("load", resolvedPayload);

    composerDir = meta.opList.length > 0 ? "request" : "webhook";
    reqIdx = 0;
    whIdx = 0;
    dispatchedOnce = false;
    lastDispatchSig.set(null);
    explorerCtx.selectedKey = "";
    explorerCtx.initialInspect = null;

    const protoEl = document.getElementById("hdr-protocol");
    const statsEl = document.getElementById("hdr-stats");
    if (protoEl) protoEl.textContent = meta.protocol;
    if (titleEl) titleEl.textContent = String(meta.info.title) + " v" + String(meta.info.version);
    if (statsEl) {
      statsEl.textContent =
        String(meta.counts.operations) +
        " ops \u00b7 " +
        String(meta.counts.webhooks) +
        " hooks \u00b7 " +
        String(meta.counts.schemas) +
        " schemas (" +
        String(meta.parseMs) +
        "ms)";
    }

    updateLoadingUI(false);
    metaSig.set(meta);
    renderWorkspace();
  } catch (err) {
    updateLoadingUI(false);
    if (!workspaceEl) return;
    const msg = err instanceof Error ? err.message : String(err);
    const wrap = create("div", "sh-scroll");
    const card = create("article", "sh-card");
    const issue = create("div", "sh-issue", "Failed to load contract: " + msg);
    issue.dataset.color = "red";
    card.append(issue);
    wrap.append(card);
    workspaceEl.replaceChildren(wrap);
  }
}

wire(document.body, {
  "toggle-rail": () => {
    const next = railStateSig() === "collapsed" ? "expanded" : "collapsed";
    localStorage.setItem("shape-rail", next);
    railStateSig.set(next);
    syncOptionControls();
  },
  "select-view": (_ev, btn) => {
    if (!btn.dataset.view) return;
    activeViewSig.set(btn.dataset.view);
    transitionRender(renderWorkspace);
  },
  "cycle-split": () => {
    const next = splitModeSig() === "horizontal" ? "vertical" : "horizontal";
    localStorage.setItem("shape-split", next);
    splitModeSig.set(next);
    syncOptionControls();
    renderWorkspace();
  },
  "set-theme": (_ev, btn) => {
    if (!btn.dataset.value) return;
    const mode = btn.dataset.value;
    localStorage.setItem("shape-theme", mode);
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved = mode === "light" || mode === "dark" ? mode : dark ? "dark" : "light";
    transitionRender(() => {
      document.documentElement.setAttribute("data-theme-mode", mode);
      document.documentElement.setAttribute("data-theme", resolved);
      syncOptionControls();
    });
  },
  "set-split": (_ev, btn) => {
    if (!btn.dataset.value) return;
    const next = normalizeSplit(btn.dataset.value);
    localStorage.setItem("shape-split", next);
    splitModeSig.set(next);
    syncOptionControls();
    renderWorkspace();
  },
  "set-density": (_ev, btn) => {
    if (!btn.dataset.value) return;
    const d = btn.dataset.value === "compact" ? "compact" : "comfortable";
    localStorage.setItem("shape-density", d);
    document.documentElement.setAttribute("data-density", d);
    syncOptionControls();
    renderWorkspace();
  },
  "load-url": async () => {
    const input = /** @type {HTMLInputElement | null} */ (document.getElementById("drawer-url"));
    const url = input ? input.value.trim() : "";
    if (!url) return;
    hideDrawer();
    await loadSource({ url, refresh: true });
  },
  "apply-formation": () => {
    const area = /** @type {HTMLTextAreaElement | null} */ (document.getElementById("drawer-formation"));
    if (!area) return;
    try {
      const next = JSON.parse(area.value);
      formationSig.set(next);
      const validIds = new Set((next.views || []).map((/** @type {any} */ v) => v.id));
      if (!validIds.has(activeViewSig())) {
        activeViewSig.set(next.shell?.defaultView || next.views?.[0]?.id || "workbench");
      }
      renderNavRail();
      renderWorkspace();
      hideDrawer();
    } catch (err) {
      alert("Invalid .shape.json: " + (err instanceof Error ? err.message : String(err)));
    }
  }
});

const fileInput = /** @type {HTMLInputElement | null} */ (document.getElementById("drawer-file"));
fileInput?.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  hideDrawer();
  updateLoadingUI(true, { phase: "Reading local file\u2026", loaded: file.size, total: file.size, note: file.name });
  await loadSource({ text: await file.text(), filename: file.name });
});

(async function boot() {
  if (!location.pathname.endsWith("/") && !location.pathname.endsWith(".html")) {
    location.replace(location.pathname + "/" + location.search + location.hash);
    return;
  }

  hydrateIcons(document);
  syncOptionControls();
  await ensureWireServiceWorker();

  const params = new URLSearchParams(location.search);
  const fUrl = new URL(params.get("formation") || appEl?.dataset.formation || "./presets/openapi.shape.json", getShapeRoot()).href;
  const sUrl = params.get("src") || appEl?.dataset.src || "./presets/sample-openapi.json";

  const formation = await (await fetch(fUrl)).json();
  formationSig.set(formation);
  activeViewSig.set(formation.shell?.defaultView || "workbench");

  const formationArea = /** @type {HTMLTextAreaElement | null} */ (document.getElementById("drawer-formation"));
  if (formationArea) formationArea.value = JSON.stringify(formation, null, 2);

  if (!localStorage.getItem("shape-split") && formation.shell?.split) {
    splitModeSig.set(normalizeSplit(String(formation.shell.split)));
    syncOptionControls();
  }

  renderNavRail();
  await loadSource({ url: sUrl });
})();
