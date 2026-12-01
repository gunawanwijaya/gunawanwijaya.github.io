/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { execSync, spawn } from "node:child_process";
import { createReadStream, statSync } from "node:fs";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const MIME = /** @type {Record<string, string>} */ ({
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".yaml": "text/yaml; charset=utf-8",
  ".yml": "text/yaml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8"
});

export function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const bin of ["chromium", "google-chrome", "chromium-browser"]) {
    try {
      return execSync(`command -v ${bin}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch { /* try next */ }
  }
  throw new Error("No Chrome/Chromium binary found in PATH (or set CHROME_BIN)");
}

/**
 * Serve `rootDir` on `127.0.0.1:0` with path-traversal protection and directory `index.html` resolution.
 * @param {string} rootDir
 */
export async function startStaticServer(rootDir) {
  const absRoot = path.resolve(rootDir);
  const server = http.createServer((req, res) => {
    const reqPath = decodeURIComponent(new URL(req.url || "/", "http://127.0.0.1").pathname);
    const rel = reqPath.replace(/^\/+/, "");
    let filePath = path.resolve(absRoot, rel);
    if (!filePath.startsWith(absRoot)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    try {
      const st = statSync(filePath);
      if (st.isDirectory()) filePath = path.join(filePath, "index.html");
      if (!statSync(filePath).isFile()) throw new Error("Not a file");
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      createReadStream(filePath).pipe(res);
    } catch {
      res.writeHead(404).end("Not found");
    }
  });

  await new Promise((/** @type {(v?: any) => void} */ ok) => server.listen(0, "127.0.0.1", ok));
  const addr = /** @type {import("node:net").AddressInfo} */ (server.address());
  return {
    port: addr.port,
    origin: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((ok) => server.close(() => ok(undefined)))
  };
}

/**
 * Launch headless Chromium and attach a raw WebSocket CDP session.
 * @param {{ hideScrollbars?: boolean, colorScheme?: "dark" | "light" }} [opts]
 */
export async function launchCdpSession(opts = {}) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "repo-cdp-"));
  const args = [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-extensions",
    "--disable-background-networking",
    "--no-first-run",
    "--force-color-profile=srgb",
    "--remote-debugging-port=0",
    `--user-data-dir=${tmpDir}`
  ];
  if (opts.hideScrollbars) args.push("--hide-scrollbars");
  args.push("about:blank");

  const chrome = spawn(findChrome(), args, {
    env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: "disabled:" },
    stdio: ["ignore", "ignore", "pipe"]
  });

  const debugPort = await new Promise((/** @type {(v: string) => void} */ resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error(`Chrome launch timeout:\n${buf}`)), 30_000);
    chrome.stderr.on("data", (chunk) => {
      buf += chunk.toString();
      const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    chrome.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}): ${buf}`));
    });
  });

  let pageWsUrl = "";
  for (let i = 0; i < 30; i++) {
    const targets = /** @type {Array<{ type: string, webSocketDebuggerUrl?: string }>} */ (
      await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((r) => r.json())
    );
    const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
    if (page?.webSocketDebuggerUrl) {
      pageWsUrl = page.webSocketDebuggerUrl;
      break;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  if (!pageWsUrl) throw new Error("No DevTools page target found");

  const ws = new WebSocket(pageWsUrl);
  await new Promise((ok, err) => {
    ws.addEventListener("open", ok, { once: true });
    ws.addEventListener("error", err, { once: true });
  });

  let seq = 0;
  /** @type {Map<number, { ok: (v: any) => void, fail: (e: Error) => void }>} */
  const pending = new Map();
  /** @type {Map<string, Set<(params: any) => void>>} */
  const listeners = new Map();

  /** @type {Array<{ level: string, source: string, text: string, url?: string, line?: number }>} */
  const logs = [];
  /** @type {Array<{ text: string, url?: string, line?: number }>} */
  const exceptions = [];

  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (typeof msg.id === "number") {
      const slot = pending.get(msg.id);
      if (!slot) return;
      pending.delete(msg.id);
      if (msg.error) slot.fail(new Error(msg.error.message));
      else slot.ok(msg.result);
    } else if (msg.method) {
      const subs = listeners.get(msg.method);
      if (subs) for (const fn of [...subs]) fn(msg.params);
    }
  });

  /**
   * @param {string} method
   * @param {Record<string, any>} [params]
   */
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      const id = ++seq;
      pending.set(id, { ok, fail });
      ws.send(JSON.stringify({ id, method, params }));
    });

  /**
   * @param {string} method
   * @param {(params: any) => void} fn
   */
  const on = (method, fn) => {
    let set = listeners.get(method);
    if (!set) {
      set = new Set();
      listeners.set(method, set);
    }
    set.add(fn);
    return () => set?.delete(fn);
  };

  /** @param {string} method */
  const onceEvent = (method) =>
    new Promise((resolve) => {
      const off = on(method, (params) => {
        off();
        resolve(params);
      });
    });

  on("Log.entryAdded", ({ entry }) => {
    logs.push({ level: entry.level, source: entry.source, text: entry.text, url: entry.url, line: entry.lineNumber });
  });
  on("Runtime.consoleAPICalled", (p) => {
    if (p.type === "error" || p.type === "warning") {
      logs.push({
        level: p.type,
        source: "console",
        text: (p.args || []).map((/** @type {any} */ a) => a.value ?? a.description ?? "").join(" "),
        url: p.stackTrace?.callFrames?.[0]?.url,
        line: p.stackTrace?.callFrames?.[0]?.lineNumber
      });
    }
  });
  on("Runtime.exceptionThrown", ({ exceptionDetails: d }) => {
    exceptions.push({ text: d.exception?.description || d.text, url: d.url, line: d.lineNumber });
  });

  await Promise.all([send("Page.enable"), send("Runtime.enable"), send("Log.enable"), send("Performance.enable")]);
  await send("Log.startViolationsReport", {
    config: [
      { name: "longTask", threshold: 40 },
      { name: "longLayout", threshold: 8 },
      { name: "blockedEvent", threshold: 40 },
      { name: "handler", threshold: 40 }
    ]
  });
  if (opts.colorScheme) {
    await send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: opts.colorScheme }]
    });
  }

  /**
   * @template T
   * @param {string} expression
   * @returns {Promise<T>}
   */
  const evaluate = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    }
    return res.result.value;
  };

  /**
   * Capture `devtools.timeline` spikes (Layout / UpdateLayoutTree / FunctionCall >= 2ms) with JS call stacks.
   * @template T
   * @param {() => Promise<T>} fn
   */
  const profileTimeline = async (fn) => {
    /** @type {any[]} */
    const raw = [];
    const off = on("Tracing.dataCollected", ({ value }) => raw.push(...value));
    const done = onceEvent("Tracing.tracingComplete");
    await send("Tracing.start", {
      categories: "devtools.timeline,disabled-by-default-devtools.timeline.stack",
      transferMode: "ReportEvents"
    });
    const result = await fn();
    await send("Tracing.end");
    await done;
    off();

    const spikes = raw
      .filter((e) => (e.name === "Layout" || e.name === "UpdateLayoutTree" || e.name === "FunctionCall") && (e.dur || 0) >= 2000)
      .map((e) => {
        const stack = e.args?.beginData?.stackTrace || e.args?.data?.stackTrace || [];
        return {
          name: e.name,
          durMs: Math.round((e.dur / 1000) * 100) / 100,
          topFrame: stack[0]
            ? `${stack[0].functionName || "(anon)"} @ ${String(stack[0].url || "").split("/").pop()}:${stack[0].lineNumber}`
            : null
        };
      })
      .sort((a, b) => b.durMs - a.durMs)
      .slice(0, 15);

    return { result, spikes };
  };

  const close = async () => {
    try { ws.close(); } catch { /* ignore */ }
    if (chrome.exitCode === null) {
      const exited = new Promise((r) => chrome.once("exit", r));
      chrome.kill("SIGTERM");
      await Promise.race([exited, new Promise((r) => setTimeout(r, 1500))]);
      if (chrome.exitCode === null) chrome.kill("SIGKILL");
    }
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {});
  };

  return { send, on, onceEvent, evaluate, profileTimeline, logs, exceptions, close };
}
