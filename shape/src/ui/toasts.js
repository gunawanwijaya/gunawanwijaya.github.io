/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { cloneTemplate, wire } from "../core/mount.js";
import { hydrateIcons, icon } from "../core/svg.js";
import { methodColor, statusColor } from "./cards.js";

const MAX_TOASTS = 5;
const AUTO_DISMISS_MS = 6500;

/**
 * @typedef {{
 *   el: HTMLElement,
 *   timer: ReturnType<typeof setTimeout> | null,
 *   snapshot: any
 * }} ToastEntry
 */

/** @type {ToastEntry[]} */
const activeToasts = [];
let stackHovered = false;
let stackWired = false;
/** @type {((snapshot: any) => void) | null} */
let restoreHandler = null;

/** @param {HTMLElement} toastEl */
function removeToast(toastEl) {
  const idx = activeToasts.findIndex((t) => t.el === toastEl);
  if (idx === -1) return;
  const [entry] = activeToasts.splice(idx, 1);
  if (entry.timer) clearTimeout(entry.timer);
  toastEl.remove();
}

/** @param {ToastEntry} entry */
function armTimer(entry) {
  if (entry.timer) clearTimeout(entry.timer);
  if (stackHovered) {
    entry.timer = null;
    return;
  }
  entry.timer = setTimeout(() => removeToast(entry.el), AUTO_DISMISS_MS);
}

/** @param {HTMLElement} stackEl */
function ensureStackWired(stackEl) {
  if (stackWired) return;
  stackWired = true;

  stackEl.addEventListener("pointerenter", () => {
    stackHovered = true;
    for (const entry of activeToasts) {
      if (entry.timer) {
        clearTimeout(entry.timer);
        entry.timer = null;
      }
    }
  });

  stackEl.addEventListener("pointerleave", () => {
    stackHovered = false;
    for (const entry of activeToasts) armTimer(entry);
  });

  wire(stackEl, {
    "inspect-toast": (_ev, btn) => {
      const card = btn.closest(".sh-toast");
      if (!(card instanceof HTMLElement)) return;
      const entry = activeToasts.find((t) => t.el === card);
      if (entry && restoreHandler) restoreHandler(entry.snapshot);
    },
    "dismiss-toast": (_ev, btn) => {
      const card = btn.closest(".sh-toast");
      if (card instanceof HTMLElement) removeToast(card);
    }
  });
}

/**
 * Push a floating bottom-right wire receipt (capped at 5).
 *
 * @param {any} dispatchRes
 * @param {(snapshot: any) => void} onSelectSnapshot
 */
export function pushWireToast(dispatchRes, onSelectSnapshot) {
  const stackEl = document.getElementById("toast-stack");
  if (!(stackEl instanceof HTMLElement) || !dispatchRes?.echo || !dispatchRes?.seed) return;

  restoreHandler = onSelectSnapshot;
  ensureStackWired(stackEl);

  while (activeToasts.length >= MAX_TOASTS) {
    removeToast(activeToasts[0].el);
  }

  const { echo, seed, net } = dispatchRes;
  const isHook = echo.direction === "webhook";
  const errCount = echo.issues.filter((/** @type {any} */ i) => i.severity === "err").length;
  const warnCount = echo.issues.filter((/** @type {any} */ i) => i.severity === "warn").length;

  const statusCode = net ? net.status : (seed.outcomes?.[0]?.code || "200");
  const timing = net?.intercepted ? ` \u00b7 ${net.elapsedMs}ms` : "";
  const stamp = new Date().toTimeString().slice(0, 8);

  const { fragment, root, refs } = cloneTemplate("tpl-toast", {
    method: isHook ? "HOOK" : seed.method,
    path: seed.path,
    httpBadge: `${statusCode}${timing}`,
    meta: `${echo.opId} \u00b7 ${stamp}`
  });

  refs.method.dataset.color = isHook ? "purple" : methodColor(seed.method);
  refs.httpBadge.dataset.color = statusColor(statusCode, Number(statusCode) >= 400);

  if (errCount > 0) {
    refs.verdict.dataset.color = "red";
    const xSvg = icon("x");
    if (xSvg) refs.verdict.append(xSvg);
    refs.verdict.append(document.createTextNode(String(errCount)));
  } else if (warnCount > 0) {
    refs.verdict.dataset.color = "amber";
    const alertSvg = icon("alert");
    if (alertSvg) refs.verdict.append(alertSvg);
    refs.verdict.append(document.createTextNode(String(warnCount)));
  } else {
    refs.verdict.dataset.color = "green";
    const okSvg = icon("check", { label: "Conformant" });
    if (okSvg) refs.verdict.append(okSvg);
  }

  root.dataset.color = errCount > 0 ? "red" : isHook ? "purple" : "blue";

  hydrateIcons(fragment);
  stackEl.append(fragment);

  /** @type {ToastEntry} */
  const entry = { el: root, timer: null, snapshot: dispatchRes };
  activeToasts.push(entry);
  armTimer(entry);
}
