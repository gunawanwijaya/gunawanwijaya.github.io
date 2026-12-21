// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";
import { link, renderPage } from "../layout.js";

/** @param {{ apicTag: string }} ctx */
export function renderApic(ctx) {
  const header = lmn("header", null, [
    lmn("div", { class: "product-title" }, [
      lmn("h1", null, "apic"),
      lmn("span", { class: "version-pill" }, ctx.apicTag),
    ]),
    lmn(
      "p",
      { class: "headline" },
      "Zero-dependency OpenAPI 3.2.1 / WSDL 1.1 compiler, Go SDK generator & WASM Inspector",
    ),
    lmn(
      "p",
      { class: "summary" },
      "Single-truth API contract toolchain written in pure Go stdlib. Normalize Swagger 2.0, OpenAPI 3.0-3.2, and WSDL 1.1 / XSD 1.0 into canonical OpenAPI 3.2.1, emit zero-dependency single-file Go SDKs, or inspect and diff multi-file bundles offline in the browser.",
    ),
    lmn("div", { class: "actions" }, [
      link("/apic/inspector/", "Launch Inspector ->", { cls: "btn primary" }),
      link("https://github.com/gunawanwijaya/apic", "GitHub", { external: true, cls: "btn" }),
      link(`https://github.com/gunawanwijaya/apic/releases/tag/${ctx.apicTag}`, `Release ${ctx.apicTag}`, {
        external: true,
        cls: "btn",
      }),
      link("https://pkg.go.dev/github.com/gunawanwijaya/apic", "Go Reference", {
        external: true,
        cls: "btn",
      }),
      link("/", "<- gunawan.wijaya.cc", { cls: "btn" }),
    ]),
  ]);

  const quickstart = lmn("section", { "aria-labelledby": "apic-quickstart" }, [
    lmn("h2", { id: "apic-quickstart" }, "CLI & Unix Pipe Quickstart"),
    lmn("article", { class: "card" }, [
      lmn("pre", null, [
        lmn("span", { class: "cm" }, "# Install as a Go 1.26+ tool dependency\n"),
        `go get -tool github.com/gunawanwijaya/apic/cmd/apic@${ctx.apicTag}\n\n`,
        lmn("span", { class: "cm" }, "# Normalize Swagger 2.0 / WSDL 1.1 -> OpenAPI 3.2.1 -> single-file Go SDK\n"),
        "go tool apic convert -to openapi@3.2 < spec.wsdl | go tool apic generate -pkg sdk > sdk.go\n\n",
        lmn("span", { class: "cm" }, "# Validate & inspect structured diagnostics offline\n"),
        "go tool apic validate -format json < openapi.yaml",
      ]),
    ]),
  ]);

  const pillars = [
    {
      title: "Canonical Normalization",
      meta: "Swagger 2.0 · OpenAPI 3.0-3.2 · WSDL 1.1 / XSD 1.0",
      body: [
        "Deterministic multi-file bundling, pointer resolution, and lossless dialect conversion targeting canonical OpenAPI ",
        lmn("code", null, "3.2.1"),
        " with zero external parser dependencies.",
      ],
    },
    {
      title: "Zero-Dep Go SDK Compiler",
      meta: "go:generate · net/http stdlib",
      body: [
        "Emits clean single-file Go clients, server interfaces, webhook handlers, sealed discriminated unions, and streaming ",
        lmn("code", null, "io.Pipe"),
        " multipart uploads.",
      ],
    },
    {
      title: "Offline WASM Inspector",
      meta: "SHA-256 Hash-Pinned CSP · OPFS Workspace",
      body: [
        "Runs the exact same Go compiler via ",
        lmn("code", null, "apic.wasm"),
        " inside a sandboxed Web Worker. Replaces the retired ",
        lmn("code", null, "/shape/"),
        " workbench with zero server round-trips.",
      ],
    },
    {
      title: "Verified Release Pipeline",
      meta: "SHA-256 checksums.txt · Zero Runtime Trackers",
      body: [
        "This site hydrates ",
        lmn("code", null, "inspector.min.html"),
        " and ",
        lmn("code", null, "apic.wasm"),
        ` directly from GitHub Release `,
        lmn("code", null, ctx.apicTag),
        " and verifies every digest before deploy.",
      ],
    },
  ];

  const capabilities = lmn("section", { "aria-labelledby": "apic-capabilities" }, [
    lmn("h2", { id: "apic-capabilities" }, "Architecture"),
    lmn(
      "div",
      { class: "grid-2" },
      pillars.map((p) =>
        lmn("article", { class: "card" }, [
          lmn("div", null, [
            lmn("h3", null, p.title),
            lmn("div", { class: "meta" }, p.meta),
            lmn("p", null, p.body),
          ]),
        ]),
      ),
    ),
  ]);

  return renderPage({
    title: `apic ${ctx.apicTag} | OpenAPI 3.2.1 Compiler & WASM Inspector`,
    description:
      "apic: Zero-dependency OpenAPI 3.2.1 / WSDL 1.1 compiler, single-file Go SDK generator, and offline WASM Inspector.",
    canonicalUrl: "https://gunawan.wijaya.cc/apic/",
    faviconHref: "/apic/favicon.svg",
    dynamicFavicon: false,
    brandHref: "/",
    brandLabel: "gunawan.wijaya.cc / apic",
    header,
    main: lmn("main", null, [quickstart, capabilities]),
    footerLeft: `apic ${ctx.apicTag} · MIT License`,
    footerRight: [
      link("/apic/inspector/", "Open Inspector", { cls: "inline" }),
      " · ",
      link("https://github.com/gunawanwijaya/apic", "Source on GitHub", {
        external: true,
        cls: "inline",
      }),
    ],
  });
}
