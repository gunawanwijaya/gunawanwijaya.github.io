/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

/** @type {WeakMap<HTMLElement, Animation>} */
const splitAnimations = new WeakMap();

/** @param {number} n */
function clampPct(n) {
  return Math.max(15, Math.min(85, Math.round(n * 10) / 10));
}

/**
 * Attach pointer-captured + keyboard-accessible draggable divider sizing to a 3-track CSS grid
 * (`[paneA] [7px resizer] [paneB]`) using Web Animations API (100% CSP `style-src 'self'` compliant).
 *
 * @param {HTMLElement} gridEl
 * @param {HTMLElement} handleEl
 * @param {() => "col" | "row"} getAxis
 * @param {string} storageKey
 * @param {number} [defaultPct]
 * @param {() => void} [onAfterResize]
 * @returns {() => void} cleanup
 */
export function attachSplitResizer(gridEl, handleEl, getAxis, storageKey, defaultPct = 45, onAfterResize) {
  const saved = Number(localStorage.getItem(storageKey));
  let pct = Number.isFinite(saved) && saved >= 15 && saved <= 85 ? saved : defaultPct;

  const paintTracks = () => {
    const axis = getAxis();
    handleEl.dataset.axis = axis;
    handleEl.setAttribute("aria-orientation", axis === "col" ? "vertical" : "horizontal");
    handleEl.setAttribute("aria-valuemin", "15");
    handleEl.setAttribute("aria-valuemax", "85");
    handleEl.setAttribute("aria-valuenow", String(Math.round(pct)));

    const prev = splitAnimations.get(gridEl);
    if (prev) prev.cancel();

    const frame = axis === "col"
      ? { gridTemplateColumns: `minmax(160px, ${pct}fr) 7px minmax(180px, ${100 - pct}fr)`, gridTemplateRows: "minmax(0, 1fr)" }
      : { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateRows: `minmax(120px, ${pct}fr) 7px minmax(140px, ${100 - pct}fr)` };

    const anim = gridEl.animate([frame], { duration: 0, fill: "forwards" });
    splitAnimations.set(gridEl, anim);
    if (onAfterResize) onAfterResize();
  };

  paintTracks();

  /** @param {PointerEvent} e */
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const axis = getAxis();
    handleEl.dataset.dragging = "true";
    document.body.dataset.resizing = axis;
    handleEl.setPointerCapture(e.pointerId);

    /** @param {PointerEvent} mv */
    const onMove = (mv) => {
      const rect = gridEl.getBoundingClientRect();
      const raw = axis === "col"
        ? ((mv.clientX - rect.left) / Math.max(rect.width, 1)) * 100
        : ((mv.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
      pct = clampPct(raw);
      paintTracks();
    };

    /** @param {PointerEvent} up */
    const onUp = (up) => {
      delete handleEl.dataset.dragging;
      delete document.body.dataset.resizing;
      if (handleEl.hasPointerCapture(up.pointerId)) {
        handleEl.releasePointerCapture(up.pointerId);
      }
      localStorage.setItem(storageKey, String(pct));
      handleEl.removeEventListener("pointermove", onMove);
      handleEl.removeEventListener("pointerup", onUp);
      handleEl.removeEventListener("pointercancel", onUp);
    };

    handleEl.addEventListener("pointermove", onMove);
    handleEl.addEventListener("pointerup", onUp);
    handleEl.addEventListener("pointercancel", onUp);
  };

  const onDblClick = () => {
    pct = defaultPct;
    localStorage.removeItem(storageKey);
    paintTracks();
  };

  /** @param {KeyboardEvent} e */
  const onKeyDown = (e) => {
    const axis = getAxis();
    const dec = axis === "col" ? "ArrowLeft" : "ArrowUp";
    const inc = axis === "col" ? "ArrowRight" : "ArrowDown";
    if (e.key !== dec && e.key !== inc && e.key !== "Home") return;
    e.preventDefault();
    pct = e.key === "Home" ? defaultPct : clampPct(pct + (e.key === inc ? 3 : -3));
    localStorage.setItem(storageKey, String(pct));
    paintTracks();
  };

  const ro = new ResizeObserver(() => paintTracks());
  ro.observe(gridEl);

  handleEl.addEventListener("pointerdown", onPointerDown);
  handleEl.addEventListener("dblclick", onDblClick);
  handleEl.addEventListener("keydown", onKeyDown);

  return () => {
    ro.disconnect();
    const anim = splitAnimations.get(gridEl);
    if (anim) {
      anim.cancel();
      splitAnimations.delete(gridEl);
    }
    handleEl.removeEventListener("pointerdown", onPointerDown);
    handleEl.removeEventListener("dblclick", onDblClick);
    handleEl.removeEventListener("keydown", onKeyDown);
  };
}
