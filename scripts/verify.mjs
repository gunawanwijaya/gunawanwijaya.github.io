// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const DIST = path.join(process.cwd(), "dist");

const requiredFiles = [
  ".nojekyll",
  "CNAME",
  "favicon.svg",
  "index.html",
  "index.css",
  "index-boot.js",
  "index.js",
  "apic/index.html",
  "apic/favicon.svg",
  "apic/inspector/index.html",
  "apic/inspector/apic.wasm",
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
  assert.ok(fs.existsSync(full), `Missing build output: dist/${rel}`);
  if (rel !== ".nojekyll") {
    assert.ok(fs.statSync(full).size > 0, `Empty build output: dist/${rel}`);
  }
}

const homeHtml = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
assert.ok(homeHtml.startsWith("<!DOCTYPE html>"), "index.html missing doctype");
assert.ok(!homeHtml.includes("mailto:"), "index.html must not contain raw mailto: links");
assert.ok(!homeHtml.includes("fonts.googleapis.com"), "index.html must not reference Google Fonts CDN");
assert.ok(!homeHtml.includes("og-image.png"), "index.html must not reference removed og-image.png");
assert.ok(!homeHtml.includes("./shape/"), "index.html still links to retired ./shape/");
assert.ok(homeHtml.includes('href="/apic/"'), "index.html missing /apic/ link");
assert.ok(homeHtml.includes('href="/apic/inspector/"'), "index.html missing /apic/inspector/ link");

const apicHtml = fs.readFileSync(path.join(DIST, "apic/index.html"), "utf8");
assert.ok(!apicHtml.includes('id="favicon"'), "apic/index.html must omit id=favicon so index.js preserves prism mark");
assert.ok(apicHtml.includes('href="/apic/inspector/"'), "apic/index.html missing Inspector CTA");

const inspectorHtml = fs.readFileSync(path.join(DIST, "apic/inspector/index.html"), "utf8");
assert.ok(inspectorHtml.includes("Content-Security-Policy"), "inspector missing CSP meta");
assert.ok(inspectorHtml.includes("apic.wasm"), "inspector missing apic.wasm reference");

const shapeHtml = fs.readFileSync(path.join(DIST, "shape/index.html"), "utf8");
assert.ok(shapeHtml.includes("0; url=/apic/inspector/"), "shape/index.html missing meta refresh");
assert.ok(shapeHtml.includes("https://gunawan.wijaya.cc/apic/inspector/"), "shape/index.html missing canonical");

const shapeSw = fs.readFileSync(path.join(DIST, "shape/sw.js"), "utf8");
assert.ok(shapeSw.includes("unregister()"), "shape/sw.js must unregister legacy worker");

console.log(`[verify] OK (${requiredFiles.length} artifacts & invariants passed)`);
