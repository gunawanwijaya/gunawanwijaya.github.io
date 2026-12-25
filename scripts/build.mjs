// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import fs from "node:fs";
import path from "node:path";
import { renderHome } from "../src/pages/home.js";
import { renderProject } from "../src/pages/project.js";
import { renderShapeRedirect } from "../src/pages/shape.js";
import { buildProjects } from "../src/projects.js";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const STATIC = path.join(ROOT, "static");
const RESOLVED_APIC = path.join(ROOT, ".cache", "apic", "resolved.json");
const RESOLVED_EXERT = path.join(ROOT, ".cache", "exert", "resolved.json");

if (!fs.existsSync(RESOLVED_APIC)) {
  throw new Error("Missing .cache/apic/resolved.json; run npm run fetch first.");
}
if (!fs.existsSync(RESOLVED_EXERT)) {
  throw new Error("Missing .cache/exert/resolved.json; run npm run fetch first.");
}
const apicMeta = JSON.parse(fs.readFileSync(RESOLVED_APIC, "utf8"));
const exertMeta = JSON.parse(fs.readFileSync(RESOLVED_EXERT, "utf8"));

const lmnopPkg = JSON.parse(
  fs.readFileSync(path.join(ROOT, "node_modules", "lmnop", "package.json"), "utf8"),
);

const projects = buildProjects({
  apicTag: apicMeta.tag,
  exertTag: exertMeta.tag,
  lmnopVersion: lmnopPkg.version,
});

fs.mkdirSync(DIST, { recursive: true });

// Copy static assets + root GitHub Pages markers
fs.cpSync(STATIC, DIST, { recursive: true });
for (const rootFile of [".nojekyll", "CNAME"]) {
  fs.copyFileSync(path.join(ROOT, rootFile), path.join(DIST, rootFile));
}

/** @type {Array<[string, string]>} */
const outputs = [
  ["index.html", renderHome({ projects })],
  ...projects.map((p) => /** @type {[string, string]} */ ([`${p.slug}/index.html`, renderProject(p)])),
  ["shape/index.html", renderShapeRedirect()],
];

for (const [rel, html] of outputs) {
  const dest = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, html, "utf8");
  console.log(`[ssr] ${rel} (${Buffer.byteLength(html)} B)`);
}

const demosManifestPath = path.join(DIST, "exert", "demos.json");
if (!fs.existsSync(demosManifestPath)) {
  throw new Error("Missing dist/exert/demos.json; run npm run fetch first.");
}
const demosManifest = JSON.parse(fs.readFileSync(demosManifestPath, "utf8"));
const sitemapPaths = [
  "/",
  ...projects.map((p) => "/" + p.slug + "/"),
  "/apic/inspector/",
  ...(demosManifest.demos || []).map((d) => "/exert/" + d.slug + "/"),
];
const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapPaths.map((p) => "  <url><loc>https://gunawan.wijaya.cc" + p + "</loc></url>"),
  "</urlset>",
  "",
].join("\n");
fs.writeFileSync(path.join(DIST, "sitemap.xml"), sitemapXml, "utf8");
console.log("[ssr] sitemap.xml (" + Buffer.byteLength(sitemapXml) + " B, " + sitemapPaths.length + " URLs)");
