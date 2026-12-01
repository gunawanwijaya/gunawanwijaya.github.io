/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { cloneTemplate, create } from "../core/mount.js";
import { icon } from "../core/svg.js";

/**
 * Resolve an icon symbol safely, falling back to `fallback` if missing from `#sh-defs`.
 * @param {string} name
 * @param {string} [fallback]
 */
export function safeIcon(name, fallback = "tree") {
  const resolved = document.getElementById("sh-icon-" + name) ? name : fallback;
  return icon(resolved);
}

/** @param {() => void} fn */
export function transitionRender(fn) {
  const doc = /** @type {Document & { startViewTransition?: (cb: () => void) => unknown }} */ (document);
  if (typeof doc.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    doc.startViewTransition(fn);
  } else {
    fn();
  }
}

/** @param {HTMLElement | null} drawerEl */
export function hideDrawer(drawerEl) {
  const pop = /** @type {HTMLElement & { hidePopover?: () => void } | null} */ (drawerEl);
  if (pop && typeof pop.hidePopover === "function") pop.hidePopover();
}

/** @param {string} importMetaUrl */
export function stampBuildFallback(importMetaUrl) {
  const buildEl = document.getElementById("drawer-build-id");
  if (buildEl && buildEl.textContent === "__BUILD_STAMP__") {
    const v = new URL(importMetaUrl).searchParams.get("v");
    buildEl.textContent = v ? `bundle \u00b7 ${v}` : "dev \u00b7 unbundled";
  }
}

/** @param {any} meta */
export function renderHeaderMeta(meta) {
  const protoEl = document.getElementById("hdr-protocol");
  const titleEl = document.getElementById("hdr-title");
  const statsEl = document.getElementById("hdr-stats");
  if (protoEl) protoEl.textContent = meta.protocol;
  if (titleEl) titleEl.textContent = String(meta.info.title) + " v" + String(meta.info.version);
  if (statsEl) {
    const p = (/** @type {number} */ n, /** @type {string} */ s) => `${n} ${n === 1 ? s : s + "s"}`;
    statsEl.textContent = `${p(meta.counts.operations, "op")} \u00b7 ${p(meta.counts.webhooks, "hook")} \u00b7 ${p(meta.counts.schemas, "schema")} (${meta.parseMs}ms)`;
  }
}

/**
 * @param {HTMLElement | null} workspaceEl
 * @param {unknown} err
 */
export function renderLoadError(workspaceEl, err) {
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

/**
 * @param {HTMLElement | null} railViewsEl
 * @param {HTMLElement | null} appEl
 * @param {any} formation
 * @param {string} activeViewId
 */
export function renderNavRail(railViewsEl, appEl, formation, activeViewId) {
  if (!formation || !railViewsEl) return;

  const views = Array.isArray(formation.views) ? formation.views : [];
  if (appEl) appEl.dataset.singleView = String(views.length <= 1);

  const items = views.map((/** @type {any} */ v) => {
    const viewId = String(v.id);
    const isActive = viewId === activeViewId;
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

/**
 * @param {{
 *   drawerEl: HTMLElement | null,
 *   appEl: HTMLElement | null,
 *   split: "horizontal" | "vertical",
 *   rail: string
 * }} opts
 */
export function syncOptionControls({ drawerEl, appEl, split, rail }) {
  if (!drawerEl) return;
  const theme = localStorage.getItem("shape-theme") || "system";
  const rawDensity = document.documentElement.getAttribute("data-density");
  const density = rawDensity === "compact" ? "compact" : "comfortable";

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
    const svg = icon(splitIconName, { color: el?.dataset.iconColor || "indigo" });
    if (el && svg) el.replaceChildren(svg);
  }
}
