/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

/** @type {WeakMap<HTMLElement, Animation>} */
const splitAnimations = new WeakMap();

/** @param {number} n */
function round1(n) {
  return Math.round(n * 10) / 10;
}

/**
 * Normalize an array of pane sizes so they sum to 100.
 * @param {number[]} raw
 * @param {number} count
 * @returns {number[]}
 */
function normalizeSizes(raw, count) {
  if (count <= 0) return [];
  if (!Array.isArray(raw) || raw.length !== count) {
    const eq = round1(100 / count);
    return Array.from({ length: count }, (_, i) => (i === count - 1 ? round1(100 - eq * (count - 1)) : eq));
  }
  const clean = raw.map((n) => (Number.isFinite(n) && n > 0 ? n : 100 / count));
  const sum = clean.reduce((a, b) => a + b, 0) || 100;
  return clean.map((n) => round1((n / sum) * 100));
}

/**
 * Attach pointer-captured + keyboard-accessible draggable dividers to an N-pane CSS grid
 * (`[pane0] [7px] [pane1] [7px] ... [paneN]`) using Web Animations API (CSP `style-src 'self'` compliant).
 *
 * @param {HTMLElement} gridEl
 * @param {HTMLElement[]} handles
 * @param {() => "col" | "row"} getAxis
 * @param {string} storageKey
 * @param {number[]} defaultSizes
 * @param {() => void} [onAfterResize]
 * @returns {() => void} cleanup
 */
export function attachMultiSplitResizer(gridEl, handles, getAxis, storageKey, defaultSizes, onAfterResize) {
  const paneCount = handles.length + 1;
  const fallback = normalizeSizes(defaultSizes, paneCount);

  /** @returns {number[]} */
  const loadSaved = () => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return [...fallback];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === paneCount && parsed.every((n) => typeof n === "number" && n >= 10)) {
        return normalizeSizes(parsed, paneCount);
      }
      if (typeof parsed === "number" && paneCount === 2 && parsed >= 15 && parsed <= 85) {
        return [round1(parsed), round1(100 - parsed)];
      }
    } catch {}
    return [...fallback];
  };

  let sizes = loadSaved();
  let lastPaintKey = "";
  let roRaf = 0;

  const persist = () => {
    localStorage.setItem(storageKey, JSON.stringify(sizes));
  };

  /** @param {boolean} [notify] */
  const paintTracks = (notify = true) => {
    const axis = getAxis();
    const minPx = axis === "col" ? "140px" : "110px";
    const trackList = sizes.map((s) => `minmax(${minPx}, ${s}fr)`).join(" 7px ");
    const paintKey = `${axis}|${trackList}`;
    if (paintKey === lastPaintKey) return;
    lastPaintKey = paintKey;

    handles.forEach((handleEl, idx) => {
      handleEl.dataset.axis = axis;
      handleEl.setAttribute("aria-orientation", axis === "col" ? "vertical" : "horizontal");
      handleEl.setAttribute("aria-valuemin", "15");
      handleEl.setAttribute("aria-valuemax", "85");
      handleEl.setAttribute("aria-valuenow", String(Math.round(sizes[idx])));
    });

    const prev = splitAnimations.get(gridEl);
    if (prev) prev.cancel();

    const frame = axis === "col"
      ? { gridTemplateColumns: trackList, gridTemplateRows: "minmax(0, 1fr)" }
      : { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateRows: trackList };

    const anim = gridEl.animate([frame], { duration: 0, fill: "forwards" });
    splitAnimations.set(gridEl, anim);
    if (notify && onAfterResize) onAfterResize();
  };

  paintTracks(false);

  /** @type {Array<() => void>} */
  const unbinders = [];

  handles.forEach((handleEl, idx) => {
    /** @param {PointerEvent} e */
    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const axis = getAxis();
      const rect = gridEl.getBoundingClientRect();
      const span = Math.max(axis === "col" ? rect.width : rect.height, 1);
      const startPos = axis === "col" ? e.clientX : e.clientY;
      const startA = sizes[idx];
      const startB = sizes[idx + 1];
      const pairTotal = startA + startB;
      const minPct = Math.min(15, pairTotal / 2);

      handleEl.dataset.dragging = "true";
      document.body.dataset.resizing = axis;
      handleEl.setPointerCapture(e.pointerId);

      /** @param {PointerEvent} mv */
      const onMove = (mv) => {
        const delta = (((axis === "col" ? mv.clientX : mv.clientY) - startPos) / span) * 100;
        const nextA = round1(Math.max(minPct, Math.min(pairTotal - minPct, startA + delta)));
        sizes[idx] = nextA;
        sizes[idx + 1] = round1(pairTotal - nextA);
        paintTracks(true);
      };

      /** @param {PointerEvent} up */
      const onUp = (up) => {
        delete handleEl.dataset.dragging;
        delete document.body.dataset.resizing;
        if (handleEl.hasPointerCapture(up.pointerId)) {
          handleEl.releasePointerCapture(up.pointerId);
        }
        persist();
        handleEl.removeEventListener("pointermove", onMove);
        handleEl.removeEventListener("pointerup", onUp);
        handleEl.removeEventListener("pointercancel", onUp);
      };

      handleEl.addEventListener("pointermove", onMove);
      handleEl.addEventListener("pointerup", onUp);
      handleEl.addEventListener("pointercancel", onUp);
    };

    const onDblClick = () => {
      sizes = [...fallback];
      localStorage.removeItem(storageKey);
      paintTracks(true);
    };

    /** @param {KeyboardEvent} e */
    const onKeyDown = (e) => {
      const axis = getAxis();
      const dec = axis === "col" ? "ArrowLeft" : "ArrowUp";
      const inc = axis === "col" ? "ArrowRight" : "ArrowDown";
      if (e.key !== dec && e.key !== inc && e.key !== "Home") return;
      e.preventDefault();
      if (e.key === "Home") {
        sizes = [...fallback];
        localStorage.removeItem(storageKey);
      } else {
        const pairTotal = sizes[idx] + sizes[idx + 1];
        const minPct = Math.min(15, pairTotal / 2);
        const step = e.key === inc ? 3 : -3;
        const nextA = round1(Math.max(minPct, Math.min(pairTotal - minPct, sizes[idx] + step)));
        sizes[idx] = nextA;
        sizes[idx + 1] = round1(pairTotal - nextA);
        persist();
      }
      paintTracks(true);
    };

    handleEl.addEventListener("pointerdown", onPointerDown);
    handleEl.addEventListener("dblclick", onDblClick);
    handleEl.addEventListener("keydown", onKeyDown);

    unbinders.push(() => {
      handleEl.removeEventListener("pointerdown", onPointerDown);
      handleEl.removeEventListener("dblclick", onDblClick);
      handleEl.removeEventListener("keydown", onKeyDown);
    });
  });

  const ro = new ResizeObserver(() => {
    if (roRaf) return;
    roRaf = requestAnimationFrame(() => {
      roRaf = 0;
      paintTracks(true);
    });
  });
  ro.observe(gridEl);

  return () => {
    if (roRaf) cancelAnimationFrame(roRaf);
    ro.disconnect();
    const anim = splitAnimations.get(gridEl);
    if (anim) {
      anim.cancel();
      splitAnimations.delete(gridEl);
    }
    for (const off of unbinders) off();
  };
}

/**
 * Backwards-compatible 2-pane resizer wrapper (used by Explorer and paired views).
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
  return attachMultiSplitResizer(gridEl, [handleEl], getAxis, storageKey, [defaultPct, 100 - defaultPct], onAfterResize);
}
