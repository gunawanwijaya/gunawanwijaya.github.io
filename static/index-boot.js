// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya

(() => {
  const root = document.documentElement;
  const saved = localStorage.getItem("theme-preference") || "system";
  const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = (saved === "light" || saved === "dark") ? saved : (prefersDark ? "dark" : "light");
  root.dataset.themeMode = saved;
  root.dataset.theme = resolved;
})();
