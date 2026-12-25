// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";
import { projectMark } from "../icons.js";
import { link, renderPage } from "../layout.js";

/** @param {import("../projects.js").ProjectSpec} project */
export function renderProject(project) {
  const titleParts = [projectMark(project.mark), lmn("span", null, project.title)];
  if (project.version) {
    titleParts.push(lmn("small", { class: "pill" }, project.version));
  }

  const header = lmn("header", null, [
    lmn("h1", null, titleParts),
    lmn("p", { class: "lead" }, project.headline),
    lmn("p", null, project.summary),
    lmn(
      "nav",
      { "aria-label": project.title + " links" },
      project.actions.map((a) =>
        link(a.href, a.label, {
          external: a.external,
          icon: a.icon,
          cls: a.primary ? "primary" : undefined,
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
        lmn("article", null, [
          cc.label
            ? lmn("figure", null, [lmn("figcaption", null, cc.label), lmn("pre", null, cc.code)])
            : lmn("pre", null, cc.code),
        ]),
      ),
    ]),
  );

  if (project.details && project.details.length > 0) {
    const repoBase = project.detailsRepoBase || "";
    sections.push(
      lmn("section", { "aria-labelledby": slugId + "-modules" }, [
        lmn("h2", { id: slugId + "-modules" }, project.detailsHeading || "Modules"),
        ...project.details.map((m) => {
          /** @type {Record<string, unknown>} */
          const dAttrs = {};
          if (m.open) dAttrs.open = true;
          return lmn("details", dAttrs, [
            lmn("summary", null, [
              lmn("span", null, [lmn("code", null, m.code), lmn("strong", null, m.title)]),
              lmn("small", { class: "pill" }, m.pill),
            ]),
            lmn("div", null, [
              lmn("p", null, m.body),
              repoBase
                ? lmn("p", null, [
                    link(repoBase + m.dir, "Browse " + m.dir + "/ on GitHub", { external: true }),
                  ])
                : "",
            ]),
          ]);
        }),
      ]),
    );
  }

  if (project.pillars && project.pillars.length > 0) {
    sections.push(
      lmn("section", { "aria-labelledby": slugId + "-pillars" }, [
        lmn("h2", { id: slugId + "-pillars" }, project.pillarsHeading || "Architecture"),
        lmn(
          "div",
          { class: "grid" },
          project.pillars.map((p) => {
            const children = [
              lmn("h3", null, p.title),
              lmn("p", { class: "meta" }, p.meta),
              lmn("p", null, p.body),
            ];
            if (p.href && p.linkLabel) {
              children.push(lmn("footer", null, [link(p.href, p.linkLabel)]));
            }
            return lmn("article", null, children);
          }),
        ),
      ]),
    );
  }

  /** @type {import("lmnop/lmn/ssr").SsrTree[]} */
  const footerRight = [];
  project.footerLinks.forEach((fl, idx) => {
    if (idx > 0) footerRight.push(" · ");
    footerRight.push(link(fl.href, fl.label, { external: fl.external }));
  });

  return renderPage({
    title: project.pageTitle,
    description: project.description,
    canonicalUrl: "https://gunawan.wijaya.cc/" + project.slug + "/",
    ogImage: "/og/" + project.mark + ".png",
    ogImageAlt: project.title + " — " + project.headline,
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
