// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";
import { SITE_CSP } from "../layout.js";

export function renderShapeRedirect() {
  const target = "/apic/inspector/";
  const canonical = "https://gunawan.wijaya.cc/apic/inspector/";

  const doc = lmn("html", { lang: "en", "data-theme": "system" }, [
    lmn("head", null, [
      lmn("meta", { charset: "UTF-8" }),
      lmn("meta", { name: "viewport", content: "width=device-width, initial-scale=1.0" }),
      lmn("meta", { name: "robots", content: "noindex" }),
      lmn("meta", { "http-equiv": "Content-Security-Policy", content: SITE_CSP }),
      lmn("meta", { "http-equiv": "refresh", content: `0; url=${target}` }),
      lmn("title", null, "Moved to apic Inspector"),
      lmn("link", { rel: "canonical", href: canonical }),
      lmn("link", { rel: "stylesheet", href: "/index.css" }),
      lmn("script", { src: "/index-boot.js" }),
      lmn("script", { src: "/shape/redirect.js" }),
    ]),
    lmn("body", null, [
      lmn("div", { class: "container" }, [
        lmn("article", { class: "card" }, [
          lmn("h1", null, "Shape has moved to apic Inspector"),
          lmn("p", null, [
            "The legacy ",
            lmn("code", null, "/shape/"),
            " workbench has been retired and replaced by ",
            lmn("a", { class: "inline", href: target }, canonical),
            ".",
          ]),
        ]),
      ]),
    ]),
  ]);

  return `<!DOCTYPE html>\n${String(doc)}\n`;
}
