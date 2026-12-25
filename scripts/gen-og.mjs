// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { lmn } from "lmnop/lmn/ssr";
import { projectMark } from "../src/icons.js";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "static", "og");
const CSS_PATH = path.join(ROOT, "static", "index.css");

function resolveFontsDir() {
  const distFonts = path.join(ROOT, "dist", "fonts");
  if (fs.existsSync(path.join(distFonts, "InterVariable.woff2"))) return distFonts;
  const cacheFontsRoot = path.join(ROOT, ".cache", "fonts");
  if (fs.existsSync(cacheFontsRoot)) {
    for (const entry of fs.readdirSync(cacheFontsRoot)) {
      const candidate = path.join(cacheFontsRoot, entry);
      if (fs.existsSync(path.join(candidate, "InterVariable.woff2"))) return candidate;
    }
  }
  throw new Error("Self-hosted fonts not found; run npm run fetch first.");
}

function findChrome() {
  for (const bin of ["google-chrome", "chromium", "chromium-browser", "microsoft-edge"]) {
    try {
      const found = execFileSync("which", [bin], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      if (found) return found;
    } catch {}
  }
  throw new Error("No Chromium/Chrome/Edge binary found on PATH");
}

function pixelHeartMark() {
  return lmn("svg", { viewBox: "0 0 6 6", class: "og-heart", "aria-hidden": "true" }, [
    lmn("rect", { width: "6", height: "6", fill: "#141922" }),
    lmn("g", { transform: "translate(0.5, 0.5)", "shape-rendering": "crispEdges", fill: "#f06565" }, [
      lmn("rect", { x: "1", y: "0", width: "1", height: "1" }),
      lmn("rect", { x: "3", y: "0", width: "1", height: "1" }),
      lmn("rect", { x: "0", y: "1", width: "1", height: "2" }),
      lmn("rect", { x: "2", y: "1", width: "1", height: "1" }),
      lmn("rect", { x: "4", y: "1", width: "1", height: "2" }),
      lmn("rect", { x: "1", y: "3", width: "1", height: "1" }),
      lmn("rect", { x: "3", y: "3", width: "1", height: "1" }),
      lmn("rect", { x: "2", y: "4", width: "1", height: "1" }),
    ]),
  ]);
}

/**
 * Evergreen OG preview card definitions (omit patch tags so PNGs stay valid across releases).
 * @type {Array<{
 *   id: string,
 *   mark: "home" | "apprentice" | "apic" | "exert" | "lmnop" | "layar" | "davis",
 *   kicker: string,
 *   badge: string,
 *   title: string,
 *   subtitle: string,
 *   pills: string[],
 *   footerLeft: string,
 *   footerRight: string,
 * }>}
 */
const CARDS = [
  {
    id: "home",
    mark: "home",
    kicker: "gunawan.wijaya.cc",
    badge: "10+ Years · Go · Applied AI",
    title: "Gunawan Wijaya",
    subtitle: "Engineering Lead & Principal Backend Engineer (Go) building high-throughput platforms, developer tooling & Applied AI systems",
    pills: ["Tokopedia", "KoinWorks", "Brick", "ONNX · RAG · MCP"],
    footerLeft: "apprentice · apic · exert · lmnop",
    footerRight: "Central Jakarta · Open to Relocation",
  },
  {
    id: "apprentice",
    mark: "apprentice",
    kicker: "gunawan.wijaya.cc / apprentice",
    badge: "Go · Python · OpenTelemetry",
    title: "apprentice",
    subtitle: "Applied AI & zero-skew ML serving lab pairing Python (uv) training with pure-Go control planes",
    pills: ["7 Modules + Infra", "ONNX FP32/INT8", "SSE LLM Gateway", "Hybrid RAG · MCP"],
    footerLeft: "Go · Python · pgvector · Grafana LGTM",
    footerRight: "MIT License",
  },
  {
    id: "apic",
    mark: "apic",
    kicker: "gunawan.wijaya.cc / apic",
    badge: "Go stdlib · WASM Inspector",
    title: "apic",
    subtitle: "Zero-dependency OpenAPI 3.2.1 & WSDL 1.1 compiler, single-file Go SDK generator & offline WASM Inspector",
    pills: ["Pure Go stdlib", "OpenAPI 3.2.1", "WSDL 1.1 / XSD", "Offline WASM"],
    footerLeft: "/apic/inspector/ · SHA-256 Hash-Pinned CSP",
    footerRight: "MIT License",
  },
  {
    id: "exert",
    mark: "exert",
    kicker: "gunawan.wijaya.cc / exert",
    badge: "Rust #![no_std] · WASM",
    title: "exert",
    subtitle: "Deterministic DAG rule engine, two-phase FSA orchestrator, OTLP tee & MCP gateway in Rust",
    pills: ["Rust #![no_std]", ".exert.jsonl", "OTLP Tee & /mcp", "Live WASM Demos"],
    footerLeft: "/exert/crm/ · /exert/rummy/",
    footerRight: "MIT License",
  },
  {
    id: "lmnop",
    mark: "lmnop",
    kicker: "gunawan.wijaya.cc / lmnop",
    badge: "ESM · Zero Dependencies",
    title: "lmnop",
    subtitle: "Zero-dependency, zero-VDOM ESM web stack: DOM/SSR (lmn), signals (op), tiling (layar) & vis (davis)",
    pills: ["Zero Dependencies", "1-Pass SSR", "Scoped Signals", "Tree-Shakeable ESM"],
    footerLeft: "Powers gunawan.wijaya.cc, /apic/inspector/ & /exert/",
    footerRight: "MIT License",
  },
  {
    id: "layar",
    mark: "layar",
    kicker: "gunawan.wijaya.cc / lmnop / layar",
    badge: "lmnop Subpath · Zero DOM Solver",
    title: "lmnop/layar",
    subtitle: "Zero-dependency spatial tiling stage (lay) and headless constraint layout solver (ar) for worker-safe split layouts",
    pills: ["Headless Solver", "Worker & Node Safe", "CSP-Safe CSS", "JSON Snapshots"],
    footerLeft: "Subpath of lmnop · Live in /exert/crm/ & /exert/rummy/",
    footerRight: "MIT License",
  },
  {
    id: "davis",
    mark: "davis",
    kicker: "gunawan.wijaya.cc / lmnop / davis",
    badge: "lmnop Subpath · SVG & Canvas",
    title: "lmnop/davis",
    subtitle: "Zero-dependency streaming columnar data engine (da) and SVG/Canvas visualization kit (vis)",
    pills: ["TypedArray Frames", "Ring Buffers", "SVG & Canvas", "DAG / Geo Renderers"],
    footerLeft: "Subpath of lmnop · Live vis/graph in /exert/crm/",
    footerRight: "MIT License",
  },
];

/** @param {typeof CARDS[number]} card */
function renderCardHtml(card) {
  const iconEl = card.mark === "home" ? pixelHeartMark() : projectMark(card.mark);
  const cardCss = [
    "html, body { width: 1200px !important; min-width: 1200px !important; max-width: none !important; height: 630px !important; min-height: 630px !important; max-height: 630px !important; display: block !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; background: #0c0f14 !important; color: #e6ebf2 !important; font-family: var(--font-sans) !important; }",
    ".og-frame { width: 1200px; height: 630px; padding: 54px 64px; display: flex; flex-direction: column; justify-content: space-between; background: radial-gradient(880px 420px at 94% 0%, rgba(96, 165, 250, 0.16), transparent 62%), #0c0f14; border: 1px solid #252e3d; position: relative; }",
    ".og-top { display: flex; align-items: center; justify-content: space-between; gap: 20px; width: 100%; }",
    ".og-brand { display: inline-flex; align-items: center; gap: 14px; font-family: var(--font-mono); font-size: 20px; font-weight: 500; color: #9aa6b8; letter-spacing: -0.01em; }",
    ".og-brand svg { width: 32px; height: 32px; border-radius: 6px; flex: none; }",
    ".og-badge { font-family: var(--font-mono); font-size: 16px; color: #93c5fd; background: rgba(96, 165, 250, 0.12); border: 1px solid rgba(96, 165, 250, 0.32); padding: 7px 15px; border-radius: 999px; white-space: nowrap; }",
    ".og-body { display: flex; flex-direction: column; gap: 20px; margin: 8px 0; width: 100%; }",
    ".og-title-row { display: flex; align-items: center; gap: 22px; }",
    ".og-mark { width: 64px; height: 64px; padding: 10px; border-radius: 14px; background: #141922; border: 1px solid #252e3d; display: flex; align-items: center; justify-content: center; flex: none; }",
    ".og-mark svg { width: 44px; height: 44px; display: block; }",
    ".og-title { font-family: var(--font-serif); font-size: 68px; font-weight: 600; line-height: 1.04; letter-spacing: -0.025em; color: #f8fafc; }",
    ".og-sub { font-size: 28px; line-height: 1.36; color: #cbd5e1; max-width: 980px; font-weight: 400; text-wrap: balance; }",
    ".og-pills { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 4px; }",
    ".og-pill { font-family: var(--font-mono); font-size: 17px; color: #e6ebf2; background: #141922; border: 1px solid #2b3648; padding: 8px 16px; border-radius: 8px; }",
    ".og-foot { display: flex; align-items: center; justify-content: space-between; gap: 24px; width: 100%; padding-top: 22px; border-top: 1px solid #252e3d; font-family: var(--font-mono); font-size: 17px; color: #9aa6b8; }",
    ".og-foot strong { color: #e6ebf2; font-weight: 500; }",
  ].join("\n");

  const doc = lmn("html", { lang: "en", "data-theme": "dark" }, [
    lmn("head", null, [
      lmn("meta", { charset: "utf-8" }),
      lmn("link", { rel: "stylesheet", href: "/index.css" }),
      lmn("style", null, cardCss),
    ]),
    lmn("body", null, [
      lmn("div", { class: "og-frame" }, [
        lmn("div", { class: "og-top" }, [
          lmn("div", { class: "og-brand" }, [pixelHeartMark(), lmn("span", null, card.kicker)]),
          lmn("div", { class: "og-badge" }, card.badge),
        ]),
        lmn("div", { class: "og-body" }, [
          lmn("div", { class: "og-title-row" }, [
            card.mark === "home" ? "" : lmn("div", { class: "og-mark" }, [iconEl]),
            lmn("h1", { class: "og-title" }, card.title),
          ]),
          lmn("p", { class: "og-sub" }, card.subtitle),
          lmn(
            "div",
            { class: "og-pills" },
            card.pills.map((p) => lmn("span", { class: "og-pill" }, p)),
          ),
        ]),
        lmn("div", { class: "og-foot" }, [
          lmn("strong", null, card.footerLeft),
          lmn("span", null, card.footerRight),
        ]),
      ]),
    ]),
  ]);
  return "<!DOCTYPE html>\n" + String(doc) + "\n";
}

/** @param {Buffer} buf @param {string} label */
function assertPng1200x630(buf, label) {
  assert.ok(buf.length > 1000, label + " PNG unexpectedly small");
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", label + " invalid PNG magic");
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  assert.equal(w, 1200, label + " width must be 1200, got " + w);
  assert.equal(h, 630, label + " height must be 630, got " + h);
}

const fontsDir = resolveFontsDir();
const chromeBin = findChrome();
const cssText = fs.readFileSync(CSS_PATH, "utf8");
const cardMap = new Map(CARDS.map((c) => ["/card/" + c.id, renderCardHtml(c)]));

const server = http.createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];
  if (urlPath === "/index.css") {
    res.writeHead(200, { "Content-Type": "text/css; charset=utf-8" });
    res.end(cssText);
    return;
  }
  if (urlPath.startsWith("/fonts/")) {
    const fname = path.basename(urlPath);
    const full = path.join(fontsDir, fname);
    if (fs.existsSync(full)) {
      res.writeHead(200, { "Content-Type": "font/woff2" });
      res.end(fs.readFileSync(full));
      return;
    }
  }
  const html = cardMap.get(urlPath);
  if (html) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }
  res.writeHead(404);
  res.end("not found");
});

await new Promise((resolve) => {
  server.listen(0, "127.0.0.1", () => resolve(undefined));
});
const addr = server.address();
assert.ok(addr && typeof addr === "object", "failed to bind ephemeral port");
const httpPort = addr.port;

const cdpPort = 9341;
const proc = spawn(
  chromeBin,
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--hide-scrollbars",
    "--window-size=1200,630",
    "--remote-debugging-port=" + cdpPort,
    "about:blank",
  ],
  { stdio: "ignore" },
);

async function waitForWs() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch("http://127.0.0.1:" + cdpPort + "/json/list");
      const pages = /** @type {Array<{ type?: string, webSocketDebuggerUrl?: string }>} */ (
        await res.json()
      );
      const page = pages.find((p) => p.type === "page" && p.webSocketDebuggerUrl);
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Timed out waiting for headless Chromium CDP target");
}

try {
  const wsUrl = await waitForWs();
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", () => resolve(undefined), { once: true });
    ws.addEventListener("error", (ev) => reject(ev), { once: true });
  });

  let seq = 0;
  /** @type {Map<number, { resolve: (v: any) => void, reject: (e: Error) => void }>} */
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const pair = pending.get(msg.id);
      pending.delete(msg.id);
      if (!pair) return;
      if (msg.error) pair.reject(new Error(msg.error.message));
      else pair.resolve(msg.result);
    }
  });

  /**
   * @param {string} method
   * @param {Record<string, unknown>} [params]
   * @returns {Promise<any>}
   */
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: "dark" }],
  });
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1200,
    height: 630,
    deviceScaleFactor: 1,
    mobile: false,
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const card of CARDS) {
    await send("Page.navigate", { url: "http://127.0.0.1:" + httpPort + "/card/" + card.id });
    await new Promise((r) => setTimeout(r, 250));
    const geom = await send("Runtime.evaluate", {
      expression:
        "document.fonts.ready.then(() => { const b = document.body.getBoundingClientRect(); const f = document.querySelector('.og-frame')?.getBoundingClientRect(); const s = document.querySelector('.og-sub'); const lh = s ? parseFloat(getComputedStyle(s).lineHeight) : 0; const subLines = s && lh > 0 ? Math.round(s.getBoundingClientRect().height / lh) : 0; return { bw: Math.round(b.width), bh: Math.round(b.height), fw: Math.round(f?.width ?? 0), fh: Math.round(f?.height ?? 0), subLines }; })",
      awaitPromise: true,
      returnByValue: true,
    });
    assert.deepEqual(
      geom.result.value,
      { bw: 1200, bh: 630, fw: 1200, fh: 630, subLines: 2 },
      card.id + " geometry/subtitle line count mismatch: " + JSON.stringify(geom.result.value),
    );
    const shot = await send("Page.captureScreenshot", {
      format: "png",
      clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 },
    });
    const buf = Buffer.from(shot.data, "base64");
    assertPng1200x630(buf, card.id);
    const outPath = path.join(OUT_DIR, card.id + ".png");
    fs.writeFileSync(outPath, buf);
    console.log("[og] static/og/" + card.id + ".png (" + buf.length + " B, 1200x630)");
  }
  ws.close();
} finally {
  proc.kill();
  server.close();
}
