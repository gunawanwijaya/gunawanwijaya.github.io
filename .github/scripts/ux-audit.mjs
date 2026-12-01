/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

/**
 * Poll until a browser JS predicate returns truthy.
 * @param {{ evaluate: <T>(expr: string) => Promise<T> }} cdp
 * @param {string} expr
 * @param {number} [timeoutMs]
 */
export async function waitFor(cdp, expr, timeoutMs = 6000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await cdp.evaluate(`Boolean(${expr})`)) return;
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(`Timed out waiting for: ${expr}`);
}

/**
 * Golden-standard WCAG 2.2 AA viewport geometry, overflow, a11y & ergonomics auditor.
 * Works on any page in the monorepo (`/`, `/shape/`, etc.).
 *
 * @param {{ evaluate: <T>(expr: string) => Promise<T> }} cdp
 * @param {string} label
 * @param {{ forbidTables?: boolean, checkSpellcheck?: boolean, containerSelectors?: string }} [opts]
 */
export async function auditViewportUX(cdp, label, opts = {}) {
  const forbidTables = opts.forbidTables ?? false;
  const checkSpellcheck = opts.checkSpellcheck ?? true;
  const selectors =
    opts.containerSelectors || "main, section, article, .sh-card, .sh-prop-row, .sh-bind-row, .sh-pane-surface";

  return await cdp.evaluate(`(() => {
    const hiccups = [];
    const vis = (el) => {
      if (!(el instanceof HTMLElement) || el.hidden) return false;
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden") return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };

    // 1. Root horizontal document overflow
    if (document.documentElement.scrollWidth > window.innerWidth + 1) {
      hiccups.push({
        kind: "document-horizontal-overflow",
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth
      });
    }

    // 2. Optional strict no-<table> check
    if (${JSON.stringify(forbidTables)}) {
      const tables = document.querySelectorAll("table").length;
      if (tables > 0) hiccups.push({ kind: "legacy-table", count: tables });
    }

    // 3. Container horizontal bleed
    for (const el of document.querySelectorAll(${JSON.stringify(selectors)})) {
      if (!vis(el)) continue;
      const st = getComputedStyle(el);
      if (st.overflowX === "auto" || st.overflowX === "scroll" || st.overflowX === "hidden") continue;
      if (el.scrollWidth > el.clientWidth + 2) {
        hiccups.push({
          kind: "horizontal-bleed",
          selector: el.className || el.tagName.toLowerCase(),
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          sample: (el.textContent || "").trim().slice(0, 48)
        });
      }
    }

    // 4. Code/editor vertical border clipping
    for (const ed of document.querySelectorAll(".sh-payload-editor, .sh-wire-pre")) {
      if (!vis(ed)) continue;
      const st = getComputedStyle(ed);
      const canScrollY = st.overflowY === "auto" || st.overflowY === "scroll";
      if (!canScrollY && ed.scrollHeight > ed.clientHeight + 2) {
        hiccups.push({
          kind: "vertical-border-spill",
          selector: ed.className,
          scrollHeight: ed.scrollHeight,
          clientHeight: ed.clientHeight
        });
      }
    }

    // 5. Blank / collapsed scroll regions
    for (const sc of document.querySelectorAll(".sh-scroll")) {
      if (!vis(sc)) continue;
      const r = sc.getBoundingClientRect();
      if (r.height < 40) {
        hiccups.push({ kind: "collapsed-scroller", selector: sc.className, height: Math.round(r.height) });
      }
    }

    // 6. Input / contenteditable spellcheck & autocorrect hygiene
    if (${JSON.stringify(checkSpellcheck)}) {
      for (const inp of document.querySelectorAll("input, textarea, [contenteditable]")) {
        if (!vis(inp)) continue;
        const type = inp.getAttribute("type");
        if (type === "file" || type === "hidden") continue;
        const spell = inp.getAttribute("spellcheck");
        const corr = inp.getAttribute("autocorrect");
        if (spell !== "false" || corr !== "off") {
          hiccups.push({
            kind: "input-autocorrect-leak",
            tag: inp.tagName.toLowerCase(),
            name: inp.getAttribute("name") || inp.getAttribute("data-ref") || inp.id || inp.className,
            spellcheck: spell,
            autocorrect: corr
          });
        }
      }
    }

    // 7. Interactive hit-target ergonomics (WCAG 2.2 AA 2.5.8 — exempts inline prose links)
    for (const btn of document.querySelectorAll("a[href], button, select, summary, [role='tab'], [role='option']")) {
      if (!vis(btn)) continue;
      if (btn.tagName === "A" && getComputedStyle(btn).display === "inline") continue;
      const r = btn.getBoundingClientRect();
      if (r.width < 24 || r.height < 20) {
        hiccups.push({
          kind: "tiny-hit-target",
          selector: btn.className || btn.tagName.toLowerCase(),
          w: Math.round(r.width),
          h: Math.round(r.height),
          text: (btn.textContent || "").trim().slice(0, 28)
        });
      }
    }

    // 8. Accessible name check on visible buttons & form controls
    for (const ctrl of document.querySelectorAll("button, input, select, textarea")) {
      if (!vis(ctrl)) continue;
      const hasName = Boolean(
        ctrl.getAttribute("aria-label") ||
        ctrl.getAttribute("aria-labelledby") ||
        ctrl.getAttribute("title") ||
        ctrl.closest("label") ||
        (ctrl.id && document.querySelector(\`label[for="\${CSS.escape(ctrl.id)}"]\`)) ||
        (ctrl.textContent || "").trim()
      );
      if (!hasName) {
        hiccups.push({
          kind: "missing-accessible-name",
          tag: ctrl.tagName.toLowerCase(),
          selector: ctrl.className || ctrl.getAttribute("data-ref") || ctrl.getAttribute("name")
        });
      }
    }

    // 9. Broken image check
    for (const img of document.querySelectorAll("img")) {
      if (!vis(img)) continue;
      if (img.complete && img.naturalWidth === 0) {
        hiccups.push({ kind: "broken-image", src: img.getAttribute("src") });
      }
    }

    const hlRegistry = globalThis.CSS?.highlights;
    const highlights = {};
    if (hlRegistry) {
      for (const [k, v] of hlRegistry.entries()) highlights[k] = v.size;
    }

    return {
      viewport: ${JSON.stringify(label)},
      innerSize: [window.innerWidth, window.innerHeight],
      hiccupCount: hiccups.length,
      hiccups: hiccups.slice(0, 25),
      highlights
    };
  })()`);
}
