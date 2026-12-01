/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { cloneTemplate } from "../core/mount.js";

/** @param {number} bytes */
function fmtMB(bytes) {
  if (!bytes) return "";
  return bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * @param {HTMLElement | null} workspaceEl
 * @param {() => void} onBeforeLoadingMount
 */
export function createWorkerBridge(workspaceEl, onBeforeLoadingMount) {
  const isBundled = import.meta.url.includes("/dist/");
  const buildQuery = isBundled ? new URL(import.meta.url).search : "";
  const worker = new Worker(
    new URL((isBundled ? "./worker.min.js" : "../worker.js") + buildQuery, import.meta.url),
    { type: "module" }
  );

  const topProgEl = /** @type {HTMLElement | null} */ (document.getElementById("top-progress"));
  const topProgBarEl = /** @type {HTMLElement | null} */ (document.getElementById("top-progress-bar"));
  /** @type {Record<string, HTMLElement> | null} */
  let activeLoadRefs = null;
  let seq = 0;
  /** @type {Map<number, { resolve: (val: any) => void, reject: (err: Error) => void }>} */
  const pending = new Map();

  /**
   * @param {boolean} active
   * @param {{ phase?: string, loaded?: number, total?: number, note?: string }} [info]
   */
  function updateLoadingUI(active, info = {}) {
    if (!active) {
      if (topProgEl) topProgEl.hidden = true;
      activeLoadRefs = null;
      return;
    }

    const pct = info.total && info.loaded ? Math.min(100, Math.round((info.loaded / info.total) * 100)) : null;
    const indeterminate = pct === null;

    if (topProgEl && topProgBarEl) {
      topProgEl.hidden = false;
      topProgEl.dataset.indeterminate = String(indeterminate);
      if (pct !== null) {
        topProgBarEl.animate([{ transform: `scaleX(${pct / 100})` }], { duration: 80, fill: "forwards" });
      }
    }

    if (!activeLoadRefs && workspaceEl) {
      onBeforeLoadingMount();
      const cloned = cloneTemplate("tpl-loading");
      activeLoadRefs = cloned.refs;
      workspaceEl.dataset.mode = "single";
      workspaceEl.replaceChildren(cloned.fragment);
    }

    if (activeLoadRefs) {
      if (info.phase) activeLoadRefs.stage.textContent = info.phase;
      if (info.note) activeLoadRefs.source.textContent = info.note;
      const prog = /** @type {HTMLProgressElement | undefined} */ (activeLoadRefs.progress);
      if (pct !== null) {
        if (prog) prog.value = pct;
        activeLoadRefs.detail.textContent = `${pct}% · ${fmtMB(info.loaded || 0)} / ${fmtMB(info.total || 0)}`;
      } else {
        if (prog) prog.removeAttribute("value");
        activeLoadRefs.detail.textContent = info.loaded ? fmtMB(info.loaded) : "working…";
      }
    }
  }

  worker.addEventListener("message", (e) => {
    const data = /** @type {{ event?: string, phase?: string, loaded?: number, total?: number, note?: string, id?: number, result?: any, error?: unknown }} */ (e.data || {});
    if (data.event === "progress") {
      updateLoadingUI(true, data);
      return;
    }
    const { id, result, error } = data;
    const p = id !== undefined ? pending.get(id) : undefined;
    if (!p) return;
    pending.delete(/** @type {number} */ (id));
    if (error) p.reject(error instanceof Error ? error : new Error(String(error)));
    else p.resolve(result);
  });

  /**
   * @param {string} cmd
   * @param {Record<string, any>} [payload]
   * @returns {Promise<any>}
   */
  function rpc(cmd, payload = {}) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, cmd, payload });
    });
  }

  function getShapeRoot() {
    return new URL(isBundled ? "../" : "../../", import.meta.url).href;
  }

  async function ensureWireServiceWorker() {
    if (!("serviceWorker" in navigator) || !location.protocol.startsWith("http")) return;
    try {
      const swUrl = new URL("sw.js", getShapeRoot());
      const scopeUrl = new URL("./", swUrl);
      await navigator.serviceWorker.register(swUrl.href, { scope: scopeUrl.pathname });
      await navigator.serviceWorker.ready;

      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => {
          const onCtrl = () => {
            navigator.serviceWorker.removeEventListener("controllerchange", onCtrl);
            resolve(true);
          };
          navigator.serviceWorker.addEventListener("controllerchange", onCtrl);
          setTimeout(() => {
            navigator.serviceWorker.removeEventListener("controllerchange", onCtrl);
            resolve(false);
          }, 400);
        });
      }
    } catch { /* non-fatal in private browsing */ }
  }

  return { rpc, updateLoadingUI, getShapeRoot, ensureWireServiceWorker };
}
