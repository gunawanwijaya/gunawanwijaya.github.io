// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Gunawan Wijaya

import { execSync, spawn } from "node:child_process";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".json": "application/json",
};

const WIDTH = Number(process.env.OG_WIDTH || 1200);
const HEIGHT = Number(process.env.OG_HEIGHT || 630);
const ZOOM = process.env.OG_ZOOM || "1";
const OUT = process.env.OG_OUT || "og-image.png";

function findChrome() {
  for (const bin of ["google-chrome", "chromium", "chromium-browser"]) {
    try {
      return execSync(`command -v ${bin}`, { encoding: "utf8" }).trim();
    } catch {}
  }
  throw new Error("No Chrome/Chromium binary found in PATH");
}

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const reqPath = new URL(req.url, "http://127.0.0.1").pathname;
      const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      const filePath = path.resolve(rootDir, rel);
      if (!filePath.startsWith(rootDir)) {
        res.writeHead(403).end();
        return;
      }
      try {
        const data = await fs.readFile(filePath);
        res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
        res.end(data);
      } catch {
        res.writeHead(404).end();
      }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function run() {
  const rootDir = process.cwd();
  const server = await startStaticServer(rootDir);
  const { port } = server.address();
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "og-cdp-"));

  const chrome = spawn(findChrome(), [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--hide-scrollbars",
    "--force-color-profile=srgb",
    "--remote-debugging-port=0",
    `--user-data-dir=${tmpDir}`,
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });

  try {
    const debugPort = await new Promise((resolve, reject) => {
      let buf = "";
      chrome.stderr.on("data", (chunk) => {
        buf += chunk.toString();
        const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
        if (m) resolve(m[1]);
      });
      chrome.once("exit", (code) => reject(new Error(`Chrome exited early (${code}): ${buf}`)));
    });

    const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((r) => r.json());
    const pageTarget = targets.find((t) => t.type === "page");
    if (!pageTarget?.webSocketDebuggerUrl) throw new Error("No DevTools page target found");

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });

    let seq = 0;
    const pending = new Map();
    const events = new Map();

    ws.addEventListener("message", ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
      } else if (msg.method && events.has(msg.method)) {
        const list = events.get(msg.method);
        events.delete(msg.method);
        for (const fn of list) fn(msg.params);
      }
    });

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    const onceEvent = (method) => new Promise((resolve) => {
      const list = events.get(method) || [];
      list.push(resolve);
      events.set(method, list);
    });

    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: "dark" }],
    });

    const loaded = onceEvent("Page.loadEventFired");
    await send("Page.navigate", { url: `http://127.0.0.1:${port}/?og=1&zoom=${ZOOM}&capture=1` });
    await loaded;

    await send("Runtime.evaluate", {
      expression: "document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))",
      awaitPromise: true,
    });

    const { data } = await send("Page.captureScreenshot", { format: "png" });
    await fs.writeFile(OUT, Buffer.from(data, "base64"));
    console.log(`Captured ${OUT} (${WIDTH}x${HEIGHT}, zoom=${ZOOM})`);
    ws.close();
  } finally {
    if (chrome.exitCode === null) {
      const exited = new Promise((r) => chrome.once("exit", r));
      chrome.kill("SIGTERM");
      await Promise.race([exited, new Promise((r) => setTimeout(r, 2000))]);
      if (chrome.exitCode === null) chrome.kill("SIGKILL");
    }
    server.close();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {});
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
