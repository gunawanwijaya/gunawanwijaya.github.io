// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DIST = path.join(process.cwd(), "dist");

const productPages = [
  "apic/index.html",
  "apprentice/index.html",
  "exert/index.html",
  "lmnop/index.html",
  "lmnop/layar/index.html",
  "lmnop/davis/index.html",
];

const iconAssets = [
  "assets/apic.svg",
  "assets/apprentice.svg",
  "assets/exert.svg",
  "assets/lmnop.svg",
  "assets/layar.svg",
  "assets/davis.svg",
];

const ogImages = [
  "og/home.png",
  "og/apprentice.png",
  "og/apic.png",
  "og/exert.png",
  "og/lmnop.png",
  "og/layar.png",
  "og/davis.png",
];

const requiredFiles = [
  ".nojekyll",
  "CNAME",
  "robots.txt",
  "sitemap.xml",
  "favicon.svg",
  "index.html",
  "index.css",
  "index-boot.js",
  "index.js",
  ...productPages,
  ...iconAssets,
  ...ogImages,
  "apic/inspector/index.html",
  "apic/inspector/apic.wasm",
  "exert/exert.wasm",
  "exert/demos.json",
  "shape/index.html",
  "shape/redirect.js",
  "shape/sw.js",
  "fonts/InterVariable.woff2",
  "fonts/InterVariable-Italic.woff2",
  "fonts/OFL-Inter.txt",
  "fonts/CascadiaCode.woff2",
  "fonts/CascadiaCodeItalic.woff2",
  "fonts/OFL-CascadiaCode.txt",
  "fonts/Newsreader-Var.woff2",
  "fonts/Newsreader-Italic-Var.woff2",
  "fonts/OFL-Newsreader.txt",
];

for (const rel of requiredFiles) {
  const full = path.join(DIST, rel);
  assert.ok(fs.existsSync(full), "Missing build output: dist/" + rel);
  if (rel !== ".nojekyll") {
    assert.ok(fs.statSync(full).size > 0, "Empty build output: dist/" + rel);
  }
}

const css = fs.readFileSync(path.join(DIST, "index.css"), "utf8");
assert.ok(css.includes("@scope (main article) to (.demo-stage)"), "index.css missing donut @scope for article");
assert.ok(css.includes("mask: var(--icon-ext)"), "index.css missing CSS mask external icon");

for (const rel of ["index.html", ...productPages]) {
  const html = fs.readFileSync(path.join(DIST, rel), "utf8");
  assert.ok(html.startsWith("<!DOCTYPE html>"), rel + " missing doctype");
  assert.ok(!html.includes("<style"), rel + " must not contain inline <style> tags");
  assert.ok(!html.includes("\\vert"), rel + " contains corrupted LaTeX sequence");
  assert.ok(!html.includes('class="inline"'), rel + " still has legacy class=inline");
  assert.ok(!html.includes('class="card"'), rel + " still has legacy class=card");
  assert.ok(!html.includes('class="btn'), rel + " still has legacy class=btn");
  assert.ok(!html.includes('class="container"'), rel + " still has legacy class=container");
  assert.ok(!html.includes(">GitHub -></a>"), rel + " has duplicate -> on external GitHub link");
  assert.ok(!html.includes("mailto:"), rel + " must not contain raw mailto: links");
  assert.ok(!html.includes("fonts.googleapis.com"), rel + " must not reference Google Fonts CDN");
  assert.ok(!html.includes("og-image.png"), rel + " must not reference removed og-image.png");
  assert.ok(html.includes('property="og:image" content="https://gunawan.wijaya.cc/og/'), rel + " missing og:image");
  assert.ok(html.includes('property="og:image:width" content="1200"'), rel + " missing og:image:width");
  assert.ok(html.includes('property="og:image:height" content="630"'), rel + " missing og:image:height");
  assert.ok(html.includes('name="twitter:card" content="summary_large_image"'), rel + " missing twitter:card");
  assert.ok(html.includes('name="twitter:image" content="https://gunawan.wijaya.cc/og/'), rel + " missing twitter:image");
  assert.ok(!html.includes("./shape/"), rel + " still links to retired ./shape/");
}

for (const rel of productPages) {
  const html = fs.readFileSync(path.join(DIST, rel), "utf8");
  assert.ok(!html.includes('id="favicon"'), rel + " must omit id=favicon so index.js preserves canonical mark");
}

const homeHtml = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
assert.ok(homeHtml.includes('id="oss"'), "index.html missing #oss section");
assert.ok(homeHtml.includes('<dl class="grid">'), "index.html missing semantic #skills <dl>");
assert.ok(homeHtml.includes('<article class="featured">'), "index.html missing featured experience article");
assert.ok(!homeHtml.includes("Author |"), "index.html should not contain Author | subtitle");
assert.ok(homeHtml.includes('href="https://www.onebrick.io/"'), "index.html missing Brick link");
assert.ok(homeHtml.includes('href="https://koinworks.com/"'), "index.html missing KoinWorks link");
assert.ok(homeHtml.includes('href="https://www.tokopedia.com/"'), "index.html missing Tokopedia link");
assert.ok(!homeHtml.includes("pomona.id"), "index.html must not link dead pomona.id");
assert.ok(!homeHtml.includes("github.com/brick-io/brock"), "index.html must not link 404 brick-io/brock");
for (const href of ["#oss", "/apprentice/", "/apic/", "/apic/inspector/", "/exert/", "/lmnop/", "/lmnop/layar/", "/lmnop/davis/"]) {
  assert.ok(homeHtml.includes('href="' + href + '"'), "index.html missing link to " + href);
}

const apprenticeHtml = fs.readFileSync(path.join(DIST, "apprentice/index.html"), "utf8");
assert.ok(apprenticeHtml.includes("<details"), "apprentice/index.html missing <details> module rows");
for (const dir of [
  "01-delivery-sla-breach",
  "02-classic-nlp",
  "03-transformer-onnx",
  "04-multimodal-ai",
  "05-llm-gateway",
  "06-production-rag",
  "07-agents-mcp-evals",
  "infra",
]) {
  assert.ok(apprenticeHtml.includes(dir), "apprentice/index.html missing module " + dir);
}

const apicResolved = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/apic/resolved.json"), "utf8"));
const exertResolved = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/exert/resolved.json"), "utf8"));
const exertHtml = fs.readFileSync(path.join(DIST, "exert/index.html"), "utf8");
assert.ok(exertHtml.includes(exertResolved.tag), "exert/index.html missing release tag " + exertResolved.tag);
const apicResolvedHtml = fs.readFileSync(path.join(DIST, "apic/index.html"), "utf8");
assert.ok(apicResolvedHtml.includes(apicResolved.tag), "apic/index.html missing release tag " + apicResolved.tag);

/** @param {string} p */
const sha256Of = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");

const demosManifest = JSON.parse(fs.readFileSync(path.join(DIST, "exert/demos.json"), "utf8"));
assert.ok(Array.isArray(demosManifest.demos) && demosManifest.demos.length > 0, "exert/demos.json has no demos");
assert.equal(
  sha256Of(path.join(DIST, "exert/exert.wasm")),
  String(demosManifest.wasm_sha256).toLowerCase(),
  "dist/exert/exert.wasm SHA-256 does not match demos.json",
);

let manifestFileCount = 0;
for (const demo of demosManifest.demos) {
  assert.ok(!/blackjack/i.test(demo.slug), "Disallowed demo slug in demos.json: " + demo.slug);
  const demoHref = 'href="/exert/' + demo.slug + '/"';
  assert.ok(homeHtml.includes(demoHref), "index.html missing link to /exert/" + demo.slug + "/");
  assert.ok(exertHtml.includes(demoHref), "exert/index.html missing link to /exert/" + demo.slug + "/");

  for (const f of demo.files) {
    const full = path.join(DIST, "exert", f.path);
    assert.ok(fs.existsSync(full), "Missing staged demo file: dist/exert/" + f.path);
    assert.equal(fs.statSync(full).size, f.bytes, "Byte size mismatch for dist/exert/" + f.path);
    assert.equal(sha256Of(full), String(f.sha256).toLowerCase(), "SHA-256 mismatch for dist/exert/" + f.path);
    manifestFileCount += 1;
  }

  const demoIndexRel = "exert/" + demo.slug + "/index.html";
  const demoHtml = fs.readFileSync(path.join(DIST, demoIndexRel), "utf8");
  assert.ok(demoHtml.includes("Content-Security-Policy"), demoIndexRel + " missing CSP meta");
  assert.ok(demoHtml.includes("exert.wasm"), demoIndexRel + " missing exert.wasm reference");
  assert.ok(!/blackjack/i.test(demoHtml), demoIndexRel + " references disallowed blackjack");
  if (demo.has_worker) {
    const wk = path.join(DIST, "exert", demo.slug, "dealer.worker.js");
    assert.ok(fs.existsSync(wk) && fs.statSync(wk).size > 0, "Missing worker for " + demo.slug);
  }
}

assert.ok(!/blackjack/i.test(homeHtml), "index.html must not reference blackjack");
assert.ok(!/blackjack/i.test(exertHtml), "exert/index.html must not reference blackjack");
for (const entry of fs.globSync("**/*", { cwd: DIST })) {
  assert.ok(!/blackjack/i.test(entry), "Disallowed blackjack artifact in dist/: " + entry);
}
assert.ok(exertHtml.includes("<figcaption>"), "exert/index.html missing semantic <figcaption>");
assert.ok(exertHtml.includes(".exert.jsonl"), "exert/index.html missing .exert.jsonl spec example");

const apicHtml = fs.readFileSync(path.join(DIST, "apic/index.html"), "utf8");
assert.ok(apicHtml.includes('href="/apic/inspector/"'), "apic/index.html missing Inspector CTA");

const inspectorHtml = fs.readFileSync(path.join(DIST, "apic/inspector/index.html"), "utf8");
assert.ok(inspectorHtml.includes("Content-Security-Policy"), "inspector missing CSP meta");
assert.ok(inspectorHtml.includes("apic.wasm"), "inspector missing apic.wasm reference");

const shapeHtml = fs.readFileSync(path.join(DIST, "shape/index.html"), "utf8");
assert.ok(shapeHtml.includes("0; url=/apic/inspector/"), "shape/index.html missing meta refresh");
assert.ok(shapeHtml.includes("https://gunawan.wijaya.cc/apic/inspector/"), "shape/index.html missing canonical");

const shapeSw = fs.readFileSync(path.join(DIST, "shape/sw.js"), "utf8");
assert.ok(shapeSw.includes("unregister()"), "shape/sw.js must unregister legacy worker");

for (const ogRel of ogImages) {
  const buf = fs.readFileSync(path.join(DIST, ogRel));
  assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", ogRel + " invalid PNG signature");
  assert.equal(buf.readUInt32BE(16), 1200, ogRel + " PNG width must be 1200");
  assert.equal(buf.readUInt32BE(20), 630, ogRel + " PNG height must be 630");
}

const robotsTxt = fs.readFileSync(path.join(DIST, "robots.txt"), "utf8");
assert.ok(robotsTxt.includes("Sitemap: https://gunawan.wijaya.cc/sitemap.xml"), "robots.txt missing Sitemap");

const sitemapXml = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
for (const locPath of ["/", "/apprentice/", "/apic/", "/apic/inspector/", "/exert/", "/lmnop/", "/lmnop/layar/", "/lmnop/davis/"]) {
  assert.ok(sitemapXml.includes("<loc>https://gunawan.wijaya.cc" + locPath + "</loc>"), "sitemap.xml missing " + locPath);
}
for (const demo of demosManifest.demos) {
  assert.ok(sitemapXml.includes("<loc>https://gunawan.wijaya.cc/exert/" + demo.slug + "/</loc>"), "sitemap.xml missing demo " + demo.slug);
}
assert.ok(!sitemapXml.includes("/shape/"), "sitemap.xml must not list retired /shape/");
assert.ok(!/blackjack/i.test(sitemapXml), "sitemap.xml must not list disallowed blackjack");

console.log("[verify] OK (" + (requiredFiles.length + manifestFileCount) + " artifacts & invariants passed)");
