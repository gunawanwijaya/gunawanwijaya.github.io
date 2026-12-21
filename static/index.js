// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya

const root = document.documentElement;
const media = matchMedia("(prefers-color-scheme: dark)");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

function buildFaviconUri(resolved) {
  const bg = resolved === "dark" ? "#141922" : "#f0f2f5";
  const fg = resolved === "dark" ? "#f06565" : "#d34f4f";
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 6 6">` +
    `<rect fill="${bg}" width="6" height="6" rx="1.15"/>` +
    `<g fill="${fg}" transform="translate(0.5,0.5)" shape-rendering="crispEdges">` +
    `<rect x="1" y="0" width="1" height="1"/><rect x="3" y="0" width="1" height="1"/>` +
    `<rect x="0" y="1" width="1" height="2"/><rect x="2" y="1" width="1" height="1"/>` +
    `<rect x="4" y="1" width="1" height="2"/><rect x="1" y="3" width="1" height="1"/>` +
    `<rect x="3" y="3" width="1" height="1"/><rect x="2" y="4" width="1" height="1"/>` +
    `</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

class ThemeSwitch extends HTMLElement {
  connectedCallback() {
    this.buttons = [...this.querySelectorAll("[data-set-theme]")];
    this.faviconEl = document.getElementById("favicon");
    this.themeColorEl = document.getElementById("theme-color");

    this.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-set-theme]");
      if (!btn) return;
      const mode = btn.dataset.setTheme;
      localStorage.setItem("theme-preference", mode);
      this.apply(mode, true);
    });

    media.addEventListener("change", () => {
      if ((localStorage.getItem("theme-preference") || "system") === "system") {
        this.apply("system", true);
      }
    });

    this.apply(root.dataset.themeMode || "system", false);
  }

  commit(mode) {
    const resolved = (mode === "light" || mode === "dark") ? mode : (media.matches ? "dark" : "light");
    root.dataset.themeMode = mode;
    root.dataset.theme = resolved;
    this.faviconEl?.setAttribute("href", buildFaviconUri(resolved));
    this.themeColorEl?.setAttribute("content", resolved === "dark" ? "#0c0f14" : "#f8fafc");
    for (const btn of this.buttons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.setTheme === mode));
    }
  }

  apply(mode, animate) {
    if (!animate || reduceMotion.matches || !document.startViewTransition) {
      this.commit(mode);
      return;
    }
    document.startViewTransition(() => this.commit(mode));
  }
}

if (!customElements.get("theme-switch")) {
  customElements.define("theme-switch", ThemeSwitch);
}

for (const link of document.querySelectorAll("a[data-email-user][data-email-host]")) {
  const addr = [link.dataset.emailUser, link.dataset.emailHost].join("@");
  link.setAttribute("href", `mailto:${addr}`);
}
