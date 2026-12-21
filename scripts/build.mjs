// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import fs from "node:fs";
import path from "node:path";
import { renderApic } from "../src/pages/apic.js";
import { renderHome } from "../src/pages/home.js";
import { renderShapeRedirect } from "../src/pages/shape.js";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const STATIC = path.join(ROOT, "static");
const RESOLVED_APIC = path.join(ROOT, ".cache", "apic", "resolved.json");

const apicMeta = fs.existsSync(RESOLVED_APIC)
  ? JSON.parse(fs.readFileSync(RESOLVED_APIC, "utf8"))
  : { tag: process.env.APIC_TAG || "v0.8.0" };

fs.mkdirSync(DIST, { recursive: true });

// Copy static assets + root GitHub Pages markers
fs.cpSync(STATIC, DIST, { recursive: true });
for (const rootFile of [".nojekyll", "CNAME"]) {
  fs.copyFileSync(path.join(ROOT, rootFile), path.join(DIST, rootFile));
}

// Render pages via lmnop/lmn/ssr
const outputs = [
  ["index.html", renderHome({ apicTag: apicMeta.tag })],
  ["apic/index.html", renderApic({ apicTag: apicMeta.tag })],
  ["shape/index.html", renderShapeRedirect()],
];

for (const [rel, html] of outputs) {
  const dest = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, html, "utf8");
  console.log(`[ssr] ${rel} (${Buffer.byteLength(html)} B)`);
}
