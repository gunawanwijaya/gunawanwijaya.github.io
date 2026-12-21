// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";
import { link, renderPage } from "../layout.js";

/** @param {import("../projects.js").ProjectSpec} project */
export function renderProject(project) {
  const titleParts = [lmn("h1", null, project.title)];
  if (project.version) {
    titleParts.push(lmn("span", { class: "version-pill" }, project.version));
  }

  const header = lmn("header", null, [
    lmn("div", { class: "product-title" }, titleParts),
    lmn("p", { class: "headline" }, project.headline),
    lmn("p", { class: "summary" }, project.summary),
    lmn(
      "div",
      { class: "actions" },
      project.actions.map((a) =>
        link(a.href, a.label, {
          external: a.external,
          cls: a.primary ? "btn primary" : "btn",
        }),
      ),
    ),
  ]);

  const slugId = project.slug.replace(/[^a-z0-9]+/gi, "-");

  const quickstart = lmn("section", { "aria-labelledby": `${slugId}-quickstart` }, [
    lmn("h2", { id: `${slugId}-quickstart` }, project.quickstartHeading),
    lmn("article", { class: "card" }, [lmn("pre", null, project.quickstart)]),
  ]);

  const capabilities = lmn("section", { "aria-labelledby": `${slugId}-pillars` }, [
    lmn("h2", { id: `${slugId}-pillars` }, project.pillarsHeading),
    lmn(
      "div",
      { class: "grid-2" },
      project.pillars.map((p) => {
        const cardChildren = [
          lmn("div", null, [
            lmn("h3", null, p.title),
            lmn("div", { class: "meta" }, p.meta),
            lmn("p", null, p.body),
          ]),
        ];
        if (p.href && p.linkLabel) {
          cardChildren.push(
            lmn("div", { class: "card-links" }, [link(p.href, p.linkLabel, { cls: "inline" })]),
          );
        }
        return lmn("article", { class: "card" }, cardChildren);
      }),
    ),
  ]);

  /** @type {import("lmnop/lmn/ssr").SsrTree[]} */
  const footerRight = [];
  project.footerLinks.forEach((fl, idx) => {
    if (idx > 0) footerRight.push(" · ");
    footerRight.push(link(fl.href, fl.label, { external: fl.external, cls: "inline" }));
  });

  return renderPage({
    title: project.pageTitle,
    description: project.description,
    canonicalUrl: `https://gunawan.wijaya.cc/${project.slug}/`,
    faviconHref: project.faviconHref,
    dynamicFavicon: project.dynamicFavicon,
    brandHref: project.brandHref,
    brandLabel: project.brandLabel,
    header,
    main: lmn("main", null, [quickstart, capabilities]),
    footerLeft: project.footerLeft,
    footerRight,
  });
}
