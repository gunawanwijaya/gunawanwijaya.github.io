// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";
import { projectMark } from "../icons.js";
import { link, renderPage } from "../layout.js";

/** @param {import("../projects.js").ProjectSpec} project */
export function renderProject(project) {
  const titleParts = [projectMark(project.mark, "hero-mark"), lmn("h1", null, project.title)];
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
          icon: a.icon,
          cls: a.primary ? "btn primary" : "btn",
        }),
      ),
    ),
  ]);

  const slugId = project.slug.replace(/[^a-z0-9]+/gi, "-");
  /** @type {import("lmnop/lmn/ssr").SsrNode[]} */
  const sections = [];

  sections.push(
    lmn("section", { "aria-labelledby": slugId + "-quickstart" }, [
      lmn("h2", { id: slugId + "-quickstart" }, project.quickstartHeading),
      ...project.codeCards.map((cc) =>
        lmn(
          "article",
          { class: "card" },
          cc.label
            ? [lmn("div", { class: "code-label" }, cc.label), lmn("pre", null, cc.code)]
            : [lmn("pre", null, cc.code)],
        ),
      ),
    ]),
  );

  if (project.details && project.details.length > 0) {
    const repoBase = project.detailsRepoBase || "";
    sections.push(
      lmn("section", { "aria-labelledby": slugId + "-modules" }, [
        lmn("h2", { id: slugId + "-modules" }, project.detailsHeading || "Modules"),
        lmn(
          "div",
          { class: "details-stack" },
          project.details.map((m) => {
            /** @type {Record<string, unknown>} */
            const dAttrs = { class: "module-item" };
            if (m.open) dAttrs.open = true;
            return lmn("details", dAttrs, [
              lmn("summary", null, [
                lmn("span", { class: "module-summary-main" }, [
                  lmn("span", { class: "module-caret", "aria-hidden": "true" }, ">"),
                  lmn("span", { class: "module-num" }, m.code),
                  lmn("span", { class: "module-name" }, m.title),
                ]),
                lmn("span", { class: "stack-pill" }, m.pill),
              ]),
              lmn("div", { class: "module-body" }, [
                lmn("p", null, m.body),
                repoBase
                  ? lmn("p", null, [
                      link(repoBase + m.dir, "Browse " + m.dir + "/ on GitHub ->", {
                        external: true,
                        cls: "inline",
                      }),
                    ])
                  : "",
              ]),
            ]);
          }),
        ),
      ]),
    );
  }

  if (project.pillars && project.pillars.length > 0) {
    sections.push(
      lmn("section", { "aria-labelledby": slugId + "-pillars" }, [
        lmn("h2", { id: slugId + "-pillars" }, project.pillarsHeading || "Architecture"),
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
      ]),
    );
  }

  /** @type {import("lmnop/lmn/ssr").SsrTree[]} */
  const footerRight = [];
  project.footerLinks.forEach((fl, idx) => {
    if (idx > 0) footerRight.push(" · ");
    footerRight.push(link(fl.href, fl.label, { external: fl.external, cls: "inline" }));
  });

  return renderPage({
    title: project.pageTitle,
    description: project.description,
    canonicalUrl: "https://gunawan.wijaya.cc/" + project.slug + "/",
    faviconHref: project.faviconHref,
    dynamicFavicon: false,
    brandHref: project.brandHref,
    brandLabel: project.brandLabel,
    header,
    main: lmn("main", null, sections),
    footerLeft: project.footerLeft,
    footerRight,
  });
}
