/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { wire } from "./src/core/mount.js";
import { signal } from "./src/core/signal.js";
import { hydrateIcons } from "./src/core/svg.js";
import { createWorkerBridge } from "./src/ui/bridge.js";
import {
  normalizeSplit,
  parseDrawerFormation,
  registerPane,
  renderFormationEditor
} from "./src/ui/formation.js";
import { createContractIntake } from "./src/ui/intake.js";
import { readHashParams, updateHash } from "./src/ui/router.js";
import {
  hideDrawer,
  renderHeaderMeta,
  renderLoadError,
  renderNavRail,
  stampBuildFallback,
  syncOptionControls,
  transitionRender
} from "./src/ui/shell.js";
import { createWorkspaceController } from "./src/ui/workspace.js";

export { registerPane };

const appEl = /** @type {HTMLElement | null} */ (document.getElementById("shape-app"));
const railViewsEl = /** @type {HTMLElement | null} */ (document.getElementById("rail-views"));
const workspaceEl = /** @type {HTMLElement | null} */ (document.getElementById("workspace"));
const drawerEl = /** @type {HTMLElement | null} */ (document.getElementById("shape-drawer"));

const mobileMQ = window.matchMedia("(max-width: 780px)");
const isMobileSig = signal(mobileMQ.matches);
const formationSig = signal(/** @type {any} */ (null));
const metaSig = signal(/** @type {any} */ (null));
const activeViewSig = signal("workbench");
const splitModeSig = signal(normalizeSplit(localStorage.getItem("shape-split")));
const railStateSig = signal(localStorage.getItem("shape-rail") || "collapsed");

/** @type {any} */
let defaultFormation = null;

/** @type {ReturnType<typeof createWorkspaceController>} */
let workspace;

const { rpc, updateLoadingUI, getShapeRoot, ensureWireServiceWorker } = createWorkerBridge(
  workspaceEl,
  () => workspace?.clearResizers()
);

workspace = createWorkspaceController({
  workspaceEl,
  railViewsEl,
  getFormation: formationSig,
  getMeta: metaSig,
  getActiveView: activeViewSig,
  setActiveView: (id) => activeViewSig.set(id),
  getSplit: splitModeSig,
  getIsMobile: isMobileSig,
  getShapeRoot,
  rpc
});

const syncControls = () =>
  syncOptionControls({ drawerEl, appEl, split: splitModeSig(), rail: railStateSig() });

const refreshRail = () =>
  renderNavRail(railViewsEl, appEl, formationSig(), activeViewSig());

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
    workspace.resetForMeta(meta);
    renderHeaderMeta(meta);
    updateLoadingUI(false);
    metaSig.set(meta);
    workspace.render();
  } catch (err) {
    updateLoadingUI(false);
    renderLoadError(workspaceEl, err);
  }
}

const intake = createContractIntake({
  onCommitFile: async (file) => {
    hideDrawer(drawerEl);
    updateLoadingUI(true, { phase: "Reading local file\u2026", loaded: file.size, total: file.size, note: file.name });
    await loadSource({ text: await file.text(), filename: file.name });
  }
});

window.addEventListener("popstate", () => {
  const formation = formationSig();
  const viewParam = readHashParams().get("view");
  const views = Array.isArray(formation?.views) ? formation.views : [];
  if (viewParam && views.some((/** @type {any} */ v) => v.id === viewParam)) {
    activeViewSig.set(viewParam);
  } else if (formation?.shell?.defaultView) {
    activeViewSig.set(formation.shell.defaultView);
  }
  const meta = metaSig();
  if (meta) {
    workspace.applyHash(meta);
    workspace.render();
  } else if (viewParam) {
    workspace.render();
  }
});

wire(document.body, {
  "toggle-rail": () => {
    const next = railStateSig() === "collapsed" ? "expanded" : "collapsed";
    localStorage.setItem("shape-rail", next);
    railStateSig.set(next);
    syncControls();
  },
  "select-view": (_ev, btn) => {
    if (!btn.dataset.view) return;
    activeViewSig.set(btn.dataset.view);
    updateHash({ view: btn.dataset.view }, { push: true });
    transitionRender(workspace.render);
  },
  "cycle-split": () => {
    const next = splitModeSig() === "horizontal" ? "vertical" : "horizontal";
    localStorage.setItem("shape-split", next);
    splitModeSig.set(next);
    syncControls();
    workspace.render();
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
      syncControls();
    });
  },
  "set-split": (_ev, btn) => {
    if (!btn.dataset.value) return;
    const next = normalizeSplit(btn.dataset.value);
    localStorage.setItem("shape-split", next);
    splitModeSig.set(next);
    syncControls();
    workspace.render();
  },
  "set-density": (_ev, btn) => {
    if (!btn.dataset.value) return;
    const d = btn.dataset.value === "compact" ? "compact" : "comfortable";
    localStorage.setItem("shape-density", d);
    document.documentElement.setAttribute("data-density", d);
    syncControls();
    workspace.render();
  },
  "load-url": async () => {
    const input = /** @type {HTMLInputElement | null} */ (document.getElementById("drawer-url"));
    const url = input ? input.value.trim() : "";
    if (!url) return;
    intake.clearPeek();
    hideDrawer(drawerEl);
    await loadSource({ url, refresh: true });
  },
  "load-peeked-file": () => intake.commitPendingFile(),
  "clear-peeked-file": () => intake.clearPeek(),
  "clear-cache": async (_ev, btn) => {
    const { cleared } = await rpc("cache.clear");
    const labelEl = btn.querySelector('[data-ref="clearLabel"]') || btn;
    const prev = labelEl.textContent;
    labelEl.textContent = cleared > 0 ? `Cleared ${cleared} ${cleared === 1 ? "spec" : "specs"}` : "Cache empty";
    setTimeout(() => { labelEl.textContent = prev; }, 1800);
  },
  "apply-formation": () => {
    const next = parseDrawerFormation();
    if (!next) return;
    formationSig.set(next);
    const validIds = new Set((next.views || []).map((/** @type {any} */ v) => v.id));
    if (!validIds.has(activeViewSig())) {
      activeViewSig.set(next.shell?.defaultView || next.views?.[0]?.id || "workbench");
    }
    refreshRail();
    workspace.render();
    hideDrawer(drawerEl);
  },
  "reset-formation": () => {
    if (!defaultFormation) return;
    const next = structuredClone(defaultFormation);
    renderFormationEditor(next);
    formationSig.set(next);
    activeViewSig.set(next.shell?.defaultView || next.views?.[0]?.id || "workbench");
    refreshRail();
    workspace.render();
  }
});

mobileMQ.addEventListener("change", (e) => {
  isMobileSig.set(e.matches);
  refreshRail();
  workspace.render();
});

(async function boot() {
  if (!location.pathname.endsWith("/") && !location.pathname.endsWith(".html")) {
    location.replace(location.pathname + "/" + location.search + location.hash);
    return;
  }

  hydrateIcons(document);
  document.addEventListener("focusin", (ev) => {
    const el = ev.target;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)) {
      el.spellcheck = false;
      el.setAttribute("autocorrect", "off");
      el.setAttribute("autocapitalize", "off");
    }
  });
  stampBuildFallback(import.meta.url);
  syncControls();
  await ensureWireServiceWorker();

  const params = new URLSearchParams(location.search);
  const fUrl = new URL(params.get("formation") || appEl?.dataset.formation || "./presets/openapi.shape.json", getShapeRoot()).href;
  const sUrl = params.get("src") || appEl?.dataset.src || "./presets/sample-openapi.json";

  const formation = await (await fetch(fUrl)).json();
  defaultFormation = structuredClone(formation);
  formationSig.set(formation);

  const hashView = readHashParams().get("view");
  const validView = hashView && (formation.views || []).some((/** @type {any} */ v) => v.id === hashView);
  activeViewSig.set(validView ? hashView : (formation.shell?.defaultView || "workbench"));
  renderFormationEditor(formation);

  if (!localStorage.getItem("shape-split") && formation.shell?.split) {
    splitModeSig.set(normalizeSplit(String(formation.shell.split)));
    syncControls();
  }

  refreshRail();
  await loadSource({ url: sUrl });
})();
