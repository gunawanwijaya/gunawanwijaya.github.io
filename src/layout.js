// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";
import { uiIcon } from "./icons.js";

export const SITE_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none';";

/**
 * @param {string} href
 * @param {import("lmnop/lmn/ssr").SsrTree} label
 * @param {{ external?: boolean, cls?: string, icon?: string }} [opts]
 */
export function link(href, label, opts = {}) {
  /** @type {Record<string, string>} */
  const attrs = { href };
  if (opts.cls) attrs.class = opts.cls;
  if (opts.external) {
    attrs.target = "_blank";
    attrs.rel = "noopener";
  }
  const content = opts.icon ? [uiIcon(opts.icon), lmn("span", null, label)] : label;
  return lmn("a", attrs, content);
}

function brandMark() {
  return lmn("svg", { viewBox: "0 0 6 6", "aria-hidden": "true" }, [
    lmn("rect", { width: "6", height: "6" }),
    lmn("g", { transform: "translate(0.5, 0.5)", "shape-rendering": "crispEdges" }, [
      lmn("rect", { x: "1", y: "0", width: "1", height: "1" }),
      lmn("rect", { x: "3", y: "0", width: "1", height: "1" }),
      lmn("rect", { x: "0", y: "1", width: "1", height: "2" }),
      lmn("rect", { x: "2", y: "1", width: "1", height: "1" }),
      lmn("rect", { x: "4", y: "1", width: "1", height: "2" }),
      lmn("rect", { x: "1", y: "3", width: "1", height: "1" }),
      lmn("rect", { x: "3", y: "3", width: "1", height: "1" }),
      lmn("rect", { x: "2", y: "4", width: "1", height: "1" }),
    ]),
  ]);
}

function themeSwitch() {
  const iconBase = {
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.5",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  };

  const modes = [
    {
      id: "light",
      label: "Light",
      pressed: "false",
      icon: lmn("svg", iconBase, [
        lmn("circle", { cx: "8", cy: "8", r: "3" }),
        lmn("path", {
          d: "M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1",
        }),
      ]),
    },
    {
      id: "system",
      label: "System",
      pressed: "true",
      icon: lmn("svg", iconBase, [
        lmn("rect", { x: "2", y: "2.5", width: "12", height: "8.5", rx: "1.5" }),
        lmn("path", { d: "M5.5 13.5h5M8 11v2.5" }),
      ]),
    },
    {
      id: "dark",
      label: "Dark",
      pressed: "false",
      icon: lmn("svg", iconBase, [
        lmn("path", { d: "M13.2 10.1A5.5 5.5 0 0 1 5.9 2.8a5.5 5.5 0 1 0 7.3 7.3Z" }),
      ]),
    },
  ];

  return lmn(
    "theme-switch",
    { role: "group", "aria-label": "Color theme" },
    modes.map((m) =>
      lmn(
        "button",
        {
          type: "button",
          "data-set-theme": m.id,
          "aria-pressed": m.pressed,
          "aria-label": m.label + " theme",
          title: m.label,
        },
        [m.icon, lmn("span", null, m.label)],
      ),
    ),
  );
}

/**
 * @param {{
 *   title: string,
 *   description: string,
 *   canonicalUrl: string,
 *   ogImage?: string,
 *   ogImageAlt?: string,
 *   faviconHref?: string,
 *   dynamicFavicon?: boolean,
 *   brandHref?: string,
 *   brandLabel?: string,
 *   header: import("lmnop/lmn/ssr").SsrNode,
 *   main: import("lmnop/lmn/ssr").SsrNode,
 *   footerLeft: import("lmnop/lmn/ssr").SsrTree,
 *   footerRight: import("lmnop/lmn/ssr").SsrTree,
 * }} opts
 */
export function renderPage(opts) {
  /** @type {Record<string, string>} */
  const faviconAttrs = {
    rel: "icon",
    href: opts.faviconHref || "/favicon.svg",
    type: "image/svg+xml",
  };
  if (opts.dynamicFavicon !== false) faviconAttrs.id = "favicon";

  const head = lmn("head", null, [
    lmn("meta", { charset: "UTF-8" }),
    lmn("meta", { name: "viewport", content: "width=device-width, initial-scale=1.0" }),
    lmn("meta", { name: "color-scheme", content: "light dark" }),
    lmn("meta", { "http-equiv": "Content-Security-Policy", content: SITE_CSP }),
    lmn("meta", { name: "description", content: opts.description }),
    lmn("title", null, opts.title),
    lmn("link", { rel: "canonical", href: opts.canonicalUrl }),
    lmn("link", faviconAttrs),
    lmn("meta", {
      name: "theme-color",
      content: "#f8fafc",
      media: "(prefers-color-scheme: light)",
    }),
    lmn("meta", {
      id: "theme-color",
      name: "theme-color",
      content: "#0c0f14",
      media: "(prefers-color-scheme: dark)",
    }),
    lmn("meta", { property: "og:site_name", content: "gunawan.wijaya.cc" }),
    lmn("meta", { property: "og:type", content: "website" }),
    lmn("meta", { property: "og:url", content: opts.canonicalUrl }),
    lmn("meta", { property: "og:title", content: opts.title }),
    lmn("meta", { property: "og:description", content: opts.description }),
    lmn("meta", {
      property: "og:image",
      content: "https://gunawan.wijaya.cc" + (opts.ogImage || "/og/home.png"),
    }),
    lmn("meta", { property: "og:image:type", content: "image/png" }),
    lmn("meta", { property: "og:image:width", content: "1200" }),
    lmn("meta", { property: "og:image:height", content: "630" }),
    lmn("meta", { property: "og:image:alt", content: opts.ogImageAlt || opts.title }),
    lmn("meta", { name: "twitter:card", content: "summary_large_image" }),
    lmn("meta", { name: "twitter:title", content: opts.title }),
    lmn("meta", { name: "twitter:description", content: opts.description }),
    lmn("meta", {
      name: "twitter:image",
      content: "https://gunawan.wijaya.cc" + (opts.ogImage || "/og/home.png"),
    }),
    lmn("meta", { name: "twitter:image:alt", content: opts.ogImageAlt || opts.title }),
    lmn("link", {
      rel: "preload",
      href: "/fonts/InterVariable.woff2",
      as: "font",
      type: "font/woff2",
      crossorigin: "",
    }),
    lmn("link", {
      rel: "preload",
      href: "/fonts/Newsreader-Var.woff2",
      as: "font",
      type: "font/woff2",
      crossorigin: "",
    }),
    lmn("script", { src: "/index-boot.js" }),
    lmn("link", { rel: "stylesheet", href: "/index.css" }),
    lmn("script", { type: "module", src: "/index.js" }),
  ]);

  const topbar = lmn("nav", { "aria-label": "Site navigation and theme controls" }, [
    lmn("a", { href: opts.brandHref || "/" }, [
      brandMark(),
      lmn("span", null, opts.brandLabel || "gunawan.wijaya.cc"),
    ]),
    themeSwitch(),
  ]);

  const footer = lmn("footer", null, [
    lmn("span", null, opts.footerLeft),
    lmn("span", null, opts.footerRight),
  ]);

  const doc = lmn("html", { lang: "en", "data-theme": "system" }, [
    head,
    lmn("body", null, [topbar, opts.header, opts.main, footer]),
  ]);

  return "<!DOCTYPE html>\n" + String(doc) + "\n";
}
