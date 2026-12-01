# Shape

Zero-dependency declarative layout engine and sandboxed API contract workbench.

**Live demo:** [https://gunawan.wijaya.cc/shape/](https://gunawan.wijaya.cc/shape/)

## Philosophy: A Contract Sandbox, Not a Postman Replacement

Tools like Postman, Bruno, Insomnia, and `curl` are built to talk to **live servers**—managing staging secrets, firing real network mutations, and debugging runtime backend behavior.

**Shape solves a different problem: interrogating the contract itself.**

An API specification is a formal agreement, yet most teams only experience it as passive, read-only documentation or discover its ambiguities after writing client code against a live server. Shape turns that contract into an interactive, zero-side-effect local sandbox:

| | HTTP Clients (Postman, Bruno, `curl`) | Shape (Contract Sandbox) |
| :--- | :--- | :--- |
| **Target** | Live servers & staging environments | The API contract itself (OpenAPI / JSON Schema) |
| **Requires** | Running backend, VPN/CORS, real credentials | Only a spec URL or local `.json` / `.yaml` file |
| **Side Effects** | Real writes, rate limits, stateful mutations | Zero—everything is evaluated locally in the browser |
| **Error States** | Hard to reproduce (`401`, `404`, `429`, `500`) | Switch between any declared exclusive outcome on demand |
| **Webhooks** | Requires tunnels (`ngrok`) and callback servers | First-class synthetic webhook composer & echo |

When you click **Send Over Local Wire**, Shape does not hit a remote host. Instead, it evaluates your headers, path/query bindings, and payload directly against the contract's schema graph—catching missing required fields, type mismatches, invalid enums, and undeclared properties—then stages your chosen valid response in a local Service Worker (`__wire/`) so the full HTTP exchange still appears natively in your browser's DevTools Network panel.

## Core Design Ideas

* **Contract as a Flat Schema Arena** — Contracts (OpenAPI 3.x / Swagger 2.0 in JSON or YAML 1.2) are parsed off the main thread in a Web Worker into a normalized, index-addressed graph of endpoints, operations, webhooks, auth schemes, and schema nodes. Fetched specs are cached in OPFS for instant reloads.
* **Declarative `.shape.json` Formations** — The workspace layout is data, not hardcoded JSX. Single views, paired panes, and recursively nested `split-tree` layouts with persisted drag/keyboard resizers are defined in JSON and can be edited live in the Options drawer.
* **Zero Runtime Dependencies & Micro-Modularity** — Built on native ES2022 modules (~32 KB UI, ~18 KB Worker, ~22 KB CSS minified), a custom idempotent `mount()` + `signal()` core, native `<template>` cloning, Popover API, CSS layers, and progressive `base-select` styling. Every source module is kept compact (~60–200 LOC) with strict CSP compliance.
* **Self-Contained & Portable** — Ships with its own PWA manifest, SVG icon, Service Worker, MIT license, and standalone `Makefile` with zero parent-directory coupling.

## Quick Links & URL Parameters

You can load any formation or CORS-enabled OpenAPI JSON/YAML spec via `?src=` and `?formation=`:

* Default bundled OpenAPI workbench: [https://gunawan.wijaya.cc/shape/](https://gunawan.wijaya.cc/shape/)
* Load Swagger Petstore v3 (YAML) directly: [https://gunawan.wijaya.cc/shape/?src=https://petstore3.swagger.io/api/v3/openapi.yaml](https://gunawan.wijaya.cc/shape/?src=https://petstore3.swagger.io/api/v3/openapi.yaml)
* Explicit formation + source preset: [https://gunawan.wijaya.cc/shape/?formation=./presets/openapi.shape.json&src=./presets/sample-openapi.json](https://gunawan.wijaya.cc/shape/?formation=./presets/openapi.shape.json&src=./presets/sample-openapi.json)

## Local Development

No `npm install` or `node_modules` required. The `Makefile` uses a system `esbuild` if installed, or downloads the latest standalone binary into `.bin/esbuild` automatically.

```bash
# Build index.html + minified dist/* bundles and start local server
make -C shape serve
# → http://localhost:8080/shape/

# Other targets (run from repo root with -C shape, or inside ./shape)
make -C shape build      # Build index.html and dist/*.min.{js,css}
make -C shape watch      # Rebuild continuously on file changes
make -C shape clean      # Remove dist/
make -C shape distclean  # Remove dist/ and .bin/
```

## Structure

```text
shape/
├── boot.js                # Pre-paint theme/density bootstrap
├── shape.js               # Shell signals, layout tree builder, source loader
├── shape.css              # Layered stylesheet entrypoint
├── sw.js                  # Offline shell cache + __wire/ network interceptor
├── Makefile               # HTML stitching + standalone esbuild pipeline
├── html/                  # Shell and template partials (icons, explorer, wire)
├── presets/               # Default .shape.json formation and sample OpenAPI spec
├── styles/                # Modular CSS layers (tokens, shell, panes, controls, data, overlays)
└── src/
    ├── core/              # mount(), signal(), SVG icon helper
    ├── ingesters/         # OpenAPI/schema arena lowering and semantic color maps
    ├── wire/              # Synthetic wire evaluation and schema validator
    ├── worker/            # Streaming fetch, OPFS cache, YAML loader, node hydration
    └── ui/                # Virtual tree, explorer, composer, outcomes, resizer, toasts
```

## License

MIT © 2026 Gunawan Wijaya. See [`LICENSE`](./LICENSE).
