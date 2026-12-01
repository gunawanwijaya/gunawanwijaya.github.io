/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

export const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * @param {string} name
 * @param {{ label?: string, class?: string, color?: string }} [opts]
 * @returns {SVGSVGElement | null}
 */
export function icon(name, opts = {}) {
  if (!name || typeof name !== "string") return null;
  const svg = /** @type {SVGSVGElement} */ (document.createElementNS(SVG_NS, "svg"));
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", `sh-icon${opts.class ? ` ${opts.class}` : ""}`);
  svg.setAttribute("focusable", "false");
  if (opts.color) {
    svg.dataset.color = opts.color;
  }
  if (opts.label) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", String(opts.label));
  } else {
    svg.setAttribute("aria-hidden", "true");
  }
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `#sh-icon-${name}`);
  svg.append(use);
  return svg;
}

/** @param {ParentNode} [root] */
export function hydrateIcons(root = document) {
  for (const slot of root.querySelectorAll("[data-icon]")) {
    if (!(slot instanceof HTMLElement)) continue;
    const name = slot.dataset.icon;
    if (!name) continue;
    const svg = icon(name, { color: slot.dataset.iconColor });
    if (svg) slot.replaceChildren(svg);
  }
}
