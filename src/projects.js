// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";

/**
 * @typedef {{
 *   code: string,
 *   title: string,
 *   pill: string,
 *   dir: string,
 *   body: import("lmnop/lmn/ssr").SsrTree,
 *   open?: boolean,
 * }} ModuleDetail
 *
 * @typedef {{
 *   label?: string,
 *   code: import("lmnop/lmn/ssr").SsrTree,
 * }} CodeCard
 *
 * @typedef {{
 *   slug: string,
 *   mark: "apic" | "apprentice" | "exert" | "lmnop" | "layar" | "davis",
 *   title: string,
 *   version?: string,
 *   pageTitle: string,
 *   headline: string,
 *   description: string,
 *   summary: string,
 *   brandHref: string,
 *   brandLabel: string,
 *   faviconHref: string,
 *   featured?: boolean,
 *   stackPill?: string,
 *   cardDesc?: import("lmnop/lmn/ssr").SsrTree,
 *   cardLinks?: Array<{ href: string, label: string, external?: boolean }>,
 *   actions: Array<{ href: string, label: string, primary?: boolean, external?: boolean, icon?: string }>,
 *   quickstartHeading: string,
 *   codeCards: CodeCard[],
 *   detailsHeading?: string,
 *   detailsRepoBase?: string,
 *   details?: ModuleDetail[],
 *   pillarsHeading?: string,
 *   pillars?: Array<{ title: string, meta: string, body: import("lmnop/lmn/ssr").SsrTree, href?: string, linkLabel?: string }>,
 *   footerLeft: string,
 *   footerLinks: Array<{ href: string, label: string, external?: boolean }>,
 * }} ProjectSpec
 */

/** @param {{ apicTag: string, exertTag: string, lmnopVersion: string }} ctx @returns {ProjectSpec[]} */
export function buildProjects(ctx) {
  const lmnopTag = "v" + ctx.lmnopVersion;

  return [
    {
      slug: "apprentice",
      mark: "apprentice",
      title: "apprentice",
      version: "7 Modules + Infra",
      pageTitle: "apprentice | Applied AI & Pure-Go ML Systems Monorepo",
      headline: "Applied AI & zero-skew ML serving lab pairing Python (uv) training with pure-Go control planes",
      description:
        "apprentice: 7-module Applied AI and ML systems monorepo covering ONNX Runtime serving, pure-Go LLM gateway, Hybrid RAG (pgvector), bounded MCP agents, and shared OpenTelemetry LGTM observability.",
      summary:
        "Production-oriented monorepo bridging offline Python (uv) training and evaluation with deterministic Go inference services. Governed by SHA-256 feature_contract.json codegen, cross-language golden parity gates, and a unified OpenTelemetry LGTM stack.",
      brandHref: "/",
      brandLabel: "gunawan.wijaya.cc / apprentice",
      faviconHref: "/assets/apprentice.svg",
      featured: true,
      stackPill: "Go · Python",
      cardDesc: [
        "7-module Applied AI and ML systems monorepo covering ONNX inference, LLM gateway, Hybrid RAG (",
        lmn("code", null, "pgvector"),
        "), bounded MCP agents, and shared OTel LGTM observability.",
      ],
      cardLinks: [
        { href: "/apprentice/", label: "Overview ->" },
        { href: "https://github.com/gunawanwijaya/apprentice", label: "GitHub", external: true },
      ],
      actions: [
        { href: "https://github.com/gunawanwijaya/apprentice", label: "Source on GitHub", primary: true, external: true, icon: "github" },
        { href: "/", label: "gunawan.wijaya.cc", icon: "back" },
      ],
      quickstartHeading: "Workspace & Local Infra",
      codeCards: [
        {
          code: [
            lmn("span", { class: "cm" }, "# Clone the 7-module monorepo\n"),
            "git clone https://github.com/gunawanwijaya/apprentice.git\n",
            "cd apprentice\n\n",
            lmn("span", { class: "cm" }, "# Boot shared pgvector:pg19, RustFS, and Grafana LGTM (8 dashboards)\n"),
            "docker compose -f infra/docker-compose.yml up -d",
          ],
        },
      ],
      detailsHeading: "Modules & Shared Infrastructure",
      detailsRepoBase: "https://github.com/gunawanwijaya/apprentice/tree/main/",
      details: [
        {
          code: "01",
          title: "Delivery SLA Breach & ETA Intervals",
          pill: "LightGBM · CQR · ONNX",
          dir: "01-delivery-sla-breach",
          open: true,
          body: [
            "Tabular LightGBM + Conformalized Quantile Regression (CQR) ETA intervals trained on 95,992 Olist e-commerce orders, exported to ONNX and served in Go with SHA-256 ",
            lmn("code", null, "feature_contract.json"),
            " codegen and cross-language golden parity gates.",
          ],
        },
        {
          code: "02",
          title: "Classic NLP & Intent Triage",
          pill: "Pure Go · BM25 · CRF",
          dir: "02-classic-nlp",
          body: "Pure-Go PII redaction, BM25 retrieval, linear-chain CRF Viterbi NER, and ONNX intent classification without Python runtime dependencies on the serving path.",
        },
        {
          code: "03",
          title: "Transformer ONNX Serving",
          pill: "WordPiece · FP32 / INT8",
          dir: "03-transformer-onnx",
          body: "Pure-Go WordPiece tokenizer paired with quantized INT8 and FP32 Transformer ONNX inference, benchmarking latency/accuracy deltas against Python reference outputs.",
        },
        {
          code: "04",
          title: "Multimodal AI (Vision & Audio)",
          pill: "CNN · FFmpeg · errgroup",
          dir: "04-multimodal-ai",
          body: [
            "Vision and audio CNN inference pipelines coordinated with concurrent FFmpeg/",
            lmn("code", null, "errgroup"),
            " media demuxing and bounded worker queues.",
          ],
        },
        {
          code: "05",
          title: "Pure-Go SSE LLM Gateway",
          pill: "64us Cache · Failover",
          dir: "05-llm-gateway",
          body: "Streaming Server-Sent Events (SSE) LLM proxy featuring entity-safe caching (64 microsecond cache hits), Groq-to-Gemini automatic failover, and per-request USD spend ledgers.",
        },
        {
          code: "06",
          title: "Production Hybrid RAG",
          pill: "Recall@5 0.9926 · pgvector",
          dir: "06-production-rag",
          body: [
            "Multi-tenant Hybrid RAG combining BM25 and ",
            lmn("code", null, "pgvector"),
            " HNSW Reciprocal Rank Fusion (RRF), strict abstention and citation verification checks, and RustFS object storage.",
          ],
        },
        {
          code: "07",
          title: "Bounded MCP Agents & Evals",
          pill: "MCP · ReAct · kappa 0.92",
          dir: "07-agents-mcp-evals",
          body: "Streamable HTTP Model Context Protocol (MCP) server enforcing bounded ReAct loops, session-principal security gates, HITL caps, and Chain-of-Thought binary judge calibration (Cohen's kappa 0.92).",
        },
        {
          code: "infra",
          title: "Unified OpenTelemetry LGTM Stack",
          pill: "8 Dashboards · pg19 · RustFS",
          dir: "infra",
          body: [
            "Shared Go OpenTelemetry SDK wiring distributed traces, latency histograms, and structured JSON logs across all 7 modules into Dockerized ",
            lmn("code", null, "pgvector:pg19"),
            ", RustFS, and Grafana LGTM.",
          ],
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
      mark: "apic",
      title: "apic",
      version: ctx.apicTag,
      pageTitle: "apic " + ctx.apicTag + " | OpenAPI 3.2.1 Compiler & WASM Inspector",
      headline: "Zero-dependency OpenAPI 3.2.1 / WSDL 1.1 compiler, Go SDK generator & WASM Inspector",
      description:
        "apic: Zero-dependency OpenAPI 3.2.1 / WSDL 1.1 compiler, single-file Go SDK generator, and offline WASM Inspector.",
      summary:
        "Single-truth API contract toolchain written in pure Go stdlib. Normalize Swagger 2.0, OpenAPI 3.0-3.2, and WSDL 1.1 / XSD 1.0 into canonical OpenAPI 3.2.1, emit zero-dependency single-file Go SDKs, or inspect and diff multi-file bundles offline in the browser.",
      brandHref: "/",
      brandLabel: "gunawan.wijaya.cc / apic",
      faviconHref: "/assets/apic.svg",
      featured: true,
      stackPill: "Go · WASM",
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
        { href: "/apic/inspector/", label: "Launch Inspector", primary: true, icon: "launch" },
        { href: "https://github.com/gunawanwijaya/apic", label: "GitHub", external: true, icon: "github" },
        { href: "https://github.com/gunawanwijaya/apic/releases/tag/" + ctx.apicTag, label: "Release " + ctx.apicTag, external: true, icon: "tag" },
        { href: "https://pkg.go.dev/github.com/gunawanwijaya/apic", label: "Go Reference", external: true, icon: "book" },
        { href: "/", label: "gunawan.wijaya.cc", icon: "back" },
      ],
      quickstartHeading: "CLI & Unix Pipe Quickstart",
      codeCards: [
        {
          code: [
            lmn("span", { class: "cm" }, "# Install as a Go 1.26+ tool dependency\n"),
            "go get -tool github.com/gunawanwijaya/apic/cmd/apic@" + ctx.apicTag + "\n\n",
            lmn("span", { class: "cm" }, "# Normalize Swagger 2.0 / WSDL 1.1 -> OpenAPI 3.2.1 -> single-file Go SDK\n"),
            "go tool apic convert -to openapi@3.2 < spec.wsdl | go tool apic generate -pkg sdk > sdk.go\n\n",
            lmn("span", { class: "cm" }, "# Validate & inspect structured diagnostics offline\n"),
            "go tool apic validate -format json < openapi.yaml",
          ],
        },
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
            " directly from GitHub Release ",
            lmn("code", null, ctx.apicTag),
            " and verifies every digest before deploy.",
          ],
        },
      ],
      footerLeft: "apic " + ctx.apicTag + " · MIT License",
      footerLinks: [
        { href: "/apic/inspector/", label: "Open Inspector" },
        { href: "https://github.com/gunawanwijaya/apic", label: "GitHub", external: true },
      ],
    },

    {
      slug: "exert",
      mark: "exert",
      title: "exert",
      version: ctx.exertTag,
      pageTitle: "exert " + ctx.exertTag + " | Deterministic DAG Rule Engine & Two-Phase FSA Orchestrator",
      headline: "Deterministic DAG rule engine, two-phase FSA orchestrator, OTLP tee & MCP gateway in Rust",
      description:
        "exert: #![no_std]-capable Rust DAG/FSA rule engine and declarative .exert.jsonl quality-gate runner with OTLP tee, bounded /admin UI, and /mcp gateway.",
      summary:
        "Single-crate Rust 2024 engine pairing a #![no_std]-capable Sans-I/O DAG/FSA core (lite, rbac, query, zero-dep otel-core) with a declarative .exert.jsonl gate runner, living-doc verifier, and bounded /admin + /mcp control plane.",
      brandHref: "/",
      brandLabel: "gunawan.wijaya.cc / exert",
      faviconHref: "/assets/exert.svg",
      featured: true,
      stackPill: "Rust · no_std",
      cardDesc: [
        "Deterministic DAG/FSA rule engine and quality-gate runner driven by ",
        lmn("code", null, ".exert.jsonl"),
        " specs, exposing OTLP telemetry, an ",
        lmn("code", null, "/mcp"),
        " gateway, and a self-contained admin UI.",
      ],
      cardLinks: [
        { href: "/exert/", label: "Overview ->" },
        { href: "/exert/crm/", label: "CRM Guardrail ->" },
        { href: "/exert/rummy/", label: "Rummy WASM ->" },
      ],
      actions: [
        { href: "/exert/crm/", label: "Launch CRM Guardrail", primary: true, icon: "launch" },
        { href: "/exert/rummy/", label: "Launch Rummy WASM", icon: "launch" },
        { href: "https://crates.io/crates/exert", label: "crates.io", external: true, icon: "package" },
        { href: "https://github.com/gunawanwijaya/exert", label: "GitHub", external: true, icon: "github" },
        { href: "https://github.com/gunawanwijaya/exert/releases/tag/" + ctx.exertTag, label: "Release " + ctx.exertTag, external: true, icon: "tag" },
        { href: "https://docs.rs/exert", label: "docs.rs", external: true, icon: "book" },
        { href: "/", label: "gunawan.wijaya.cc", icon: "back" },
      ],
      quickstartHeading: "CLI & Declarative .exert.jsonl Spec",
      codeCards: [
        {
          label: "Install & Run Quality Gates",
          code: [
            lmn("span", { class: "cm" }, "# Install Rust CLI from crates.io\n"),
            "cargo install exert\n\n",
            lmn("span", { class: "cm" }, "# Run fast DAG checks, full CI transitions, or local /admin + /mcp server\n"),
            "exert check --json\n",
            "exert ci --json\n",
            "exert admin",
          ],
        },
        {
          label: "Declarative .exert.jsonl (facts, tags, DAG needs, FSA edges, ADRs)",
          code: [
            '{"kind":"meta","\x24schema":"./schemas/exert.v1.json","root":".","initial":"dev"}\n',
            '{"kind":"fact","id":"cfg_budgets","default":{"cli_bytes":2000000,"lite_max_deps":2}}\n',
            '{"kind":"gate","id":"x01.deps","tags":{"speed":"fast","stack":["rust"]},"cmd":["tool","x01"]}\n',
            '{"kind":"gate","id":"x02.sans_io","tags":{"speed":"fast","stack":["rust"]},"needs":["x01.deps"],"cmd":["tool","x02"]}\n',
            '{"kind":"edge","id":"edge.pre_commit","from":"dev","on":"pre_commit","to":"ready","gates":["x01.deps","x02.sans_io"]}\n',
            '{"kind":"decision","id":"adr.001","title":"Single crate with detached #![no_std] features","tags":{"scope":"arch"}}',
          ],
        },
      ],
      pillarsHeading: "Interactive WASM Showcases & Crate Architecture",
      pillars: [
        {
          title: "CRM Deal-Desk & AI SDR Guardrail",
          meta: "/exert/crm/ · Pure exert.wasm",
          body: [
            "Two-phase Quote-to-Cash approval FSA, composable JSONL policy overlays (",
            lmn("code", null, "eu-gdpr"),
            ", ",
            lmn("code", null, "quarter-freeze"),
            "), and live ",
            lmn("code", null, "OP_PROBE"),
            " guardrails.",
          ],
          href: "/exert/crm/",
          linkLabel: "Launch CRM Guardrail ->",
        },
        {
          title: "Classic Rummy & Remi Indonesia",
          meta: "/exert/rummy/ · Web Worker exert.wasm",
          body: [
            "Worker-isolated state, Stack Dig overlays, and per-round SHA-256 commit-reveal backed by the shared ",
            lmn("code", null, "/exert/exert.wasm"),
            " binary.",
          ],
          href: "/exert/rummy/",
          linkLabel: "Launch Rummy WASM ->",
        },
        {
          title: "Detached #![no_std] Core",
          meta: "lite (<=2 deps) · rbac · query · otel-core",
          body: "Pure Sans-I/O DAG/FSA evaluator with NodeFlags(u8), SmallBitSet tag interning, and compiled ACLs—independently consumable by wasm32 and edge runtimes.",
        },
        {
          title: "Two-Phase FSA & Explicit Tags",
          meta: "Scalar = Mutex · Array = Set · Whole-Token \x24id",
          body: [
            "Flat JSONL specs validate ",
            lmn("code", null, "needs"),
            " DAG edges, enforce typed ",
            lmn("code", null, "tags"),
            " predicates, and guard state transitions (",
            lmn("code", null, "dev -> verified -> ready"),
            ") deterministically.",
          ],
        },
        {
          title: "Bounded /admin, /mcp & OTLP Tee",
          meta: "std · otel · mcp · lmnop admin.min.html",
          body: [
            "Exposes live gate/node telemetry over bounded HTTP and ",
            lmn("code", null, "/mcp"),
            ", tees OTLP spans without external collectors, and embeds a single-file ",
            lmn("code", null, "lmnop"),
            " admin UI.",
          ],
        },
        {
          title: "Budgets & Living Documentation",
          meta: "cli · cov >=85% · byte ceilings · OpenAPI 3.1",
          body: "Enforces binary/WASM/admin byte ceilings, clippy/fmt/rustdoc hygiene, coverage floors, and 1:1 living-doc fragment sync in one auditable pipeline.",
        },
      ],
      footerLeft: "exert " + ctx.exertTag + " · MIT License",
      footerLinks: [
        { href: "https://crates.io/crates/exert", label: "crates.io", external: true },
        { href: "https://github.com/gunawanwijaya/exert", label: "GitHub", external: true },
      ],
    },

    {
      slug: "lmnop",
      mark: "lmnop",
      title: "lmnop",
      version: lmnopTag,
      pageTitle: "lmnop " + lmnopTag + " | Zero-VDOM DOM, SSR, Signals, Layar & Davis",
      headline: "Zero-dependency, zero-VDOM web stack: DOM/SSR (lmn), reactive signals (op), spatial tiling (layar) & columnar vis (davis)",
      description:
        "lmnop: Zero-dependency ESM web stack uniting direct DOM & SSR (lmn), fine-grained signals (op), spatial tiling (lmnop/layar), and streaming columnar data/vis (lmnop/davis).",
      summary:
        "Modular, tree-shakeable ESM library with zero runtime dependencies and zero Virtual DOM diffing. Powers this site's build-time HTML generation via lmnop/lmn/ssr while scaling up to reactive workspaces and streaming charts via subpath exports.",
      brandHref: "/",
      brandLabel: "gunawan.wijaya.cc / lmnop",
      faviconHref: "/assets/lmnop.svg",
      featured: true,
      stackPill: "ESM · Zero-Dep",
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
        { href: "https://www.npmjs.com/package/lmnop", label: "npm package", primary: true, external: true, icon: "package" },
        { href: "/lmnop/layar/", label: "lmnop/layar", icon: "layar" },
        { href: "/lmnop/davis/", label: "lmnop/davis", icon: "davis" },
        { href: "https://github.com/gunawanwijaya/lmnop", label: "GitHub", external: true, icon: "github" },
        { href: "/", label: "gunawan.wijaya.cc", icon: "back" },
      ],
      quickstartHeading: "Install & Subpath Imports",
      codeCards: [
        {
          code: [
            lmn("span", { class: "cm" }, "# Install zero-dependency ESM package\n"),
            "npm install lmnop@" + ctx.lmnopVersion + "\n\n",
            lmn("span", { class: "cm" }, "// Isomorphic DOM / 1-pass SSR + fine-grained reactive signals\n"),
            'import { lmn, op } from "lmnop";\n',
            'import { lmn as ssr } from "lmnop/lmn/ssr";\n\n',
            lmn("span", { class: "cm" }, "// Optional spatial tiling & streaming columnar vis subpaths\n"),
            'import { lay, ar } from "lmnop/layar";\n',
            'import { da, vis } from "lmnop/davis";',
          ],
        },
      ],
      pillarsHeading: "Modules & Subpaths",
      pillars: [
        {
          title: "lmn — Direct DOM & 1-Pass SSR",
          meta: "lmnop/lmn · lmnop/lmn/ssr · template · gesture",
          body: "Stateless DOM/SVG builder with LIS keyed list reconciliation, scoped AbortSignal lifecycles, template pools, and a zero-DOM server serializer.",
          href: "/apic/inspector/",
          linkLabel: "Live in /apic/inspector/ ->",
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
      footerLeft: "lmnop " + lmnopTag + " · MIT License",
      footerLinks: [
        { href: "/lmnop/layar/", label: "layar" },
        { href: "/lmnop/davis/", label: "davis" },
        { href: "https://www.npmjs.com/package/lmnop", label: "npm", external: true },
        { href: "https://github.com/gunawanwijaya/lmnop", label: "GitHub", external: true },
      ],
    },

    {
      slug: "lmnop/layar",
      mark: "layar",
      title: "lmnop/layar",
      version: lmnopTag,
      pageTitle: "lmnop/layar " + lmnopTag + " | Spatial Tiling Stage & Headless Layout Solver",
      headline: "Zero-dependency spatial tiling stage (lay) and headless constraint layout solver (ar)",
      description:
        "lmnop/layar: Split-pane tiling workspace and headless layout constraint solver shipped as tree-shakeable ESM subpaths inside lmnop.",
      summary:
        "Workspace tiling and window-management module inside lmnop. Strictly separates the headless layout tree, constraint solver, and serializable snapshots (ar) from the interactive DOM stage, panes, and drag sashes (lay).",
      brandHref: "/lmnop/",
      brandLabel: "gunawan.wijaya.cc / lmnop / layar",
      faviconHref: "/assets/layar.svg",
      actions: [
        { href: "https://github.com/gunawanwijaya/lmnop/tree/main/src/layar", label: "Source on GitHub", primary: true, external: true, icon: "github" },
        { href: "/lmnop/", label: "lmnop", icon: "back" },
        { href: "/lmnop/davis/", label: "lmnop/davis", icon: "davis" },
        { href: "https://www.npmjs.com/package/lmnop", label: "npm", external: true, icon: "package" },
        { href: "/", label: "home", icon: "back" },
      ],
      quickstartHeading: "Subpath Imports",
      codeCards: [
        {
          code: [
            lmn("span", { class: "cm" }, "// Full stage + stylesheet, or headless solver only (Node / Worker safe)\n"),
            'import "lmnop/layar/layar.css";\n',
            'import { lay, ar } from "lmnop/layar";\n\n',
            lmn("span", { class: "cm" }, "// Fine-grained tree-shakeable entrypoints\n"),
            'import * as model from "lmnop/layar/ar/model";\n',
            'import * as solver from "lmnop/layar/ar/solver";\n',
            'import * as snapshot from "lmnop/layar/ar/snapshot";',
          ],
        },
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
          href: "/exert/rummy/",
          linkLabel: "Live in /exert/rummy/ ->",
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
      footerLeft: "lmnop/layar " + lmnopTag + " · MIT License",
      footerLinks: [
        { href: "/lmnop/", label: "lmnop" },
        { href: "/lmnop/davis/", label: "davis" },
        { href: "https://github.com/gunawanwijaya/lmnop", label: "GitHub", external: true },
      ],
    },

    {
      slug: "lmnop/davis",
      mark: "davis",
      title: "lmnop/davis",
      version: lmnopTag,
      pageTitle: "lmnop/davis " + lmnopTag + " | Streaming Columnar Data & Visualization",
      headline: "Zero-dependency streaming columnar data engine (da) and SVG/Canvas visualization kit (vis)",
      description:
        "lmnop/davis: Headless typed-columnar data frames, ring buffers, and decimation (da) paired with SVG/Canvas chart, graph, and geo renderers (vis).",
      summary:
        "High-throughput browser and Node data/visualization toolkit inside lmnop. Keeps headless columnar transforms (da) strictly decoupled from zero-VDOM SVG and Canvas renderers (vis) for predictable memory and frame budgets.",
      brandHref: "/lmnop/",
      brandLabel: "gunawan.wijaya.cc / lmnop / davis",
      faviconHref: "/assets/davis.svg",
      actions: [
        { href: "https://github.com/gunawanwijaya/lmnop/tree/main/src/davis", label: "Source on GitHub", primary: true, external: true, icon: "github" },
        { href: "/lmnop/", label: "lmnop", icon: "back" },
        { href: "/lmnop/layar/", label: "lmnop/layar", icon: "layar" },
        { href: "https://www.npmjs.com/package/lmnop", label: "npm", external: true, icon: "package" },
        { href: "/", label: "home", icon: "back" },
      ],
      quickstartHeading: "Subpath Imports",
      codeCards: [
        {
          code: [
            lmn("span", { class: "cm" }, "// Headless typed-columnar data ops (Node / Worker safe)\n"),
            'import { frame, ring, decimate, expr } from "lmnop/davis/da";\n\n',
            lmn("span", { class: "cm" }, "// Tree-shakeable chart, sparkline, graph & geo renderers\n"),
            'import "lmnop/davis/davis.css";\n',
            'import { line } from "lmnop/davis/vis/line";\n',
            'import { graph } from "lmnop/davis/vis/graph";',
          ],
        },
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
          href: "/exert/crm/",
          linkLabel: "Live vis/graph in /exert/crm/ ->",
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
      footerLeft: "lmnop/davis " + lmnopTag + " · MIT License",
      footerLinks: [
        { href: "/lmnop/", label: "lmnop" },
        { href: "/lmnop/layar/", label: "layar" },
        { href: "https://github.com/gunawanwijaya/lmnop", label: "GitHub", external: true },
      ],
    },
  ];
}
