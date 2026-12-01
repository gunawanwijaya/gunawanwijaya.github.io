/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { create } from "../core/mount.js";
import { signal } from "../core/signal.js";
import { getPaneRenderer, registerPane } from "./formation.js";
import { isSplitNode, mountWorkspaceLayout } from "./layout.js";
import { resolveDeepLinkFromHash, resolveNodeHash, setEntityHash } from "./router.js";
import { transitionRender } from "./shell.js";
import {
    mountComposerView,
    mountEchoOutcomesView,
    mountExplorerView,
    pushWireToast
} from "./views.js";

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
  mountEchoOutcomesView(pane, api.getLastDispatch(), api.jumpToNode);
});

/**
 * @param {{
 *   workspaceEl: HTMLElement | null,
 *   railViewsEl: HTMLElement | null,
 *   getFormation: () => any,
 *   getMeta: () => any,
 *   getActiveView: () => string,
 *   setActiveView: (id: string) => void,
 *   getSplit: () => "horizontal" | "vertical",
 *   getIsMobile: () => boolean,
 *   rpc: (cmd: string, payload?: Record<string, any>) => Promise<any>
 * }} env
 */
export function createWorkspaceController(env) {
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
  /** @type {Array<() => void>} */
  let workspaceCleanups = [];

  function clearResizers() {
    for (const stop of workspaceCleanups) stop();
    workspaceCleanups = [];
  }

  /** @param {any} meta */
  function applyHash(meta) {
    const hit = resolveDeepLinkFromHash(meta);
    if (!hit) return;
    if (hit.composerDir) {
      composerDir = hit.composerDir;
      if (hit.reqIdx !== undefined) reqIdx = hit.reqIdx;
      if (hit.whIdx !== undefined) whIdx = hit.whIdx;
      dispatchedOnce = false;
    }
    explorerCtx.selectedKey = hit.selectedKey;
    explorerCtx.initialInspect = hit.initialInspect;
  }

  /** @param {any} meta */
  function resetForMeta(meta) {
    composerDir = meta.opList.length > 0 ? "request" : "webhook";
    reqIdx = 0;
    whIdx = 0;
    dispatchedOnce = false;
    lastDispatchSig.set(null);
    explorerCtx.group = "all";
    explorerCtx.query = "";
    explorerCtx.selectedKey = "";
    explorerCtx.initialInspect = null;
    applyHash(meta);
  }

  function render() {
    const formation = env.getFormation();
    const meta = env.getMeta();
    const { workspaceEl, railViewsEl } = env;
    if (!formation || !meta || !workspaceEl || !railViewsEl) return;

    clearResizers();

    const activeId = env.getActiveView();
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

    const split = env.getSplit();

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
      const resolved = resolveNodeHash(meta, nodeIdx);
      explorerCtx.initialInspect = { refKind: "node", refIdx: nodeIdx };
      explorerCtx.selectedKey = resolved.rowKey;
      setEntityHash(resolved.hashKey, resolved.hashVal);
      if (explorerTargets.length > 0) {
        for (const t of explorerTargets) mountLeafExplorer(t.pane, t.spec);
        focusMobileKind("arena-explorer");
      } else {
        const expView = views.find((/** @type {any} */ v) => v.kind === "arena-explorer") || views[0];
        if (expView) env.setActiveView(expView.id);
        transitionRender(render);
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
          env.setActiveView(echoView.id);
          transitionRender(() => {
            render();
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
        rpc: env.rpc,
        onSelectRow: (/** @type {any} */ row) => {
          explorerCtx.selectedKey = row.key;
          explorerCtx.initialInspect = { refKind: row.refKind, refIdx: row.refIdx };
          if (row.refKind === "operation") {
            const entry = meta.opList?.[row.refIdx];
            if (entry?.id) setEntityHash("op", String(entry.id));
          } else if (row.refKind === "webhook") {
            const entry = meta.whList?.[row.refIdx];
            if (entry?.id) setEntityHash("wh", String(entry.id));
          } else if (row.refKind === "node") {
            const resolved = resolveNodeHash(meta, row.refIdx);
            setEntityHash(resolved.hashKey, resolved.hashVal);
          }
        },
        onInspected: (/** @type {any} */ res) => {
          if (res?.kind === "node" && typeof res.data?.idx === "number") {
            const resolved = resolveNodeHash(meta, res.data.idx);
            explorerCtx.selectedKey = resolved.rowKey;
            explorerCtx.initialInspect = { refKind: "node", refIdx: res.data.idx };
            setEntityHash(resolved.hashKey, resolved.hashVal);
          }
        },
        onOpenComposer: (/** @type {"request" | "webhook"} */ targetDir, /** @type {number} */ idx) => {
          composerDir = targetDir;
          if (targetDir === "webhook") {
            whIdx = idx;
            const whId = meta.whList?.[idx]?.id;
            if (whId) setEntityHash("wh", String(whId));
          } else {
            reqIdx = idx;
            const opId = meta.opList?.[idx]?.id;
            if (opId) setEntityHash("op", String(opId));
          }
          dispatchedOnce = false;

          if (composerTargets.length > 0) {
            for (const ct of composerTargets) mountLeafComposer(ct.pane, ct.mode);
            focusMobileKind("wire-composer");
          } else {
            const wb = views.find((/** @type {any} */ v) => isSplitNode(v) || v.kind === "wire-composer");
            if (wb) env.setActiveView(wb.id);
            transitionRender(render);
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
        rpc: env.rpc,
        onSelectEntry: (/** @type {"request" | "webhook"} */ dir, /** @type {number} */ idx) => {
          composerDir = dir;
          if (dir === "webhook") {
            whIdx = idx;
            const whId = meta.whList?.[idx]?.id;
            if (whId) setEntityHash("wh", String(whId));
          } else {
            reqIdx = idx;
            const opId = meta.opList?.[idx]?.id;
            if (opId) setEntityHash("op", String(opId));
          }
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
      isMobile: env.getIsMobile(),
      getMobileTabIdx: () => mobileTabIdx,
      setMobileTabIdx: (idx) => { mobileTabIdx = idx; },
      onCleanup: (fn) => workspaceCleanups.push(fn),
      mountLeaf: (spec) => {
        const pane = create("section", "sh-pane");
        const renderer = getPaneRenderer(String(spec.kind || ""));
        if (renderer) {
          renderer(pane, spec, {
            explorerTargets,
            composerTargets,
            echoTargets,
            mountLeafExplorer,
            mountLeafComposer,
            jumpToNode,
            getLastDispatch: lastDispatchSig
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

  return { render, clearResizers, resetForMeta, applyHash };
}
