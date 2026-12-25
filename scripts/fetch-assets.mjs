// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya
// @ts-check

import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const CACHE_ROOT = path.join(ROOT, ".cache");
const DIST_ROOT = path.join(ROOT, "dist");

const APIC_REPO = process.env.APIC_REPO || "gunawanwijaya/apic";
const REQUESTED_TAG = (process.env.APIC_TAG || "").trim();
const EXERT_REPO = process.env.EXERT_REPO || "gunawanwijaya/exert";
const REQUESTED_EXERT_TAG = (process.env.EXERT_TAG || "").trim();

const FONT_PINS = {
  cacheKey: "sil-v1-inter4.1-cascadia2407.24-newsreader5.3.1",
  inter: {
    url: "https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip",
  },
  cascadia: {
    url: "https://github.com/microsoft/cascadia-code/releases/download/v2407.24/CascadiaCode-2407.24.zip",
    licenseUrl: "https://raw.githubusercontent.com/microsoft/cascadia-code/v2407.24/LICENSE",
  },
  newsreader: {
    url: "https://registry.npmjs.org/@fontsource-variable/newsreader/-/newsreader-5.3.1.tgz",
  },
};

/** @type {string | null | undefined} */
let cachedGhToken;

function resolveGhToken() {
  if (cachedGhToken !== undefined) return cachedGhToken;
  const envTok = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (envTok) {
    cachedGhToken = envTok;
    return cachedGhToken;
  }
  try {
    const cliTok = execFileSync("gh", ["auth", "token"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    cachedGhToken = cliTok || null;
  } catch {
    cachedGhToken = null;
  }
  return cachedGhToken;
}

/** @returns {Record<string, string>} */
function ghHeaders() {
  /** @type {Record<string, string>} */
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "gunawanwijaya.github.io-build",
  };
  const tok = resolveGhToken();
  if (tok) headers.Authorization = `Bearer ${tok}`;
  return headers;
}

/** @param {string} url @param {string} dest */
async function downloadFile(url, dest) {
  const res = await fetch(url, { headers: url.includes("api.github.com") ? ghHeaders() : { "User-Agent": "gunawanwijaya.github.io-build" } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
}

/** @param {string} filePath */
function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

/** @param {string} zipPath @param {Array<{ re: RegExp, out: string }>} specs @param {string} outDir */
function extractZipMatches(zipPath, specs, outDir) {
  const listPy = `
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as zf:
    print(json.dumps(zf.namelist()))
`;
  /** @type {string[]} */
  const entries = JSON.parse(execFileSync("python3", ["-c", listPy, zipPath], { encoding: "utf8" }));
  const extractPy = `
import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as zf, open(sys.argv[3], "wb") as out:
    out.write(zf.read(sys.argv[2]))
`;
  for (const spec of specs) {
    const match = entries.find((e) => spec.re.test(e));
    if (!match) {
      throw new Error(`Missing pattern ${spec.re} inside ${path.basename(zipPath)}`);
    }
    execFileSync("python3", ["-c", extractPy, zipPath, match, path.join(outDir, spec.out)]);
  }
}

async function resolveApicRelease() {
  const endpoint = REQUESTED_TAG
    ? `https://api.github.com/repos/${APIC_REPO}/releases/tags/${encodeURIComponent(REQUESTED_TAG)}`
    : `https://api.github.com/repos/${APIC_REPO}/releases/latest`;
  const res = await fetch(endpoint, { headers: ghHeaders() });
  if (!res.ok) {
    throw new Error(`Failed to resolve apic release (${endpoint}): HTTP ${res.status}`);
  }
  const data = /** @type {{ tag_name: string, assets: Array<{ name: string, browser_download_url: string }> }} */ (
    await res.json()
  );
  if (!data.tag_name) throw new Error("apic release response missing tag_name");
  return data;
}

/** @param {string} cacheDir */
function verifyApicChecksums(cacheDir) {
  const checksumsPath = path.join(cacheDir, "checksums.txt");
  const lines = fs.readFileSync(checksumsPath, "utf8").split(/\r?\n/).filter(Boolean);
  /** @type {Map<string, string>} */
  const expected = new Map();
  for (const line of lines) {
    const m = /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(line.trim());
    if (m) expected.set(m[2].trim(), m[1].toLowerCase());
  }
  for (const name of ["inspector.min.html", "apic.wasm"]) {
    const want = expected.get(name);
    if (!want) throw new Error(`checksums.txt missing entry for ${name}`);
    const got = sha256File(path.join(cacheDir, name));
    if (got !== want) {
      throw new Error(`SHA-256 mismatch for ${name}: expected ${want}, got ${got}`);
    }
  }
}

async function hydrateApic() {
  const needed = ["inspector.min.html", "apic.wasm", "checksums.txt"];
  let tag = REQUESTED_TAG;
  /** @type {{ tag_name: string, assets: Array<{ name: string, browser_download_url: string }> } | null} */
  let release = null;

  if (tag && needed.every((f) => fs.existsSync(path.join(CACHE_ROOT, "apic", tag, f)))) {
    console.log(`[apic] Cache hit for ${APIC_REPO}@${tag} (skipped API)`);
  } else {
    release = await resolveApicRelease();
    tag = release.tag_name;
  }

  const cacheDir = path.join(CACHE_ROOT, "apic", tag);
  fs.mkdirSync(cacheDir, { recursive: true });

  const cached = needed.every((f) => fs.existsSync(path.join(cacheDir, f)));
  if (!cached) {
    if (!release) release = await resolveApicRelease();
    console.log(`[apic] Downloading ${APIC_REPO}@${tag}...`);
    for (const name of needed) {
      const asset = release.assets.find((a) => a.name === name);
      if (!asset) throw new Error(`Release ${tag} missing required asset ${name}`);
      await downloadFile(asset.browser_download_url, path.join(cacheDir, name));
    }
  } else if (release) {
    console.log(`[apic] Cache hit for ${APIC_REPO}@${tag}`);
  }

  verifyApicChecksums(cacheDir);

  const outDir = path.join(DIST_ROOT, "apic", "inspector");
  fs.mkdirSync(outDir, { recursive: true });
  fs.copyFileSync(path.join(cacheDir, "inspector.min.html"), path.join(outDir, "index.html"));
  fs.copyFileSync(path.join(cacheDir, "apic.wasm"), path.join(outDir, "apic.wasm"));
  fs.writeFileSync(
    path.join(CACHE_ROOT, "apic", "resolved.json"),
    JSON.stringify({ repo: APIC_REPO, tag }, null, 2) + "\n",
    "utf8",
  );
  console.log(`[apic] Verified SHA-256 & staged ${tag} -> dist/apic/inspector/`);
}

async function hydrateFonts() {
  const cacheDir = path.join(CACHE_ROOT, "fonts", FONT_PINS.cacheKey);
  const expectedFiles = [
    "InterVariable.woff2",
    "InterVariable-Italic.woff2",
    "OFL-Inter.txt",
    "CascadiaCode.woff2",
    "CascadiaCodeItalic.woff2",
    "OFL-CascadiaCode.txt",
    "Newsreader-Var.woff2",
    "Newsreader-Italic-Var.woff2",
    "OFL-Newsreader.txt",
  ];

  const cached = expectedFiles.every((f) => fs.existsSync(path.join(cacheDir, f)));
  if (!cached) {
    fs.mkdirSync(cacheDir, { recursive: true });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "site-fonts-"));
    try {
      // Inter v4.1 (SIL OFL 1.1)
      console.log("[fonts] Downloading Inter v4.1...");
      const interZip = path.join(tmp, "inter.zip");
      await downloadFile(FONT_PINS.inter.url, interZip);
      extractZipMatches(
        interZip,
        [
          { re: /(^|\/)InterVariable\.woff2$/i, out: "InterVariable.woff2" },
          { re: /(^|\/)InterVariable-Italic\.woff2$/i, out: "InterVariable-Italic.woff2" },
          { re: /(^|\/)LICENSE\.txt$/i, out: "OFL-Inter.txt" },
        ],
        cacheDir,
      );

      // Cascadia Code v2407.24 (SIL OFL 1.1)
      console.log("[fonts] Downloading Cascadia Code v2407.24...");
      const cascadiaZip = path.join(tmp, "cascadia.zip");
      await downloadFile(FONT_PINS.cascadia.url, cascadiaZip);
      extractZipMatches(
        cascadiaZip,
        [
          { re: /woff2\/CascadiaCode\.woff2$/i, out: "CascadiaCode.woff2" },
          { re: /woff2\/CascadiaCodeItalic\.woff2$/i, out: "CascadiaCodeItalic.woff2" },
        ],
        cacheDir,
      );
      await downloadFile(FONT_PINS.cascadia.licenseUrl, path.join(cacheDir, "OFL-CascadiaCode.txt"));

      // Newsreader variable 5.3.1 (SIL OFL 1.1)
      console.log("[fonts] Downloading @fontsource-variable/newsreader@5.3.1...");
      const nrTgz = path.join(tmp, "newsreader.tgz");
      const nrDir = path.join(tmp, "newsreader");
      fs.mkdirSync(nrDir, { recursive: true });
      await downloadFile(FONT_PINS.newsreader.url, nrTgz);
      execFileSync("tar", ["-xzf", nrTgz, "-C", nrDir]);

      const filesDir = path.join(nrDir, "package", "files");
      const nrFiles = fs.readdirSync(filesDir);
      const normal =
        nrFiles.find((f) => /^newsreader-latin-opsz-normal\.woff2$/i.test(f)) ||
        nrFiles.find((f) => /^newsreader-latin-.*-normal\.woff2$/i.test(f));
      const italic =
        nrFiles.find((f) => /^newsreader-latin-opsz-italic\.woff2$/i.test(f)) ||
        nrFiles.find((f) => /^newsreader-latin-.*-italic\.woff2$/i.test(f));
      if (!normal || !italic) {
        throw new Error(`Missing Newsreader Latin variable woff2 files in ${nrFiles.join(", ")}`);
      }
      fs.copyFileSync(path.join(filesDir, normal), path.join(cacheDir, "Newsreader-Var.woff2"));
      fs.copyFileSync(path.join(filesDir, italic), path.join(cacheDir, "Newsreader-Italic-Var.woff2"));
      const nrPkgDir = path.join(nrDir, "package");
      const nrLic = fs.readdirSync(nrPkgDir).find((f) => /^(LICENSE|OFL)(\.(txt|md))?$/i.test(f));
      if (!nrLic) throw new Error("Missing Newsreader license file in package tarball");
      fs.copyFileSync(path.join(nrPkgDir, nrLic), path.join(cacheDir, "OFL-Newsreader.txt"));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  } else {
    console.log(`[fonts] Cache hit (${FONT_PINS.cacheKey})`);
  }

  const outFonts = path.join(DIST_ROOT, "fonts");
  fs.mkdirSync(outFonts, { recursive: true });
  for (const f of expectedFiles) {
    fs.copyFileSync(path.join(cacheDir, f), path.join(outFonts, f));
  }
  console.log(`[fonts] Staged ${expectedFiles.length} SIL OFL 1.1 assets -> dist/fonts/`);
}

/** @param {string} cacheDir */
function verifyExertChecksums(cacheDir) {
  const checksumsPath = path.join(cacheDir, "SHA256SUMS");
  const lines = fs.readFileSync(checksumsPath, "utf8").split(/\r?\n/).filter(Boolean);
  /** @type {Map<string, string>} */
  const expected = new Map();
  for (const line of lines) {
    const m = /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(line.trim());
    if (m) expected.set(path.basename(m[2].trim()), m[1].toLowerCase());
  }
  for (const name of ["exert.wasm", "exert-demos.tar.gz"]) {
    const want = expected.get(name);
    if (!want) throw new Error(`SHA256SUMS missing entry for ${name}`);
    const got = sha256File(path.join(cacheDir, name));
    if (got !== want) {
      throw new Error(`SHA-256 mismatch for ${name}: expected${want}, got ${got}`); } } }  async function resolveExertRelease() { const endpoint = REQUESTED_EXERT_TAG ? `https://api.github.com/repos/${EXERT_REPO}/releases/tags/${encodeURIComponent(REQUESTED_EXERT_TAG)}` : `https://api.github.com/repos/${EXERT_REPO}/releases/latest`;
  const res = await fetch(endpoint, { headers: ghHeaders() });
  if (!res.ok) {
    throw new Error(`Failed to resolve exert release (${endpoint}): HTTP${res.status}`);
  }
  const data = /** @type {{ tag_name: string, assets: Array<{ name: string, browser_download_url: string }> }} */ (
    await res.json()
  );
  if (!data.tag_name) throw new Error("exert release response missing tag_name");
  return data;
}

async function hydrateExert() {
  const needed = ["exert.wasm", "exert-demos.tar.gz", "SHA256SUMS"];
  let tag = REQUESTED_EXERT_TAG;
  /** @type {{ tag_name: string, assets: Array<{ name: string, browser_download_url: string }> } | null} */
  let release = null;

  if (tag && needed.every((f) => fs.existsSync(path.join(CACHE_ROOT, "exert", tag, f)))) {
    console.log(`[exert] Cache hit for ${EXERT_REPO}@${tag} (skipped API)`);
  } else {
    release = await resolveExertRelease();
    tag = release.tag_name;
  }

  const cacheDir = path.join(CACHE_ROOT, "exert", tag);
  fs.mkdirSync(cacheDir, { recursive: true });

  const cached = needed.every((f) => fs.existsSync(path.join(cacheDir, f)));
  if (!cached) {
    if (!release) release = await resolveExertRelease();
    console.log(`[exert] Downloading ${EXERT_REPO}@${tag}...`);
    for (const name of needed) {
      const asset = release.assets.find((a) => a.name === name);
      if (!asset) throw new Error(`Release ${tag} missing required asset${name}`);
      await downloadFile(asset.browser_download_url, path.join(cacheDir, name));
    }
  } else if (release) {
    console.log(`[exert] Cache hit for ${EXERT_REPO}@${tag}`);
  }

  verifyExertChecksums(cacheDir);

  const outDir = path.join(DIST_ROOT, "exert");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.copyFileSync(path.join(cacheDir, "exert.wasm"), path.join(outDir, "exert.wasm"));

  const extractDir = fs.mkdtempSync(path.join(os.tmpdir(), "exert-demos-"));
  try {
    execFileSync("tar", ["-xzf", path.join(cacheDir, "exert-demos.tar.gz"), "-C", extractDir]);
    const manifestPath = path.join(extractDir, "demos.json");
    if (!fs.existsSync(manifestPath)) {
      throw new Error("exert-demos.tar.gz missing demos.json manifest");
    }
    const manifest = /** @type {{ demos: Array<{ slug: string, files: Array<{ path: string, sha256: string }> }> }} */ (
      JSON.parse(fs.readFileSync(manifestPath, "utf8"))
    );
    for (const demo of manifest.demos || []) {
      if (/blackjack/i.test(demo.slug)) {
        throw new Error(`Disallowed demo slug in manifest: ${demo.slug}`);
      }
      const srcDemo = path.join(extractDir, demo.slug);
      const dstDemo = path.join(outDir, demo.slug);
      fs.cpSync(srcDemo, dstDemo, { recursive: true });
      for (const f of demo.files || []) {
        if (/blackjack/i.test(f.path)) {
          throw new Error(`Disallowed file path in manifest: ${f.path}`);
        }
        const full = path.join(extractDir, f.path);
        const got = sha256File(full);
        if (got !== f.sha256.toLowerCase()) {
          throw new Error(`Manifest SHA-256 mismatch for ${f.path}`);
        }
      }
    }
    fs.copyFileSync(manifestPath, path.join(outDir, "demos.json"));
  } finally {
    fs.rmSync(extractDir, { recursive: true, force: true });
  }

  fs.writeFileSync(
    path.join(CACHE_ROOT, "exert", "resolved.json"),
    JSON.stringify({ repo: EXERT_REPO, tag }, null, 2) + "\n",
    "utf8",
  );
  console.log(`[exert] Verified SHA-256 & staged ${tag} -> dist/exert/`);
}

await hydrateApic();
await hydrateExert();
await hydrateFonts();
