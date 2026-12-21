// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";

/** @param {string} name */
export function uiIcon(name) {
  const base = {
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.5",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  };

  switch (name) {
    case "cv":
      return lmn("svg", base, [
        lmn("path", { d: "M4 2h5.5L12.5 5v9H4z" }),
        lmn("path", { d: "M9.5 2v3h3M6 8h4M6 10.8h4" }),
      ]);
    case "code":
      return lmn("svg", base, [
        lmn("path", { d: "M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5M9 3.5 7 12.5" }),
      ]);
    case "linkedin":
      return lmn("svg", base, [
        lmn("rect", { x: "2", y: "2", width: "12", height: "12", rx: "2" }),
        lmn("path", { d: "M5.2 7v4M5.2 5v.2M8 11V7m0 1.4a1.6 1.6 0 0 1 3 0.8V11" }),
      ]);
    case "mail":
      return lmn("svg", base, [
        lmn("rect", { x: "1.8", y: "3.2", width: "12.4", height: "9.6", rx: "1.5" }),
        lmn("path", { d: "M2.3 4.2 8 8.6l5.7-4.4" }),
      ]);
    case "whatsapp":
      return lmn(
        "svg",
        { viewBox: "0 0 16 16", fill: "currentColor", "aria-hidden": "true" },
        [
          lmn("path", {
            "fill-rule": "evenodd",
            "clip-rule": "evenodd",
            d: "M8.2 1.6a6.2 6.2 0 0 0-5.37 9.3L1.7 14.3l3.88-.88A6.2 6.2 0 1 0 8.2 1.6Zm0 1.35a4.85 4.85 0 1 1-2.05 9.25l-.32-.15-2.33.54.62-2.25-.17-.3A4.85 4.85 0 0 1 8.2 2.95Z",
          }),
          lmn("path", {
            d: "M6.45 5.35h.5l.5 1.2-.5.55c.4.8 1.05 1.45 1.85 1.85l.55-.5 1.2.5c.35.15.5.45.4.8-.2.6-.8.9-1.4.75-1.95-.5-3.65-2.2-4.15-4.15-.15-.6.25-1 1.05-1Z",
          }),
        ],
      );
    case "github":
      return lmn("svg", base, [
        lmn("path", { d: "M6 12.5c-2.5.8-2.5-1.3-3.5-1.6m7 3v-2.2a1.9 1.9 0 0 0-.5-1.5c1.8-.2 3.7-.9 3.7-4a3.1 3.1 0 0 0-.8-2.1 2.9 2.9 0 0 0-.1-2.1s-.7-.2-2.2.8a7.5 7.5 0 0 0-4 0C4.1 1.8 3.4 2 3.4 2a2.9 2.9 0 0 0-.1 2.1 3.1 3.1 0 0 0-.8 2.1c0 3.1 1.9 3.8 3.7 4a1.9 1.9 0 0 0-.5 1.5v2.2" }),
      ]);
    case "launch":
      return lmn("svg", base, [
        lmn("path", { d: "M6 3.5h6.5V10M12.5 3.5 5 11" }),
        lmn("path", { d: "M10.5 12.5h-7v-7" }),
      ]);
    case "package":
      return lmn("svg", base, [
        lmn("path", { d: "M8 2 13.5 5v6L8 14 2.5 11V5L8 2Z" }),
        lmn("path", { d: "M2.5 5 8 8l5.5-3M8 8v6" }),
      ]);
    case "book":
      return lmn("svg", base, [
        lmn("path", { d: "M2.5 3.5h4a2 2 0 0 1 1.5.7 2 2 0 0 1 1.5-.7h4v9h-4a2 2 0 0 0-1.5.7 2 2 0 0 0-1.5-.7h-4z" }),
        lmn("path", { d: "M8 4.2v8.8" }),
      ]);
    case "tag":
      return lmn("svg", base, [
        lmn("path", { d: "M2.5 2.5h4.8l6.2 6.2-4.8 4.8-6.2-6.2V2.5Z" }),
        lmn("circle", { cx: "5.5", cy: "5.5", r: "0.8", fill: "currentColor", stroke: "none" }),
      ]);
    case "back":
      return lmn("svg", base, [
        lmn("path", { d: "M12.5 8H3.5M7 4.5 3.5 8 7 11.5" }),
      ]);
    case "layar":
      return lmn("svg", base, [
        lmn("rect", { x: "2", y: "2.5", width: "12", height: "11", rx: "1.5" }),
        lmn("path", { d: "M6.5 2.5v11M6.5 8H14" }),
      ]);
    case "davis":
      return lmn("svg", base, [
        lmn("path", { d: "M2.5 12.5h11M4 10l2.6-3.2 2.4 2 3-4.3" }),
      ]);
    default:
      return lmn("svg", base, [lmn("circle", { cx: "8", cy: "8", r: "5" })]);
  }
}

/**
 * Canonical project mark (CSS-driven light/dark tokens, zero inline <style> for strict CSP).
 * @param {"apic" | "apprentice" | "exert" | "lmnop" | "layar" | "davis"} id
 */
export function projectMark(id) {
  switch (id) {
    case "apic":
      return lmn("svg", { viewBox: "0 0 64 64", fill: "none", "aria-hidden": "true" }, [
        lmn("path", { d: "M5 11.5L20 20.5", stroke: "#e85d22", "stroke-width": "6.5", "stroke-linecap": "round" }),
        lmn("path", { d: "M5 32H20", stroke: "#1d9bf0", "stroke-width": "6.5", "stroke-linecap": "round" }),
        lmn("path", { d: "M5 52.5L20 43.5", stroke: "#00a878", "stroke-width": "6.5", "stroke-linecap": "round" }),
        lmn("path", { class: "ic-apic-b", d: "M39 27.25H55.5a4.75 4.75 0 0 1 0 9.5H39Z" }),
        lmn("polygon", {
          class: "ic-apic-p",
          points: "23,5 39,14 39,50 23,59",
          fill: "none",
          "stroke-width": "5.5",
          "stroke-linejoin": "round",
        }),
      ]);

    case "exert":
      return lmn("svg", { viewBox: "0 0 64 64", fill: "none", "aria-hidden": "true" }, [
        lmn("rect", { x: "7.8", y: "7.8", width: "48.4", height: "10.4", rx: "5.2", stroke: "#2274E0", "stroke-width": "3.6" }),
        lmn("circle", { cx: "13", cy: "13", r: "7", fill: "#2274E0" }),
        lmn("rect", { x: "7.8", y: "26.8", width: "34.4", height: "10.4", rx: "5.2", stroke: "#E86A17", "stroke-width": "3.6" }),
        lmn("circle", { cx: "13", cy: "32", r: "7", fill: "#E86A17" }),
        lmn("rect", { x: "7.8", y: "45.8", width: "48.4", height: "10.4", rx: "5.2", stroke: "#009E73", "stroke-width": "3.6" }),
        lmn("circle", { cx: "13", cy: "51", r: "7", fill: "#009E73" }),
      ]);

    case "lmnop":
      return lmn("svg", { viewBox: "0 0 32 32", fill: "none", "aria-hidden": "true" }, [
        lmn("path", {
          class: "ic-lmnop-lt",
          d: "M13.5 5 3.5 16l10 11",
          "stroke-width": "4",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        }),
        lmn("path", {
          class: "ic-lmnop-br",
          d: "M27.5 4.5c-4 0-5.5 1.8-5.5 5.2v2.6c0 2.2-1.4 3.7-4 3.7 2.6 0 4 1.5 4 3.7v2.6c0 3.4 1.5 5.2 5.5 5.2",
          "stroke-width": "4",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        }),
      ]);

    case "layar":
      return lmn("svg", { viewBox: "0 0 32 32", "aria-hidden": "true" }, [
        lmn("rect", { class: "ic-layar-pane", x: "1", y: "1", width: "11", height: "30" }),
        lmn("rect", { class: "ic-layar-hi", x: "14", y: "1", width: "17", height: "14" }),
        lmn("rect", { class: "ic-layar-pane", x: "14", y: "17", width: "17", height: "14" }),
        lmn("path", { class: "ic-layar-sash", d: "M13 1v30M13 16h18", "stroke-width": "2.5", "stroke-linecap": "butt" }),
        lmn("rect", { class: "ic-layar-live", x: "24", y: "5", width: "4", height: "4" }),
      ]);

    case "davis":
      return lmn("svg", { viewBox: "0 0 32 32", "aria-hidden": "true" }, [
        lmn("rect", { class: "ic-davis-bar", x: "2", y: "21", width: "5", height: "9", rx: "1" }),
        lmn("rect", { class: "ic-davis-bar", x: "9.6", y: "13", width: "5", height: "17", rx: "1" }),
        lmn("rect", { class: "ic-davis-bar-dn", x: "17.3", y: "18", width: "5", height: "12", rx: "1" }),
        lmn("rect", { class: "ic-davis-bar", x: "25", y: "7", width: "5", height: "23", rx: "1" }),
        lmn("line", { class: "ic-davis-up", x1: "4.5", y1: "21", x2: "12.1", y2: "12", "stroke-width": "2.8", "stroke-linecap": "butt" }),
        lmn("line", { class: "ic-davis-dn", x1: "12.1", y1: "12", x2: "19.8", y2: "18.5", "stroke-width": "2.8", "stroke-linecap": "butt" }),
        lmn("line", { class: "ic-davis-up", x1: "19.8", y1: "18.5", x2: "27.5", y2: "6.5", "stroke-width": "2.8", "stroke-linecap": "butt" }),
        lmn("circle", { class: "ic-davis-pt-up", cx: "4.5", cy: "21", r: "2.6" }),
        lmn("circle", { class: "ic-davis-pt-up", cx: "12.1", cy: "12", r: "2.6" }),
        lmn("circle", { class: "ic-davis-pt-dn", cx: "19.8", cy: "18.5", r: "2.6" }),
        lmn("circle", { class: "ic-davis-pt-hi", cx: "27.5", cy: "6.5", r: "3" }),
      ]);

    case "apprentice":
      return lmn("svg", { viewBox: "0 0 32 32", fill: "none", "aria-hidden": "true" }, [
        lmn("path", { class: "ic-app-edge", d: "M6.5 9.5L15 16M6.5 22.5L15 16M18 16H25.5", "stroke-width": "2.4", "stroke-linecap": "round" }),
        lmn("polygon", {
          class: "ic-app-core",
          points: "16,9.5 21.5,12.75 21.5,19.25 16,22.5 10.5,19.25 10.5,12.75",
          "stroke-width": "2.2",
          "stroke-linejoin": "round",
        }),
        lmn("circle", { class: "ic-app-in-a", cx: "6", cy: "9.5", r: "3" }),
        lmn("circle", { class: "ic-app-in-b", cx: "6", cy: "22.5", r: "3" }),
        lmn("circle", { class: "ic-app-out", cx: "26", cy: "16", r: "3.2" }),
      ]);
  }
}
