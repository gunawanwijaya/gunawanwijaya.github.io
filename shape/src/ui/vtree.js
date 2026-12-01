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
  let lastDensity = "";
  let cachedRowH = 44;
  let lastTotalPx = -1;
  let cachedScrollTop = 0;
  let cachedViewH = 400;
  /** @type {Animation | null} */
  let spacerAnim = null;

  const ro = new ResizeObserver((entries) => {
    const h = entries[0]?.contentRect?.height;
    if (h) cachedViewH = h;
  });
  ro.observe(viewportEl);

  viewportEl.addEventListener(
    "scroll",
    () => {
      cachedScrollTop = viewportEl.scrollTop;
    },
    { passive: true }
  );

  const emptyEl = create("div", "sh-vtree-empty");
  emptyEl.hidden = true;
  viewportEl.append(emptyEl);

  const pool = Array.from({ length: POOL_SIZE }, (_, slot) => {
    const r = cloneTemplate("tpl-vtree-row");
    r.root.dataset.slot = String(slot);
    r.root.hidden = true;
    spacerEl.append(r.fragment);
    return {
      root: r.root,
      refs: r.refs,
      lastY: -1,
      /** @type {Animation | null} */
      anim: null
    };
  });

  const getRowH = () => {
    const density = document.documentElement.dataset.density || "comfortable";
    if (density !== lastDensity) {
      lastDensity = density;
      cachedRowH = density === "compact" ? 32 : 44;
    }
    return cachedRowH;
  };

  function paintPool() {
    const rowH = getRowH();
    for (let i = 0; i < POOL_SIZE; i++) {
      const item = cachedRows[i];
      const slot = pool[i];
      if (!item) {
        if (!slot.root.hidden) slot.root.hidden = true;
        continue;
      }
      if (slot.root.hidden) slot.root.hidden = false;

      const y = (cachedOffset + i) * rowH;
      if (slot.lastY !== y) {
        slot.lastY = y;
        if (slot.anim) slot.anim.cancel();
        slot.anim = slot.root.animate([{ transform: `translateY(${y}px)` }], { duration: 0, fill: "forwards" });
      }

      const selected = String(ctx.selectedKey === item.key);
      if (slot.root.getAttribute("aria-selected") !== selected) {
        slot.root.setAttribute("aria-selected", selected);
      }
      if (slot.refs.badge.textContent !== item.badge) {
        slot.refs.badge.textContent = item.badge;
      }
      if (item.badgeColor) {
        if (slot.refs.badge.dataset.color !== item.badgeColor) slot.refs.badge.dataset.color = item.badgeColor;
      } else if (slot.refs.badge.dataset.color !== undefined) {
        delete slot.refs.badge.dataset.color;
      }
      if (slot.refs.label.textContent !== item.label) {
        slot.refs.label.textContent = item.label;
      }
    }
  }

  /**
   * @param {boolean} [force]
   * @param {number} [knownScrollTop]
   */
  async function refreshWindow(force = false, knownScrollTop) {
    if (inflight && !force) return;
    const rowH = getRowH();
    if (knownScrollTop !== undefined) cachedScrollTop = knownScrollTop;
    const firstVis = Math.max(0, Math.floor(cachedScrollTop / rowH) - 10);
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
      if (totalPx !== lastTotalPx) {
        lastTotalPx = totalPx;
        if (spacerAnim) spacerAnim.cancel();
        spacerAnim = spacerEl.animate([{ height: `${totalPx}px` }], { duration: 0, fill: "forwards" });
      }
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
    const rowTop = nextGlobal * rowH;
    const rowBot = rowTop + rowH;
    if (rowTop < cachedScrollTop) {
      cachedScrollTop = rowTop;
      viewportEl.scrollTop = cachedScrollTop;
    } else if (rowBot > cachedScrollTop + cachedViewH) {
      cachedScrollTop = Math.max(0, rowBot - cachedViewH);
      viewportEl.scrollTop = cachedScrollTop;
    }

    await refreshWindow(true, cachedScrollTop);
    const slot = cachedRows[nextGlobal - cachedOffset];
    return slot || cachedRows[0] || null;
  }

  return { paintPool, refreshWindow, getRowAtSlot, selectRelative };
}
