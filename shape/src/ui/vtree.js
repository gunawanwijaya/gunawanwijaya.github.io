/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { cloneTemplate, create } from "../core/mount.js";

const POOL_SIZE = 56;

const EMPTY_GROUP_COPY = /** @type {Record<string, string>} */ ({
  auth: "No securitySchemes defined in this contract.",
  webhooks: "No webhooks defined in this contract.",
  endpoints: "No servers defined in this contract.",
  operations: "No operations defined in this contract.",
  schemas: "No named schemas defined in this contract."
});

/**
 * Virtualized row pool backed by Worker `explorer.query` windowing.
 *
 * @param {HTMLElement} viewportEl
 * @param {HTMLElement} spacerEl
 * @param {any} ctx
 */
export function createVirtualTree(viewportEl, spacerEl, ctx) {
  let cachedOffset = -1;
  let cachedTotal = 0;
  /** @type {any[]} */
  let cachedRows = [];
  let inflight = false;

  const emptyEl = create("div", "sh-vtree-empty");
  emptyEl.hidden = true;
  viewportEl.append(emptyEl);

  const pool = Array.from({ length: POOL_SIZE }, (_, slot) => {
    const r = cloneTemplate("tpl-vtree-row");
    r.root.dataset.slot = String(slot);
    r.root.hidden = true;
    spacerEl.append(r.fragment);
    return r;
  });

  const getRowH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sh-row-h")) || 44;

  function paintPool() {
    const rowH = getRowH();
    for (let i = 0; i < POOL_SIZE; i++) {
      const item = cachedRows[i];
      const slot = pool[i];
      if (!item) {
        slot.root.hidden = true;
        continue;
      }
      slot.root.hidden = false;
      const y = (cachedOffset + i) * rowH;
      slot.root.animate([{ transform: "translateY(" + String(y) + "px)" }], { duration: 0, fill: "forwards" });
      slot.root.setAttribute("aria-selected", String(ctx.selectedKey === item.key));
      slot.refs.badge.textContent = item.badge;
      if (item.badgeColor) slot.refs.badge.dataset.color = item.badgeColor;
      else delete slot.refs.badge.dataset.color;
      slot.refs.label.textContent = item.label;
    }
  }

  /** @param {boolean} [force] */
  async function refreshWindow(force = false) {
    if (inflight && !force) return;
    const rowH = getRowH();
    const firstVis = Math.max(0, Math.floor(viewportEl.scrollTop / rowH) - 10);
    if (!force && firstVis === cachedOffset) {
      paintPool();
      return;
    }
    inflight = true;
    const res = await ctx.rpc("explorer.query", {
      group: ctx.group,
      query: ctx.query,
      offset: firstVis,
      limit: POOL_SIZE
    });
    inflight = false;
    cachedOffset = res.offset;
    cachedTotal = res.total;
    cachedRows = res.rows;

    if (res.total === 0) {
      const q = String(ctx.query || "").trim();
      emptyEl.textContent = q
        ? `No matches for "${q}"`
        : EMPTY_GROUP_COPY[ctx.group] || "No items in this view.";
      spacerEl.hidden = true;
      emptyEl.hidden = false;
    } else {
      spacerEl.hidden = false;
      emptyEl.hidden = true;
      const totalPx = Math.max(res.total * rowH, 1);
      spacerEl.animate([{ height: String(totalPx) + "px" }], { duration: 0, fill: "forwards" });
    }
    paintPool();
  }

  /** @param {number} slotIdx */
  function getRowAtSlot(slotIdx) {
    return cachedRows[slotIdx] || null;
  }

  /**
   * Step selection up/down across virtualized rows and return the newly selected item, or null.
   * @param {number} delta
   * @returns {Promise<any | null>}
   */
  async function selectRelative(delta) {
    if (cachedTotal <= 0 || cachedRows.length === 0) return null;
    const curSlot = cachedRows.findIndex((r) => r && r.key === ctx.selectedKey);
    const curGlobal = curSlot >= 0 ? cachedOffset + curSlot : 0;
    const nextGlobal = Math.max(0, Math.min(cachedTotal - 1, curGlobal + delta));
    if (nextGlobal === curGlobal && curSlot >= 0) return cachedRows[curSlot];

    const rowH = getRowH();
    const viewTop = viewportEl.scrollTop;
    const viewBot = viewTop + viewportEl.clientHeight;
    const rowTop = nextGlobal * rowH;
    const rowBot = rowTop + rowH;
    if (rowTop < viewTop) viewportEl.scrollTop = rowTop;
    else if (rowBot > viewBot) viewportEl.scrollTop = Math.max(0, rowBot - viewportEl.clientHeight);

    await refreshWindow(true);
    const slot = cachedRows[nextGlobal - cachedOffset];
    return slot || cachedRows[0] || null;
  }

  return { paintPool, refreshWindow, getRowAtSlot, selectRelative };
}
