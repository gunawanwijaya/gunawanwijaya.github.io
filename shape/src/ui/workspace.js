/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { create } from "../core/mount.js";
import { getPaneRenderer, registerPane } from "./formation.js";
import { isSplitNode, mountWorkspaceLayout } from "./layout.js";
import { resolveNodeHash, setEntityHash } from "./router.js";
import { transitionRender } from "./shell.js";
import {
  mountComposerView,
  mountEchoOutcomesView,
  mountExplorerView,
  pushWireToast,
  syncRequestCardDiagnostics
} from "./views.js";
import {
  buildBrandStage,
  createWorkspaceState,
  isWireKind,
  treeContainsKind
} from "./workspace-state.js";

registerPane("arena-explorer", (pane, spec, api) => {
  api.explorerTargets.push({ pane, spec });
  api.mountLeafExplorer(pane, spec);
});

registerPane("wire-composer", (pane, spec, api) => {
  const mode = spec.direction === "webhook" || spec.direction === "request" ? spec.direction : "auto";
  api.composerTargets.push({ pane, mode });
  if (!api.isBrandIdle()) api.mountLeafComposer(pane, mode);
});

registerPane("echo-outcomes", (pane, _spec, api) => {
  api.echoTargets.push(pane);
  if (!api.isBrandIdle()) mountEchoOutcomesView(pane, api.getLastDispatch(), api.jumpToNode);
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
 *   getShapeRoot: () => string,
 *   rpc: (cmd: string, payload?: Record<string, any>) => Promise<any>
 * }} env
 */
export function createWorkspaceController(env) {
  const st = createWorkspaceState();
  const { explorerCtx, lastDispatch } = st;
  /** @type {Array<() => void>} */
  let workspaceCleanups = [];

  function clearResizers() {
    for (const stop of workspaceCleanups) stop();
    workspaceCleanups = [];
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
    const viewHasComposer = treeContainsKind(viewDef, "wire-composer");
    const viewHasExplorer = treeContainsKind(viewDef, "arena-explorer");

    /** @type {HTMLElement[]} */
    const echoTargets = [];
    /** @type {Array<{ pane: HTMLElement, spec: any }>} */
    const explorerTargets = [];
    /** @type {Array<{ pane: HTMLElement, mode: string }>} */
    const composerTargets = [];
    /** @type {(kind: string) => void} */
    let focusMobileKind = () => {};

    const isBrandIdle = () =>
      explorerTargets.length > 0 &&
      (composerTargets.length > 0 || echoTargets.length > 0) &&
      !isWireKind(explorerCtx.initialInspect?.refKind);

    const getInspectedWireOpId = () => {
      const cur = explorerCtx.initialInspect;
      if (!cur) return "";
      if (cur.refKind === "webhook") return String(meta.whList?.[cur.refIdx]?.id || "");
      if (cur.refKind === "operation") return String(meta.opList?.[cur.refIdx]?.id || "");
      return "";
    };

    const issuesForActiveEntry = () => {
      const echo = lastDispatch()?.echo;
      const expectedId = st.composerDir === "webhook"
        ? String(meta.whList?.[st.whIdx]?.id || "")
        : String(meta.opList?.[st.reqIdx]?.id || "");
      return echo && echo.opId === expectedId ? echo.issues || [] : [];
    };

    const syncExplorerBadges = () => {
      const echo = lastDispatch()?.echo;
      const inspectedId = getInspectedWireOpId();
      const issues = echo && inspectedId && echo.opId === inspectedId ? echo.issues || [] : [];
      for (const t of explorerTargets) syncRequestCardDiagnostics(t.pane, issues);
    };

    const syncWireIdleStage = () => {
      const idle = isBrandIdle();
      const firstWire = composerTargets[0]?.pane || echoTargets[0];
      if (!firstWire) return;

      const parent = firstWire.parentElement;
      const sharedSplit =
        parent &&
        parent.classList.contains("sh-split") &&
        !explorerTargets.some((t) => parent.contains(t.pane));

      const hosts = sharedSplit
        ? [parent]
        : [...composerTargets.map((t) => t.pane), ...echoTargets];

      for (const host of hosts) {
        const existing = host.querySelector(":scope > .sh-brand-stage");
        if (idle) {
          host.dataset.wireIdle = "true";
          if (!existing) host.append(buildBrandStage(env.getShapeRoot()));
        } else {
          delete host.dataset.wireIdle;
          existing?.remove();
        }
      }
    };

    /** @param {number} nodeIdx */
    const jumpToNode = (nodeIdx) => {
      const resolved = resolveNodeHash(meta, nodeIdx);
      explorerCtx.initialInspect = { refKind: "node", refIdx: nodeIdx };
      explorerCtx.selectedKey = resolved.rowKey;
      setEntityHash(resolved.hashKey, resolved.hashVal, true);
      if (explorerTargets.length > 0) {
        for (const t of explorerTargets) mountLeafExplorer(t.pane, t.spec);
        syncWireIdleStage();
        focusMobileKind("arena-explorer");
      } else {
        const expView = views.find((/** @type {any} */ v) => v.kind === "arena-explorer") || views[0];
        if (expView) env.setActiveView(expView.id);
        transitionRender(render);
      }
    };

    /** @param {boolean} [flash] */
    const repaintAllEchoPanes = (flash = false) => {
      syncExplorerBadges();
      if (isBrandIdle()) return;
      for (const pane of echoTargets) {
        mountEchoOutcomesView(pane, lastDispatch(), jumpToNode);
        if (flash) {
          const scroller = pane.querySelector(".sh-scroll");
          if (scroller instanceof HTMLElement) scroller.scrollTo({ top: 0, behavior: "smooth" });
          const surface = pane.querySelector(".sh-pane-surface, .sh-card");
          if (surface instanceof HTMLElement) {
            surface.classList.remove("sh-flash");
            void surface.offsetWidth;
            surface.classList.add("sh-flash");
          }
        }
      }
    };

    /** @param {any} snap */
    const restoreSnapshotFromToast = (snap) => {
      lastDispatch.set(snap);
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
     * @param {"request" | "webhook"} targetDir
     * @param {number} idx
     * @param {boolean} [focusComposer]
     */
    const syncComposerToEntry = (targetDir, idx, focusComposer = false) => {
      st.composerDir = targetDir;
      if (targetDir === "webhook") st.whIdx = idx;
      else st.reqIdx = idx;
      st.dispatchedOnce = false;
      syncWireIdleStage();

      if (composerTargets.length > 0) {
        for (const ct of composerTargets) mountLeafComposer(ct.pane, ct.mode);
        if (focusComposer) focusMobileKind("wire-composer");
      } else if (focusComposer) {
        const wb = views.find((/** @type {any} */ v) => isSplitNode(v) || v.kind === "wire-composer");
        if (wb) env.setActiveView(wb.id);
        transitionRender(render);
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
        hideOpenComposer: !env.getIsMobile() && viewHasComposer,
        getSelectedOutcomeIdx: st.getSelectedOutcomeIdx,
        onSelectOutcome: (/** @type {number} */ outIdx) => {
          st.outcomeSelectionMap.set(st.activeEntryKey(), outIdx);
        },
        onDetailMounted: (/** @type {HTMLElement} */ detailEl) => {
          const echo = lastDispatch()?.echo;
          const inspectedId = getInspectedWireOpId();
          const issues = echo && inspectedId && echo.opId === inspectedId ? echo.issues || [] : [];
          syncRequestCardDiagnostics(detailEl, issues);
        },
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
            if (entry?.id) setEntityHash("op", String(entry.id), true);
            syncComposerToEntry("request", row.refIdx, false);
          } else if (row.refKind === "webhook") {
            const entry = meta.whList?.[row.refIdx];
            if (entry?.id) setEntityHash("wh", String(entry.id), true);
            syncComposerToEntry("webhook", row.refIdx, false);
          } else if (row.refKind === "node") {
            const resolved = resolveNodeHash(meta, row.refIdx);
            setEntityHash(resolved.hashKey, resolved.hashVal, true);
            syncWireIdleStage();
          } else if (row.refKind === "endpoint") {
            setEntityHash("srv", String(row.refIdx), true);
            syncWireIdleStage();
          } else if (row.refKind === "auth") {
            setEntityHash("auth", String(row.refIdx), true);
            syncWireIdleStage();
          }
        },
        onInspected: (/** @type {any} */ res, /** @type {boolean} */ userInitiated) => {
          if (userInitiated && res?.kind === "node" && typeof res.data?.idx === "number") {
            const resolved = resolveNodeHash(meta, res.data.idx);
            explorerCtx.selectedKey = resolved.rowKey;
            explorerCtx.initialInspect = { refKind: "node", refIdx: res.data.idx };
            setEntityHash(resolved.hashKey, resolved.hashVal, true);
            syncWireIdleStage();
          }
        },
        onOpenComposer: (/** @type {"request" | "webhook"} */ targetDir, /** @type {number} */ idx) => {
          const id = targetDir === "webhook" ? meta.whList?.[idx]?.id : meta.opList?.[idx]?.id;
          if (id) setEntityHash(targetDir === "webhook" ? "wh" : "op", String(id), true);
          syncComposerToEntry(targetDir, idx, true);
        }
      });
    };

    /**
     * @param {HTMLElement} pane
     * @param {string} mode
     */
    const mountLeafComposer = (pane, mode) => {
      const entryKey = st.activeEntryKey();
      mountComposerView(pane, {
        mode,
        hidePicker: !env.getIsMobile() && viewHasExplorer,
        activeDir: mode === "webhook" ? "webhook" : mode === "request" ? "request" : st.composerDir,
        reqIdx: st.reqIdx,
        whIdx: st.whIdx,
        opList: meta.opList,
        whList: meta.whList,
        draft: st.draftMap.get(entryKey) || null,
        initialIssues: issuesForActiveEntry(),
        initialWireFrame: lastDispatch()?.echo?.wireFrame || "",
        onSaveDraft: (/** @type {any} */ d) => st.draftMap.set(entryKey, d),
        getSelectedOutcomeIdx: st.getSelectedOutcomeIdx,
        onJumpNode: jumpToNode,
        hasDispatchedOnce: st.dispatchedOnce,
        markDispatchedOnce: () => { st.dispatchedOnce = true; },
        rpc: env.rpc,
        onSelectEntry: (/** @type {"request" | "webhook"} */ dir, /** @type {number} */ idx) => {
          st.composerDir = dir;
          if (dir === "webhook") {
            st.whIdx = idx;
            const whId = meta.whList?.[idx]?.id;
            if (whId) setEntityHash("wh", String(whId), true);
            explorerCtx.selectedKey = "wh:" + String(idx);
            explorerCtx.initialInspect = { refKind: "webhook", refIdx: idx };
          } else {
            st.reqIdx = idx;
            const opId = meta.opList?.[idx]?.id;
            if (opId) setEntityHash("op", String(opId), true);
            explorerCtx.selectedKey = "op:" + String(idx);
            explorerCtx.initialInspect = { refKind: "operation", refIdx: idx };
          }
          st.dispatchedOnce = false;
          for (const t of explorerTargets) mountLeafExplorer(t.pane, t.spec);
          mountLeafComposer(pane, mode);
        },
        onDispatched: (/** @type {any} */ res) => {
          lastDispatch.set(res);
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
      getMobileTabIdx: () => st.mobileTabIdx,
      setMobileTabIdx: (idx) => { st.mobileTabIdx = idx; },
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
            isBrandIdle,
            getLastDispatch: lastDispatch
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
    syncWireIdleStage();
    if (echoTargets.length > 0 && !isBrandIdle()) repaintAllEchoPanes();
  }

  return { render, clearResizers, resetForMeta: st.resetForMeta, applyHash: st.applyHash };
}
