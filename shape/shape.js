/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { attachJsonHighlight } from "./src/core/highlight.js";
import { cloneTemplate, create, wire } from "./src/core/mount.js";
import { signal } from "./src/core/signal.js";
import { hydrateIcons, icon } from "./src/core/svg.js";
import { createWorkerBridge } from "./src/ui/bridge.js";
import { createContractIntake } from "./src/ui/intake.js";
import { isSplitNode, mountWorkspaceLayout } from "./src/ui/layout.js";
import {
  mountComposerView,
  mountEchoOutcomesView,
  mountExplorerView,
  pushWireToast
} from "./src/ui/views.js";

const appEl = /** @type {HTMLElement | null} */ (document.getElementById("shape-app"));
const railViewsEl = /** @type {HTMLElement | null} */ (document.getElementById("rail-views"));
const workspaceEl = /** @type {HTMLElement | null} */ (document.getElementById("workspace"));
const drawerEl = /** @type {HTMLElement | null} */ (document.getElementById("shape-drawer"));

/**
 * @param {string | null | undefined} val
 * @returns {"horizontal" | "vertical"}
 */
function normalizeSplit(val) {
  return val === "vertical" ? "vertical" : "horizontal";
}

/**
 * Resolve an icon symbol safely, falling back to `fallback` if missing from `#sh-defs`.
 * @param {string} name
 * @param {string} [fallback]
 */
function safeIcon(name, fallback = "tree") {
  const resolved = document.getElementById("sh-icon-" + name) ? name : fallback;
  return icon(resolved);
}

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

/**
 * Validate a `.shape.json` formation object before applying it.
 * @param {any} doc
 * @returns {string | null} error message, or null if valid
 */
function validateFormation(doc) {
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

registerPane("arena-explorer", (pane, spec, api) => {
  api.explorerTargets.push({ pane, spec });
  api.mountLeafExplorer(pane, spec);
});

registerPane("wire-composer", (pane, spec, api) => {
  const mode = spec.direction === "webhook" || spec.direction === "request" ? spec.direction : "auto";
  api.composerTargets.push({ pane, mode });
  api.mountLeafComposer(pane, mode);
});

registerPane("echo-outcomes", (pane, _spec, api) => {
  api.echoTargets.push(pane);
  mountEchoOutcomesView(pane, lastDispatchSig(), api.jumpToNode);
});

const mobileMQ = window.matchMedia("(max-width: 780px)");
const isMobileSig = signal(mobileMQ.matches);

const formationSig = signal(/** @type {any} */ (null));
const metaSig = signal(/** @type {any} */ (null));
const activeViewSig = signal("workbench");
const splitModeSig = signal(normalizeSplit(localStorage.getItem("shape-split")));
const railStateSig = signal(localStorage.getItem("shape-rail") || "collapsed");
const lastDispatchSig = signal(/** @type {any} */ (null));

/** @type {{ group: string, query: string, selectedKey: string, initialInspect: { refKind: string, refIdx: number } | null }} */
const explorerCtx = {
  group: "all",
  query: "",
  selectedKey: "",
  initialInspect: null
};

/** @type {"request" | "webhook"} */
let composerDir = "request";
let reqIdx = 0;
let whIdx = 0;
let dispatchedOnce = false;
let mobileTabIdx = 0;
/** @type {any} */
let defaultFormation = null;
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

  const views = Array.isArray(formation.views) ? formation.views : [];
  if (appEl) appEl.dataset.singleView = String(views.length <= 1);

  const items = views.map((/** @type {any} */ v) => {
    const viewId = String(v.id);
    const isActive = viewId === activeViewSig();
    const { fragment, root, refs } = cloneTemplate("tpl-nav-btn", { label: v.label });
    root.id = "tab-" + viewId;
    root.dataset.view = viewId;
    root.title = String(v.label);
    root.tabIndex = isActive ? 0 : -1;
    root.setAttribute("aria-selected", String(isActive));
    const svg = safeIcon(String(v.icon || "tree"));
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

  const isVert = split === "vertical";
  const splitLabel = isVert ? "V Split" : "H Split";
  const splitIconName = isVert ? "split-v" : "split-h";

  document.getElementById("rail-split-btn")?.setAttribute("aria-pressed", String(isVert));
  document.getElementById("hdr-split-btn")?.setAttribute("aria-pressed", String(isVert));

  for (const id of ["rail-split-label", "hdr-split-label"]) {
    const el = document.getElementById(id);
    if (el) el.textContent = splitLabel;
  }
  for (const id of ["rail-split-icon", "hdr-split-icon"]) {
    const el = document.getElementById(id);
    const svg = safeIcon(splitIconName, "split");
    if (el && svg) el.replaceChildren(svg);
  }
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
  /** @type {(kind: string) => void} */
  let focusMobileKind = () => {};

  /** @param {number} nodeIdx */
  const jumpToNode = (nodeIdx) => {
    explorerCtx.initialInspect = { refKind: "node", refIdx: nodeIdx };
    explorerCtx.selectedKey = "sc:" + String(nodeIdx);
    if (explorerTargets.length > 0) {
      for (const t of explorerTargets) mountLeafExplorer(t.pane, t.spec);
      focusMobileKind("arena-explorer");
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
      focusMobileKind("echo-outcomes");
    } else {
      const echoView = views.find((/** @type {any} */ v) => v.kind === "echo-outcomes" || isSplitNode(v));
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
      counts: meta.counts,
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
          focusMobileKind("wire-composer");
        } else {
          const wb = views.find((/** @type {any} */ v) => isSplitNode(v) || v.kind === "wire-composer");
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
          focusMobileKind("echo-outcomes");
        }
      }
    });
  };

  const layout = mountWorkspaceLayout(workspaceEl, {
    formationId: String(formation.id || "default"),
    viewDef,
    views,
    activeId,
    split,
    isMobile: isMobileSig(),
    getMobileTabIdx: () => mobileTabIdx,
    setMobileTabIdx: (idx) => { mobileTabIdx = idx; },
    onCleanup: (fn) => workspaceCleanups.push(fn),
    mountLeaf: (spec) => {
      const pane = create("section", "sh-pane");
      const renderer = paneRegistry.get(String(spec.kind || ""));
      if (renderer) {
        renderer(pane, spec, {
          explorerTargets,
          composerTargets,
          echoTargets,
          mountLeafExplorer,
          mountLeafComposer,
          jumpToNode
        });
      } else {
        const msg = create("div", "sh-scroll");
        msg.append(create("article", "sh-card", `Unknown pane kind: "${String(spec.kind || "")}"`));
        pane.append(msg);
      }
      return pane;
    }
  });

  focusMobileKind = layout.focusKind;
  if (echoTargets.length > 0) repaintAllEchoPanes();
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
    explorerCtx.group = "all";
    explorerCtx.query = "";
    explorerCtx.selectedKey = "";
    explorerCtx.initialInspect = null;

    const protoEl = document.getElementById("hdr-protocol");
    const statsEl = document.getElementById("hdr-stats");
    if (protoEl) protoEl.textContent = meta.protocol;
    if (titleEl) titleEl.textContent = String(meta.info.title) + " v" + String(meta.info.version);
    if (statsEl) {
      const p = (/** @type {number} */ n, /** @type {string} */ s) => `${n} ${n === 1 ? s : s + "s"}`;
      statsEl.textContent = `${p(meta.counts.operations, "op")} \u00b7 ${p(meta.counts.webhooks, "hook")} \u00b7 ${p(meta.counts.schemas, "schema")} (${meta.parseMs}ms)`;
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

const intake = createContractIntake({
  onCommitFile: async (file) => {
    hideDrawer();
    updateLoadingUI(true, { phase: "Reading local file\u2026", loaded: file.size, total: file.size, note: file.name });
    await loadSource({ text: await file.text(), filename: file.name });
  }
});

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
    intake.clearPeek();
    hideDrawer();
    await loadSource({ url, refresh: true });
  },
  "load-peeked-file": () => intake.commitPendingFile(),
  "clear-peeked-file": () => intake.clearPeek(),
  "clear-cache": async (_ev, btn) => {
    const { cleared } = await rpc("cache.clear");
    const prev = btn.textContent;
    btn.textContent = cleared > 0 ? `Cleared ${cleared} cached ${cleared === 1 ? "spec" : "specs"}` : "Cache already empty";
    setTimeout(() => { btn.textContent = prev; }, 1800);
  },
  "apply-formation": () => {
    const area = document.getElementById("drawer-formation");
    const errEl = document.getElementById("drawer-formation-err");
    if (!area) return;
    try {
      const next = JSON.parse(area.textContent || "");
      const errMsg = validateFormation(next);
      if (errMsg) throw new Error(errMsg);
      if (errEl) errEl.hidden = true;
      formationSig.set(next);
      const validIds = new Set((next.views || []).map((/** @type {any} */ v) => v.id));
      if (!validIds.has(activeViewSig())) {
        activeViewSig.set(next.shell?.defaultView || next.views?.[0]?.id || "workbench");
      }
      renderNavRail();
      renderWorkspace();
      hideDrawer();
    } catch (err) {
      if (errEl) {
        errEl.textContent = "Invalid .shape.json: " + (err instanceof Error ? err.message : String(err));
        errEl.hidden = false;
      }
    }
  },
  "reset-formation": () => {
    if (!defaultFormation) return;
    const next = structuredClone(defaultFormation);
    const area = document.getElementById("drawer-formation");
    const errEl = document.getElementById("drawer-formation-err");
    if (errEl) errEl.hidden = true;
    if (area) {
      area.textContent = JSON.stringify(next, null, 2);
      attachJsonHighlight(area);
    }
    formationSig.set(next);
    activeViewSig.set(next.shell?.defaultView || next.views?.[0]?.id || "workbench");
    renderNavRail();
    renderWorkspace();
  }
});

mobileMQ.addEventListener("change", (e) => {
  isMobileSig.set(e.matches);
  renderNavRail();
  renderWorkspace();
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
  defaultFormation = structuredClone(formation);
  formationSig.set(formation);
  activeViewSig.set(formation.shell?.defaultView || "workbench");

  const formationArea = document.getElementById("drawer-formation");
  if (formationArea) {
    formationArea.textContent = JSON.stringify(formation, null, 2);
    attachJsonHighlight(formationArea);
  }

  if (!localStorage.getItem("shape-split") && formation.shell?.split) {
    splitModeSig.set(normalizeSplit(String(formation.shell.split)));
    syncOptionControls();
  }

  renderNavRail();
  await loadSource({ url: sUrl });
})();
