// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";
import { link, renderPage } from "../layout.js";

/** @param {{ apicTag: string }} ctx */
export function renderHome(ctx) {
  const header = lmn("header", null, [
    lmn("h1", null, "Gunawan Wijaya"),
    lmn("p", { class: "headline" }, "Engineering Lead & Principal Backend Engineer (Go) | Applied AI"),
    lmn("p", { class: "location" }, "Central Jakarta, Indonesia | Open to International Relocation"),
    lmn(
      "p",
      { class: "summary" },
      "10+ years building high-volume Go backend systems and leading engineering organizations across fintech and e-commerce logistics (Tokopedia, KoinWorks, Brick). Currently focused on production Applied AI and ML systems engineering, pairing Python training and evaluation pipelines with deterministic Go inference, LLM gateways, hybrid RAG, and MCP agent control planes.",
    ),
    lmn("div", { class: "actions" }, [
      link(
        "https://drive.google.com/file/d/1MKj5X5PLBAwqaPAOYFXATreJmVn7znS0/view?usp=sharing",
        "View CV (PDF)",
        { external: true, cls: "btn primary" },
      ),
      link("https://github.com/gunawanwijaya/apprentice", "apprentice", { external: true, cls: "btn" }),
      link("/apic/", "apic", { cls: "btn" }),
      link("/apic/inspector/", "inspector", { cls: "btn" }),
      link("https://linkedin.com/in/gunawanwijaya", "LinkedIn", { external: true, cls: "btn" }),
      lmn(
        "a",
        {
          class: "btn",
          href: "#contact",
          "data-email-user": "gunawan",
          "data-email-host": "wijaya.cc",
        },
        "Email",
      ),
      link("https://wa.me/6281703020777", "WhatsApp", { external: true, cls: "btn" }),
    ]),
  ]);

  const labSection = lmn("section", { "aria-labelledby": "lab-heading" }, [
    lmn("h2", { id: "lab-heading" }, "Applied AI & Go Systems Lab (2023 - Present)"),
    lmn("article", { class: "card" }, [
      lmn("div", { class: "card-header" }, [
        lmn("h3", null, [
          link("https://github.com/gunawanwijaya/apprentice", "github.com/gunawanwijaya/apprentice", {
            external: true,
            cls: "inline",
          }),
        ]),
        lmn("span", { class: "period" }, "7 Modules + Shared LGTM Infra | MIT"),
      ]),
      lmn("p", null, [
        "Production-oriented monorepo pairing isolated Python (",
        lmn("code", null, "uv"),
        ") training and evaluation pipelines with low-latency Go serving and control planes, governed by SHA-256 ",
        lmn("code", null, "feature_contract.json"),
        " codegen, cross-language golden parity gates, and keyless GitHub Actions CI.",
      ]),
      lmn("ul", null, [
        lmn("li", null, [
          lmn("strong", null, "Zero-Skew ONNX & Pure-Go ML Serving (Modules 01 to 04): "),
          "Tabular LightGBM + CQR ETA intervals on 95,992 Olist orders; pure-Go PII redaction, BM25, CRF Viterbi NER, and ONNX intent triage; pure-Go WordPiece with FP32/INT8 quantized Transformer serving; and Vision/Audio CNNs with concurrent FFmpeg/",
          lmn("code", null, "errgroup"),
          " video demux.",
        ]),
        lmn("li", null, [
          lmn("strong", null, "LLM Gateway, Hybrid RAG & Bounded MCP Agents (Modules 05 to 07): "),
          "Pure-Go SSE LLM gateway with entity-safe caching (64 microsecond hits), Groq-to-Gemini failover, and USD spend ledgers; multi-tenant Hybrid RAG (BM25 + ",
          lmn("code", null, "pgvector"),
          " HNSW RRF, Recall@5 0.9926) with abstention, citation checks, and RustFS; and a Streamable HTTP MCP server with bounded ReAct loops, session-principal security gates, HITL caps, and CoT binary judge calibration (Cohen's kappa 0.92).",
        ]),
        lmn("li", null, [
          lmn("strong", null, ["Unified Observability Stack (", lmn("code", null, "infra/"), "): "]),
          "Shared Go OpenTelemetry SDK wiring traces, histograms, and structured JSON logs across all 7 services into Dockerized ",
          lmn("code", null, "pgvector:pg19"),
          ", RustFS, and Grafana LGTM (8 provisioned dashboards).",
        ]),
      ]),
      lmn(
        "div",
        { class: "tag-row" },
        ["Go + ONNX", "LLM Gateway", "Hybrid RAG (pgvector)", "MCP & Evals", "OpenTelemetry LGTM"].map(
          (t) => lmn("span", { class: "tag" }, t),
        ),
      ),
    ]),
  ]);

  const roles = [
    {
      title: "Brick (onebrick.io) | Group Engineering Manager",
      period: "Jun 2022 - Dec 2022",
      bullets: [
        [
          lmn("strong", null, "Canonical Sprint Synchronization: "),
          "Eliminated parallel-sprint resource contention across 30 engineers in 5 business units (Payment, Experience, Data, Insights, BOIVA) plus Frontend and QA, where teams previously missed roughly 50% of committed story points. Unified all units onto one sprint calendar with same-day planning; shifted reallocation from quarterly to monthly to match B2B priorities.",
        ],
        [
          lmn("strong", null, "Metric-Driven Governance: "),
          "Required baseline and target business metrics plus signed-off Confluence/Notion PRDs before engineering kickoff, cutting out-of-scope work and preventing wasted effort on unused features.",
        ],
        [
          lmn("strong", null, "Observability & DevSecOps: "),
          "Cut incident Root Cause Analysis (RCA) time from 2 working days to under 6 hours via OpenTelemetry across Loki, Tempo, Mimir, and Grafana. Standardized ISO-compliant DevOps Slack handovers and initiated Brick's internal Go SDK (",
          lmn("code", null, "brick-io/brock"),
          ").",
        ],
      ],
    },
    {
      title: "KoinWorks | Engineering Manager",
      period: "Aug 2021 - Jan 2022",
      bullets: [
        [
          lmn("strong", null, "Contract-First Delivery: "),
          "Led the 20+ engineer cross-functional NEO Pod (Backend, Frontend, Android, iOS, QA) to deliver the neo-bank product 2 months ahead of schedule by dissecting vendor/client dependencies upfront and locking down OpenAPI (Swagger) contracts in Month 1.",
        ],
        [
          lmn("strong", null, "Business Impact: "),
          "Supported KoinWorks in securing Series C funding and processed IDR 2B in disbursements within 2 weeks of release (covering 30% of active users).",
        ],
        [
          lmn("strong", null, "Engineering Standards: "),
          "Established financial-grade PII encryption, strict pull-request reviews, pair programming, and bi-weekly knowledge-sharing sessions for consistent, reviewable codebases.",
        ],
      ],
    },
    {
      title: "Tokopedia | Senior Software Engineer (Fulfillment & Logistics)",
      period: "Nov 2018 - Jul 2021",
      bullets: [
        [
          lmn("strong", null, "Multi-Hop 3PL Routing & Orchestra: "),
          "Owned the core delivery module covering partner reconciliation, handover reporting, and real-time multi-segment SLA tracking (Pickup -> First Mile -> Middle Mile -> Last Mile). Implemented an A*-style routing algorithm across 3PL partners (AnterAja, JNE, SiCepat) weighing SLA rankings, rates, promos, and regional failover.",
        ],
        [
          lmn("strong", null, "Checkout Latency Overhaul: "),
          "Resolved slow RDBMS address queries for high-volume buyers, sellers, and dropshippers by caching top-50 hot addresses in Redis and redesigning regional area hierarchies into a tree/graph model for fast hop-based pricing estimates.",
        ],
        [
          lmn("strong", null, "Core Go Systems: "),
          "Built and maintained Go, PostgreSQL, Redis, and NSQ integrations; handled degraded 3PL webhooks and enforced unit-test discipline and early-stage refactoring.",
        ],
      ],
    },
    {
      title: "Pomona (pomona.id) | Software Engineer",
      period: "Sep 2017 - Oct 2018",
      bullets: [
        [
          lmn("strong", null, "Always-On Custom OCR: "),
          "Trained a custom Tesseract OCR engine for retail receipt parsing and eliminated cold-start latency by running Tesseract as an always-on service inside an in-house parallel request-processing pipeline.",
        ],
        [
          lmn("strong", null, "ML Productionization: "),
          "Converted Data Science Jupyter notebooks (KNN and Random Forest receipt-fraud classifiers plus per-retailer FMCG fuzzy-search prediction) into tested Python/Gunicorn web services backed by AWS SageMaker.",
        ],
      ],
    },
  ];

  const casesSection = lmn("section", { "aria-labelledby": "cases-heading" }, [
    lmn("h2", { id: "cases-heading" }, "Leadership & Architecture Highlights"),
    ...roles.map((r) =>
      lmn("article", { class: "card" }, [
        lmn("div", { class: "card-header" }, [
          lmn("h3", null, r.title),
          lmn("span", { class: "period" }, r.period),
        ]),
        lmn(
          "ul",
          null,
          r.bullets.map((b) => lmn("li", null, b)),
        ),
      ]),
    ),
  ]);

  const projects = [
    {
      title: link("https://github.com/gunawanwijaya/apprentice", "gunawanwijaya/apprentice", {
        external: true,
        cls: "inline",
      }),
      meta: "Author | Go & Python (uv)",
      desc: [
        "7-module Applied AI and ML systems monorepo covering ONNX inference, LLM gateway, Hybrid RAG (",
        lmn("code", null, "pgvector"),
        "), bounded MCP agents, and shared OTel LGTM observability.",
      ],
      links: [link("https://github.com/gunawanwijaya/apprentice", "GitHub ->", { external: true, cls: "inline" })],
    },
    {
      title: link("/apic/", `gunawanwijaya/apic (${ctx.apicTag})`, { cls: "inline" }),
      meta: "Author | Go (stdlib only) & WASM",
      desc: [
        "Zero-dependency Swagger 2.0, OpenAPI 3.0-3.2, and WSDL 1.1 / XSD 1.0 compiler targeting canonical OpenAPI ",
        lmn("code", null, "3.2.1"),
        ", single-file Go SDKs, and an offline browser WASM Inspector.",
      ],
      links: [
        link("/apic/", "Overview ->", { cls: "inline" }),
        link("/apic/inspector/", "Launch Inspector ->", { cls: "inline" }),
      ],
    },
    {
      title: link("https://github.com/gunawanwijaya/exert", "gunawanwijaya/exert", {
        external: true,
        cls: "inline",
      }),
      meta: "Author | Rust (#![no_std] Core)",
      desc: [
        "Sans-I/O DAG/FSA rule engine and repo quality-gate runner driven by ",
        lmn("code", null, ".exert.jsonl"),
        " specs, exposing bounded HTTP/MCP telemetry and a self-contained admin UI.",
      ],
      links: [
        link("https://crates.io/crates/exert", "crates.io ->", { external: true, cls: "inline" }),
        link("https://github.com/gunawanwijaya/exert", "GitHub ->", { external: true, cls: "inline" }),
      ],
    },
    {
      title: link("https://github.com/gunawanwijaya/lmnop", "gunawanwijaya/lmnop", {
        external: true,
        cls: "inline",
      }),
      meta: "Author | Zero-Dep ESM (lmn, op, layar, davis)",
      desc: [
        "Zero-VDOM DOM/SSR (",
        lmn("code", null, "lmn"),
        ") and reactive signal (",
        lmn("code", null, "op"),
        ") core powering this site's build-time SSR, paired with spatial tiling (",
        lmn("code", null, "lmnop/layar"),
        ") and columnar data/vis (",
        lmn("code", null, "lmnop/davis"),
        ").",
      ],
      links: [
        link("https://www.npmjs.com/package/lmnop", "npm ->", { external: true, cls: "inline" }),
        link("https://github.com/gunawanwijaya/lmnop", "GitHub ->", { external: true, cls: "inline" }),
      ],
    },
  ];

  const codeSection = lmn("section", { "aria-labelledby": "code-heading" }, [
    lmn("h2", { id: "code-heading" }, "Selected Code"),
    lmn(
      "div",
      { class: "grid-2" },
      projects.map((p) =>
        lmn("article", { class: "card" }, [
          lmn("div", null, [
            lmn("h3", null, [p.title]),
            lmn("div", { class: "meta" }, p.meta),
            lmn("p", null, p.desc),
          ]),
          lmn("div", { class: "card-links" }, p.links),
        ]),
      ),
    ),
  ]);

  const skills = [
    {
      title: "Backend Engineering",
      list: "Go (Golang), Python (uv), Rust, REST APIs, SSE Streaming, OpenAPI/WSDL, Microservices, Concurrency, Automated Code Generation (go:generate)",
    },
    {
      title: "Applied AI & ML Production",
      list: "ONNX Runtime (Go/Python, FP32/INT8), LightGBM, Hybrid RAG (BM25 + pgvector RRF), LLM Gateways, MCP Servers, Bounded Agents, LLM-as-a-Judge Evals, AWS SageMaker, OCR",
    },
    {
      title: "Data & Messaging",
      list: "PostgreSQL (pgvector HNSW, tsvector GIN), MySQL, Redis, S3 / RustFS, Graph/Tree Data Modeling, SQL Indexing & Transactions, Message Queues (NSQ)",
    },
    {
      title: "Observability, Security & Leadership",
      list: "OpenTelemetry (Loki, Tempo, Mimir, Prometheus), Grafana, Docker Compose, GitHub Actions CI, PII Encryption, ISO Handovers, Engineering Management (20 to 30+ engineers)",
    },
  ];

  const skillsSection = lmn("section", { "aria-labelledby": "skills-heading" }, [
    lmn("h2", { id: "skills-heading" }, "Core Competencies"),
    lmn(
      "div",
      { class: "grid-2" },
      skills.map((s) =>
        lmn("div", { class: "skill-row" }, [
          lmn("div", { class: "skill-title" }, s.title),
          lmn("div", { class: "skill-list" }, s.list),
        ]),
      ),
    ),
  ]);

  return renderPage({
    title: "Gunawan Wijaya | Engineering Lead & Principal Backend Engineer (Go)",
    description:
      "Gunawan Wijaya: Engineering Lead and Principal Backend Engineer (Go) focused on Applied AI, zero-skew ML serving, and distributed systems.",
    canonicalUrl: "https://gunawan.wijaya.cc/",
    header,
    main: lmn("main", null, [labSection, casesSection, codeSection, skillsSection]),
    footerLeft: "B.S. in Computer Science, ISTTS Surabaya (2013) | English & Indonesian",
    footerRight: [
      link("https://github.com/gunawanwijaya", "GitHub", { external: true, cls: "inline" }),
      " · Zero trackers. Built with lmnop SSR & self-hosted SIL OFL fonts.",
    ],
  });
}
