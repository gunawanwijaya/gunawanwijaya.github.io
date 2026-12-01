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

class OgStage extends HTMLElement {
  connectedCallback() {
    if (!root.dataset.og) return;

    // Load Inter webfont only in OG mode for uniform cross-OS / CI screenshots
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap";
    document.head.append(link);

    if (root.dataset.ogCapture) return;

    const currentZoom = getComputedStyle(root).getPropertyValue("--og-zoom").trim() || "1";

    const label = document.createElement("label");
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0.75";
    slider.max = "1.4";
    slider.step = "0.05";
    slider.value = currentZoom;

    const readout = document.createElement("span");
    readout.textContent = `${Math.round(Number(currentZoom) * 100)}%`;
    label.append("Zoom", slider, readout);

    const previewBtn = document.createElement("button");
    previewBtn.type = "button";
    previewBtn.textContent = "LinkedIn 360px";
    previewBtn.setAttribute("aria-pressed", "false");

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = "Copy Capture URL";

    slider.addEventListener("input", () => {
      root.style.setProperty("--og-zoom", slider.value);
      readout.textContent = `${Math.round(Number(slider.value) * 100)}%`;
    });

    previewBtn.addEventListener("click", () => {
      const next = root.dataset.ogPreview === "linkedin" ? "" : "linkedin";
      if (next) root.dataset.ogPreview = next;
      else delete root.dataset.ogPreview;
      previewBtn.setAttribute("aria-pressed", String(Boolean(next)));
    });

    copyBtn.addEventListener("click", async () => {
      const url = `${location.origin}${location.pathname}?og=1&zoom=${slider.value}&capture=1`;
      await navigator.clipboard.writeText(url);
      copyBtn.textContent = "Copied";
      setTimeout(() => { copyBtn.textContent = "Copy Capture URL"; }, 1200);
    });

    this.append(label, previewBtn, copyBtn);
  }
}

customElements.define("theme-switch", ThemeSwitch);
customElements.define("og-stage", OgStage);
