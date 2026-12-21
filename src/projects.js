// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";

/**
 * @typedef {{
 *   slug: string,
 *   title: string,
 *   version?: string,
 *   pageTitle: string,
 *   headline: string,
 *   description: string,
 *   summary: string,
 *   brandHref: string,
 *   brandLabel: string,
 *   faviconHref?: string,
 *   dynamicFavicon?: boolean,
 *   featured?: boolean,
 *   cardTitle?: string,
 *   cardMeta?: string,
 *   cardDesc?: import("lmnop/lmn/ssr").SsrTree,
 *   cardLinks?: Array<{ href: string, label: string, external?: boolean }>,
 *   actions: Array<{ href: string, label: string, primary?: boolean, external?: boolean }>,
 *   quickstartHeading: string,
 *   quickstart: import("lmnop/lmn/ssr").SsrTree,
 *   pillarsHeading: string,
 *   pillars: Array<{ title: string, meta: string, body: import("lmnop/lmn/ssr").SsrTree, href?: string, linkLabel?: string }>,
 *   footerLeft: string,
 *   footerLinks: Array<{ href: string, label: string, external?: boolean }>,
 * }} ProjectSpec
 */

/** @param {{ apicTag: string, lmnopVersion: string }} ctx @returns {ProjectSpec[]} */
export function buildProjects(ctx) {
  const lmnopTag = `v${ctx.lmnopVersion}`;

  return [
    {
      slug: "apprentice",
      title: "apprentice",
      version: "7 Modules",
      pageTitle: "apprentice | Applied AI & Pure-Go ML Systems Monorepo",
      headline: "Applied AI & zero-skew ML serving lab pairing Python (uv) training with pure-Go control planes",
      description:
        "apprentice: 7-module Applied AI and ML systems monorepo covering ONNX Runtime serving, pure-Go LLM gateway, Hybrid RAG (pgvector), bounded MCP agents, and shared OpenTelemetry LGTM observability.",
      summary:
        "Production-oriented monorepo bridging offline Python (uv) training and evaluation with deterministic Go inference services. Governed by SHA-256 feature_contract.json codegen, cross-language golden parity gates, and a unified OpenTelemetry LGTM stack.",
      brandHref: "/",
      brandLabel: "gunawan.wijaya.cc / apprentice",
      featured: true,
      cardTitle: "gunawanwijaya/apprentice",
      cardMeta: "Author | Go & Python (uv)",
      cardDesc: [
        "7-module Applied AI and ML systems monorepo covering ONNX inference, LLM gateway, Hybrid RAG (",
        lmn("code", null, "pgvector"),
        "), bounded MCP agents, and shared OTel LGTM observability.",
      ],
      cardLinks: [
        { href: "/apprentice/", label: "Overview ->" },
        { href: "https://github.com/gunawanwijaya/apprentice", label: "GitHub ->", external: true },
      ],
      actions: [
        { href: "https://github.com/gunawanwijaya/apprentice", label: "Source on GitHub ->", primary: true, external: true },
        { href: "/", label: "<- gunawan.wijaya.cc" },
      ],
      quickstartHeading: "Workspace & Local Infra",
      quickstart: [
        lmn("span", { class: "cm" }, "# Clone the 7-module monorepo\n"),
        "git clone https://github.com/gunawanwijaya/apprentice.git\n",
        "cd apprentice\n\n",
        lmn("span", { class: "cm" }, "# Boot shared pgvector:pg19, RustFS, and Grafana LGTM (8 dashboards)\n"),
        "docker compose -f infra/docker-compose.yml up -d",
      ],
      pillarsHeading: "Modules & Infrastructure",
      pillars: [
        {
          title: "Zero-Skew ONNX & Pure-Go Serving",
          meta: "Modules 01-04 · LightGBM, CRF, WordPiece, CNN",
          body: [
            "Tabular LightGBM + CQR ETA intervals on 95,992 Olist orders; pure-Go PII redaction, BM25, CRF Viterbi NER, WordPiece FP32/INT8 Transformers, and FFmpeg/",
            lmn("code", null, "errgroup"),
            " media demux.",
          ],
        },
        {
          title: "Pure-Go SSE LLM Gateway",
          meta: "Module 05 · 64us Cache Hits & Failover",
          body: "Entity-safe semantic caching, Groq-to-Gemini failover routing, streaming SSE transport, and per-request USD spend ledgers.",
        },
        {
          title: "Hybrid RAG & Bounded MCP Agents",
          meta: "Modules 06-07 · pgvector HNSW RRF & CoT Evals",
          body: [
            "Multi-tenant BM25 + ",
            lmn("code", null, "pgvector"),
            " RRF (Recall@5 0.9926) with abstention and citation gates, plus a Streamable HTTP MCP server with bounded ReAct loops and binary judge calibration (kappa 0.92).",
          ],
        },
        {
          title: "Unified OTel LGTM & Parity Gates",
          meta: "infra/ · SHA-256 feature_contract.json",
          body: "Shared Go OpenTelemetry SDK emitting traces, histograms, and JSON logs across all 7 services, backed by cross-language golden parity CI.",
        },
      ],
      footerLeft: "apprentice · MIT License",
      footerLinks: [
        { href: "https://github.com/gunawanwijaya/apprentice", label: "GitHub", external: true },
        { href: "/", label: "gunawan.wijaya.cc" },
      ],
    },

    {
      slug: "apic",
      title: "apic",
      version: ctx.apicTag,
      pageTitle: `apic ${ctx.apicTag} | OpenAPI 3.2.1 Compiler & WASM Inspector`,
      headline: "Zero-dependency OpenAPI 3.2.1 / WSDL 1.1 compiler, Go SDK generator & WASM Inspector",
      description:
        "apic: Zero-dependency OpenAPI 3.2.1 / WSDL 1.1 compiler, single-file Go SDK generator, and offline WASM Inspector.",
      summary:
        "Single-truth API contract toolchain written in pure Go stdlib. Normalize Swagger 2.0, OpenAPI 3.0-3.2, and WSDL 1.1 / XSD 1.0 into canonical OpenAPI 3.2.1, emit zero-dependency single-file Go SDKs, or inspect and diff multi-file bundles offline in the browser.",
      brandHref: "/",
      brandLabel: "gunawan.wijaya.cc / apic",
      faviconHref: "/apic/favicon.svg",
      dynamicFavicon: false,
      featured: true,
      cardTitle: `gunawanwijaya/apic (${ctx.apicTag})`,
      cardMeta: "Author | Go (stdlib only) & WASM",
      cardDesc: [
        "Zero-dependency Swagger 2.0, OpenAPI 3.0-3.2, and WSDL 1.1 / XSD 1.0 compiler targeting canonical OpenAPI ",
        lmn("code", null, "3.2.1"),
        ", single-file Go SDKs, and an offline browser WASM Inspector.",
      ],
      cardLinks: [
        { href: "/apic/", label: "Overview ->" },
        { href: "/apic/inspector/", label: "Launch Inspector ->" },
      ],
      actions: [
        { href: "/apic/inspector/", label: "Launch Inspector ->", primary: true },
        { href: "https://github.com/gunawanwijaya/apic", label: "GitHub", external: true },
        { href: `https://github.com/gunawanwijaya/apic/releases/tag/${ctx.apicTag}`, label: `Release ${ctx.apicTag}`, external: true },
        { href: "https://pkg.go.dev/github.com/gunawanwijaya/apic", label: "Go Reference", external: true },
        { href: "/", label: "<- gunawan.wijaya.cc" },
      ],
      quickstartHeading: "CLI & Unix Pipe Quickstart",
      quickstart: [
        lmn("span", { class: "cm" }, "# Install as a Go 1.26+ tool dependency\n"),
        `go get -tool github.com/gunawanwijaya/apic/cmd/apic@${ctx.apicTag}\n\n`,
        lmn("span", { class: "cm" }, "# Normalize Swagger 2.0 / WSDL 1.1 -> OpenAPI 3.2.1 -> single-file Go SDK\n"),
        "go tool apic convert -to openapi@3.2 < spec.wsdl | go tool apic generate -pkg sdk > sdk.go\n\n",
        lmn("span", { class: "cm" }, "# Validate & inspect structured diagnostics offline\n"),
        "go tool apic validate -format json < openapi.yaml",
      ],
      pillarsHeading: "Architecture",
      pillars: [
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
      ],
      footerLeft: `apic ${ctx.apicTag} · MIT License`,
      footerLinks: [
        { href: "/apic/inspector/", label: "Open Inspector" },
        { href: "https://github.com/gunawanwijaya/apic", label: "GitHub", external: true },
      ],
    },

    {
      slug: "exert",
      title: "exert",
      version: "Rust · no_std Core",
      pageTitle: "exert | Sans-I/O DAG/FSA Rule Engine & Quality-Gate Runner",
      headline: "Sans-I/O DAG/FSA rule engine and declarative repo quality-gate runner in Rust",
      description:
        "exert: #![no_std]-capable Sans-I/O DAG/FSA rule engine and repo quality-gate runner driven by .exert.jsonl specs with bounded /admin and /mcp telemetry.",
      summary:
        "Deterministic execution graph and policy runner compiled from flat .exert.jsonl specs. Separates a #![no_std]-capable Sans-I/O DAG/FSA core from local gate execution, doc-sync verification, and a bounded /admin + /mcp inspection server.",
      brandHref: "/",
      brandLabel: "gunawan.wijaya.cc / exert",
      featured: true,
      cardTitle: "gunawanwijaya/exert",
      cardMeta: "Author | Rust (#![no_std] Core)",
      cardDesc: [
        "Sans-I/O DAG/FSA rule engine and repo quality-gate runner driven by ",
        lmn("code", null, ".exert.jsonl"),
        " specs, exposing bounded HTTP/MCP telemetry and a self-contained admin UI.",
      ],
      cardLinks: [
        { href: "/exert/", label: "Overview ->" },
        { href: "https://crates.io/crates/exert", label: "crates.io ->", external: true },
        { href: "https://github.com/gunawanwijaya/exert", label: "GitHub ->", external: true },
      ],
      actions: [
        { href: "https://crates.io/crates/exert", label: "crates.io ->", primary: true, external: true },
        { href: "https://github.com/gunawanwijaya/exert", label: "GitHub", external: true },
        { href: "https://docs.rs/exert", label: "docs.rs", external: true },
        { href: "/", label: "<- gunawan.wijaya.cc" },
      ],
      quickstartHeading: "Install & Run Quality Gates",
      quickstart: [
        lmn("span", { class: "cm" }, "# Install CLI from crates.io\n"),
        "cargo install exert\n\n",
        lmn("span", { class: "cm" }, "# Evaluate .exert.jsonl DAG checks & CI gates as structured JSON\n"),
        "exert check --json\n",
        "exert ci --json\n\n",
        lmn("span", { class: "cm" }, "# Launch local bounded telemetry UI or MCP server\n"),
        "exert admin",
      ],
      pillarsHeading: "Architecture",
      pillars: [
        {
          title: "Sans-I/O #![no_std] Core",
          meta: "DAG/FSA Evaluator · Zero Hidden I/O",
          body: "Pure state-machine and dependency-graph evaluator built on minimal serde/serde_json primitives—portable across CLI, embedded hosts, and future WASM builds.",
        },
        {
          title: "Declarative .exert.jsonl Specs",
          meta: "Explicit Tags · Whole-Token $id Bindings",
          body: [
            "Flat JSONL definitions with explicit row-level ",
            lmn("code", null, "tags"),
            " (scalar = mutex, array = set) and deterministic ",
            lmn("code", null, "$id"),
            " substitution without YAML footguns.",
          ],
        },
        {
          title: "Bounded /admin & /mcp Control Plane",
          meta: "Local Telemetry · lmnop Admin UI",
          body: [
            "Serves real gate/node telemetry over bounded HTTP endpoints and ",
            lmn("code", null, "/mcp"),
            ", paired with a self-contained single-file ",
            lmn("code", null, "admin.min.html"),
            " built on ",
            lmn("code", null, "lmnop"),
            ".",
          ],
        },
        {
          title: "Living-Doc & Policy Sync",
          meta: "Checkpoints · Coverage & Budget Floors",
          body: "Enforces lint, typecheck, coverage floors, Brotli size budgets, pinned Actions SHAs, and 1:1 living documentation markers in a single verifiable run.",
        },
      ],
      footerLeft: "exert · MIT License",
      footerLinks: [
        { href: "https://crates.io/crates/exert", label: "crates.io", external: true },
        { href: "https://github.com/gunawanwijaya/exert", label: "GitHub", external: true },
      ],
    },

    {
      slug: "lmnop",
      title: "lmnop",
      version: lmnopTag,
      pageTitle: `lmnop ${lmnopTag} | Zero-VDOM DOM, SSR, Signals, Layar & Davis`,
      headline: "Zero-dependency, zero-VDOM web stack: DOM/SSR (lmn), reactive signals (op), spatial tiling (layar) & columnar vis (davis)",
      description:
        "lmnop: Zero-dependency ESM web stack uniting direct DOM & SSR (lmn), fine-grained signals (op), spatial tiling (lmnop/layar), and streaming columnar data/vis (lmnop/davis).",
      summary:
        "Modular, tree-shakeable ESM library with zero runtime dependencies and zero Virtual DOM diffing. Powers this site's build-time HTML generation via lmnop/lmn/ssr while scaling up to reactive workspaces and streaming charts via subpath exports.",
      brandHref: "/",
      brandLabel: "gunawan.wijaya.cc / lmnop",
      featured: true,
      cardTitle: `gunawanwijaya/lmnop (${lmnopTag})`,
      cardMeta: "Author | Zero-Dep ESM (lmn, op, layar, davis)",
      cardDesc: [
        "Zero-VDOM DOM/SSR (",
        lmn("code", null, "lmn"),
        ") and reactive signal (",
        lmn("code", null, "op"),
        ") core powering this site's build-time SSR, paired with spatial tiling (",
        lmn("code", null, "layar"),
        ") and columnar data/vis (",
        lmn("code", null, "davis"),
        ").",
      ],
      cardLinks: [
        { href: "/lmnop/", label: "Overview ->" },
        { href: "/lmnop/layar/", label: "layar ->" },
        { href: "/lmnop/davis/", label: "davis ->" },
      ],
      actions: [
        { href: "https://www.npmjs.com/package/lmnop", label: "npm package ->", primary: true, external: true },
        { href: "/lmnop/layar/", label: "lmnop/layar" },
        { href: "/lmnop/davis/", label: "lmnop/davis" },
        { href: "https://github.com/gunawanwijaya/lmnop", label: "GitHub", external: true },
        { href: "/", label: "<- gunawan.wijaya.cc" },
      ],
      quickstartHeading: "Install & Subpath Imports",
      quickstart: [
        lmn("span", { class: "cm" }, "# Install zero-dependency ESM package\n"),
        `npm install lmnop@${ctx.lmnopVersion}\n\n`,
        lmn("span", { class: "cm" }, "// Isomorphic DOM / 1-pass SSR + fine-grained reactive signals\n"),
        'import { lmn, op } from "lmnop";\n',
        'import { lmn as ssr } from "lmnop/lmn/ssr";\n\n',
        lmn("span", { class: "cm" }, "// Optional spatial tiling & streaming columnar vis subpaths\n"),
        'import { lay, ar } from "lmnop/layar";\n',
        'import { da, vis } from "lmnop/davis";',
      ],
      pillarsHeading: "Modules & Subpaths",
      pillars: [
        {
          title: "lmn — Direct DOM & 1-Pass SSR",
          meta: "lmnop/lmn · lmnop/lmn/ssr · template · gesture",
          body: "Stateless DOM/SVG builder with LIS keyed list reconciliation, scoped AbortSignal lifecycles, template pools, and a zero-DOM server serializer.",
        },
        {
          title: "op — Scoped Signals & Scheduler",
          meta: "lmnop/op · op/scheduler · op/stream",
          body: "Fine-grained signals, computed derivations, deterministic disposal scopes, pressure-aware frame scheduling, and async stream primitives.",
        },
        {
          title: "lmnop/layar — Spatial Stage & Solver",
          meta: "layar/lay · layar/ar · layar/ar/solver",
          body: "Split-pane tiling stage and headless constraint/layout model with deterministic snapshots and strict DOM/solver separation.",
          href: "/lmnop/layar/",
          linkLabel: "Explore lmnop/layar ->",
        },
        {
          title: "lmnop/davis — Columnar Data & Vis",
          meta: "davis/da · davis/vis · SVG & Canvas",
          body: "Streaming typed-columnar frames, ring buffers, and LTTB decimation paired with line, area, bar, candle, spark, graph, and geo renderers.",
          href: "/lmnop/davis/",
          linkLabel: "Explore lmnop/davis ->",
        },
      ],
      footerLeft: `lmnop ${lmnopTag} · MIT License`,
      footerLinks: [
        { href: "/lmnop/layar/", label: "layar" },
        { href: "/lmnop/davis/", label: "davis" },
        { href: "https://www.npmjs.com/package/lmnop", label: "npm", external: true },
        { href: "https://github.com/gunawanwijaya/lmnop", label: "GitHub", external: true },
      ],
    },

    {
      slug: "lmnop/layar",
      title: "lmnop/layar",
      version: lmnopTag,
      pageTitle: `lmnop/layar ${lmnopTag} | Spatial Tiling Stage & Headless Layout Solver`,
      headline: "Zero-dependency spatial tiling stage (lay) and headless constraint layout solver (ar)",
      description:
        "lmnop/layar: Split-pane tiling workspace and headless layout constraint solver shipped as tree-shakeable ESM subpaths inside lmnop.",
      summary:
        "Workspace tiling and window-management module inside lmnop. Strictly separates the headless layout tree, constraint solver, and serializable snapshots (ar) from the interactive DOM stage, panes, and drag sashes (lay).",
      brandHref: "/lmnop/",
      brandLabel: "gunawan.wijaya.cc / lmnop / layar",
      actions: [
        { href: "https://github.com/gunawanwijaya/lmnop/tree/main/src/layar", label: "Source on GitHub ->", primary: true, external: true },
        { href: "/lmnop/", label: "<- lmnop" },
        { href: "/lmnop/davis/", label: "lmnop/davis" },
        { href: "https://www.npmjs.com/package/lmnop", label: "npm", external: true },
        { href: "/", label: "<- home" },
      ],
      quickstartHeading: "Subpath Imports",
      quickstart: [
        lmn("span", { class: "cm" }, "// Full stage + stylesheet, or headless solver only (Node / Worker safe)\n"),
        'import "lmnop/layar/layar.css";\n',
        'import { lay, ar } from "lmnop/layar";\n\n',
        lmn("span", { class: "cm" }, "// Fine-grained tree-shakeable entrypoints\n"),
        'import * as model from "lmnop/layar/ar/model";\n',
        'import * as solver from "lmnop/layar/ar/solver";\n',
        'import * as snapshot from "lmnop/layar/ar/snapshot";',
      ],
      pillarsHeading: "Subpath Architecture",
      pillars: [
        {
          title: "layar/ar — Headless Layout Core",
          meta: "Zero DOM · Worker & Node Safe",
          body: [
            "Pure data structures for split trees (",
            lmn("code", null, "ar/model"),
            "), deterministic rect constraint solving (",
            lmn("code", null, "ar/solver"),
            "), and versioned JSON snapshots (",
            lmn("code", null, "ar/snapshot"),
            ").",
          ],
        },
        {
          title: "layar/lay — Interactive DOM Stage",
          meta: "lay/stage · lay/pane · lay/split",
          body: "Lightweight tiling container with pointer/keyboard sash resizing, pane chrome, and strict zero-cross-import boundary from headless solver logic.",
        },
        {
          title: "CSP-Safe Styling & Schema",
          meta: "layar/layar.css · schemas/layar.v1.json",
          body: [
            "Ships an explicit CSS entrypoint (",
            lmn("code", null, "lmnop/layar/layar.css"),
            ") and JSON Schema (",
            lmn("code", null, "lmnop/schemas/layar.v1.json"),
            ") compatible with strict ",
            lmn("code", null, "style-src 'self'"),
            ".",
          ],
        },
        {
          title: "Composable with lmnop/davis",
          meta: "Zero VDOM · Shared Resize & Gestures",
          body: "Pairs directly with lmnop/davis panes and lmn/resize for multi-chart dashboards without framework re-render cascades.",
          href: "/lmnop/davis/",
          linkLabel: "See lmnop/davis ->",
        },
      ],
      footerLeft: `lmnop/layar ${lmnopTag} · MIT License`,
      footerLinks: [
        { href: "/lmnop/", label: "lmnop" },
        { href: "/lmnop/davis/", label: "davis" },
        { href: "https://github.com/gunawanwijaya/lmnop", label: "GitHub", external: true },
      ],
    },

    {
      slug: "lmnop/davis",
      title: "lmnop/davis",
      version: lmnopTag,
      pageTitle: `lmnop/davis ${lmnopTag} | Streaming Columnar Data & Visualization`,
      headline: "Zero-dependency streaming columnar data engine (da) and SVG/Canvas visualization kit (vis)",
      description:
        "lmnop/davis: Headless typed-columnar data frames, ring buffers, and decimation (da) paired with SVG/Canvas chart, graph, and geo renderers (vis).",
      summary:
        "High-throughput browser and Node data/visualization toolkit inside lmnop. Keeps headless columnar transforms (da) strictly decoupled from zero-VDOM SVG and Canvas renderers (vis) for predictable memory and frame budgets.",
      brandHref: "/lmnop/",
      brandLabel: "gunawan.wijaya.cc / lmnop / davis",
      actions: [
        { href: "https://github.com/gunawanwijaya/lmnop/tree/main/src/davis", label: "Source on GitHub ->", primary: true, external: true },
        { href: "/lmnop/", label: "<- lmnop" },
        { href: "/lmnop/layar/", label: "lmnop/layar" },
        { href: "https://www.npmjs.com/package/lmnop", label: "npm", external: true },
        { href: "/", label: "<- home" },
      ],
      quickstartHeading: "Subpath Imports",
      quickstart: [
        lmn("span", { class: "cm" }, "// Headless typed-columnar data ops (Node / Worker safe)\n"),
        'import { frame, ring, decimate, expr } from "lmnop/davis/da";\n\n',
        lmn("span", { class: "cm" }, "// Tree-shakeable chart, sparkline, graph & geo renderers\n"),
        'import "lmnop/davis/davis.css";\n',
        'import { line } from "lmnop/davis/vis/line";\n',
        'import { graph } from "lmnop/davis/vis/graph";',
      ],
      pillarsHeading: "Subpath Architecture",
      pillars: [
        {
          title: "davis/da — Streaming Columnar Core",
          meta: "frame · col · ring · align · decimate · expr · topology",
          body: "TypedArray columnar frames, fixed-capacity streaming ring buffers, time-series alignment, decimation, expression evaluators, and graph topology helpers with zero DOM access.",
        },
        {
          title: "davis/vis — Time-Series & XY Charts",
          meta: "line · area · bar · candle · spark · xy",
          body: "Composable SVG and Canvas renderers sharing unified cursor tracking, viewport windowing, and compact sparklines with tight allocation budgets.",
        },
        {
          title: "Graph & Geo Renderers",
          meta: "vis/graph · vis/geo · vis/part",
          body: "Dedicated network/DAG canvas renderer with LOD probes and spatial hit grids, plus geographic and partition visualizations.",
        },
        {
          title: "Governed Budgets & Schema",
          meta: "vis/gov · davis/davis.css · schemas/davis.v1.json",
          body: [
            "Built-in frame/render governance (",
            lmn("code", null, "davis/vis/gov"),
            "), explicit CSS (",
            lmn("code", null, "lmnop/davis/davis.css"),
            "), and versioned schema (",
            lmn("code", null, "lmnop/schemas/davis.v1.json"),
            ").",
          ],
        },
      ],
      footerLeft: `lmnop/davis ${lmnopTag} · MIT License`,
      footerLinks: [
        { href: "/lmnop/", label: "lmnop" },
        { href: "/lmnop/layar/", label: "layar" },
        { href: "https://github.com/gunawanwijaya/lmnop", label: "GitHub", external: true },
      ],
    },
  ];
}
