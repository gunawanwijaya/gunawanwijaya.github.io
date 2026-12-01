// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya

(() => {
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const isOg = params.has("og") || location.hash === "#og";

  const saved = isOg ? "dark" : (localStorage.getItem("theme-preference") || "system");
  const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = (saved === "light" || saved === "dark") ? saved : (prefersDark ? "dark" : "light");

  root.dataset.themeMode = saved;
  root.dataset.theme = resolved;

  if (isOg) {
    root.dataset.og = "true";
    if (params.has("capture")) root.dataset.ogCapture = "true";
    const zoom = parseFloat(params.get("zoom") || "1");
    if (Number.isFinite(zoom) && zoom > 0.4 && zoom <= 2.5) {
      root.style.setProperty("--og-zoom", String(zoom));
    }
  }
})();
