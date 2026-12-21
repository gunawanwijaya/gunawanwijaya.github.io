// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { lmn } from "lmnop/lmn/ssr";
import { projectMark, uiIcon } from "../icons.js";
import { link, renderPage } from "../layout.js";

/** @param {{ projects: import("../projects.js").ProjectSpec[] }} ctx */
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
        { external: true, cls: "btn primary", icon: "cv" },
      ),
      link("#oss", "Open Source", { cls: "btn", icon: "code" }),
      link("https://linkedin.com/in/gunawanwijaya", "LinkedIn", {
        external: true,
        cls: "btn",
        icon: "linkedin",
      }),
      lmn(
        "a",
        {
          class: "btn",
          href: "#contact",
          "data-email-user": "gunawan",
          "data-email-host": "wijaya.cc",
        },
        [uiIcon("mail"), lmn("span", null, "Email")],
      ),
      link("https://wa.me/6281703020777", "WhatsApp", {
        external: true,
        cls: "btn",
        icon: "whatsapp",
      }),
    ]),
  ]);

  const featured = ctx.projects.filter((p) => p.featured);

  const ossSection = lmn("section", { id: "oss", "aria-labelledby": "oss-heading" }, [
    lmn("h2", { id: "oss-heading" }, "Open Source"),
    lmn(
      "div",
      { class: "grid-2" },
      featured.map((p) =>
        lmn("article", { class: "card" }, [
          lmn("div", null, [
            lmn("div", { class: "card-header" }, [
              lmn("h3", { class: "oss-title" }, [
                projectMark(p.mark),
                link("/" + p.slug + "/", p.title, { cls: "inline" }),
              ]),
              p.stackPill ? lmn("span", { class: "stack-pill" }, p.stackPill) : "",
            ]),
            lmn("p", null, p.cardDesc || p.summary),
          ]),
          lmn(
            "div",
            { class: "card-links" },
            (p.cardLinks || []).map((cl) =>
              link(cl.href, cl.label, { external: cl.external, cls: "inline" }),
            ),
          ),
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

  const skillsSection = lmn("section", { id: "skills", "aria-labelledby": "skills-heading" }, [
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

  const roles = [
    {
      featured: true,
      badge: "Current Focus · Applied AI",
      title: [
        link("/apprentice/", "Applied AI & Go Systems Lab", { cls: "inline" }),
        " | Independent Principal Systems",
      ],
      period: "2023 - Present",
      bullets: [
        [
          lmn("strong", null, "Zero-Skew ONNX & Pure-Go ML Serving (Modules 01 to 04): "),
          "Built 4 production-oriented ML services pairing isolated Python (",
          lmn("code", null, "uv"),
          ") training with deterministic Go serving—LightGBM + CQR ETA intervals on 95,992 Olist orders, pure-Go PII/BM25/CRF NER, WordPiece FP32/INT8 Transformers, and FFmpeg/",
          lmn("code", null, "errgroup"),
          " multimodal pipelines governed by SHA-256 ",
          lmn("code", null, "feature_contract.json"),
          " parity gates.",
        ],
        [
          lmn("strong", null, "LLM Gateway, Hybrid RAG & Bounded MCP Agents (Modules 05 to 07): "),
          "Engineered a pure-Go SSE LLM gateway (64us cache hits, Groq-to-Gemini failover, USD spend ledgers), multi-tenant BM25 + ",
          lmn("code", null, "pgvector"),
          " Hybrid RAG (Recall@5 0.9926 with abstention and citation checks), and a Streamable HTTP MCP server with bounded ReAct loops and CoT binary judge calibration (Cohen's kappa 0.92).",
        ],
        [
          lmn("strong", null, "Unified Observability & Tooling: "),
          "Instrumented all 7 services via shared Go OpenTelemetry traces, histograms, and JSON logs into ",
          lmn("code", null, "pgvector:pg19"),
          ", RustFS, and Grafana LGTM (8 dashboards). ",
          link("/apprentice/", "Explore all 7 modules ->", { cls: "inline" }),
        ],
      ],
      tags: ["Go + ONNX", "LLM Gateway", "Hybrid RAG (pgvector)", "MCP & Evals", "OpenTelemetry LGTM"],
    },
    {
      title: [
        link("https://www.onebrick.io/", "Brick", { external: true, cls: "inline" }),
        " | Group Engineering Manager",
      ],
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
      title: [
        link("https://koinworks.com/", "KoinWorks", { external: true, cls: "inline" }),
        " | Engineering Manager",
      ],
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
      title: [
        link("https://www.tokopedia.com/", "Tokopedia", { external: true, cls: "inline" }),
        " | Senior Software Engineer (Fulfillment & Logistics)",
      ],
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
      title: "Pomona | Software Engineer",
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

  const experienceSection = lmn("section", { id: "experience", "aria-labelledby": "experience-heading" }, [
    lmn("h2", { id: "experience-heading" }, "Experience & Architecture"),
    ...roles.map((r) => {
      const children = [];
      if (r.badge) {
        children.push(lmn("div", { class: "focus-row" }, [lmn("span", { class: "stack-pill" }, r.badge)]));
      }
      children.push(
        lmn("div", { class: "card-header" }, [
          lmn("h3", null, r.title),
          lmn("span", { class: "period" }, r.period),
        ]),
      );
      children.push(
        lmn(
          "ul",
          null,
          r.bullets.map((b) => lmn("li", null, b)),
        ),
      );
      if (r.tags) {
        children.push(
          lmn(
            "div",
            { class: "tag-row" },
            r.tags.map((t) => lmn("span", { class: "tag" }, t)),
          ),
        );
      }
      return lmn("article", { class: r.featured ? "card card-featured" : "card" }, children);
    }),
  ]);

  return renderPage({
    title: "Gunawan Wijaya | Engineering Lead & Principal Backend Engineer (Go)",
    description:
      "Gunawan Wijaya: Engineering Lead and Principal Backend Engineer (Go) focused on Applied AI, zero-skew ML serving, and distributed systems.",
    canonicalUrl: "https://gunawan.wijaya.cc/",
    header,
    main: lmn("main", null, [ossSection, skillsSection, experienceSection]),
    footerLeft: "B.S. in Computer Science, ISTTS Surabaya (2013) | English & Indonesian",
    footerRight: [
      link("https://github.com/gunawanwijaya", "GitHub", { external: true, cls: "inline" }),
      " · Zero trackers. Built with lmnop SSR & self-hosted SIL OFL fonts.",
    ],
  });
}
