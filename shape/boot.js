/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const mode = localStorage.getItem("shape-theme") || "system";
const rawDensity = localStorage.getItem("shape-density");
const density = rawDensity === "compact" ? "compact" : "comfortable";
const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
const resolved = mode === "light" || mode === "dark" ? mode : dark ? "dark" : "light";
const root = document.documentElement;
root.setAttribute("data-theme-mode", mode);
root.setAttribute("data-theme", resolved);
root.setAttribute("data-density", density);
