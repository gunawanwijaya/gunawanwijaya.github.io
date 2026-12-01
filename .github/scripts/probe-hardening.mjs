/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launchCdpSession, startStaticServer } from "./cdp.mjs";
import { auditViewportUX, waitFor } from "./ux-audit.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const OUT_DIR = path.join(REPO_ROOT, ".cdp", "shape");

mkdirSync(OUT_DIR, { recursive: true });

/** @param {Awaited<ReturnType<typeof launchCdpSession>>} cdp */
async function getMetricMap(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  /** @type {Record<string, number>} */
  const out = {};
  for (const m of metrics || []) out[m.name] = m.value;
  return out;
}

async function main() {
  const server = await startStaticServer(REPO_ROOT);
  const cdp = await launchCdpSession({ colorScheme: "dark" });
  const tStart = Date.now();

  /** @type {Array<{ step: string, pass: boolean, ms: number, notes?: any }>} */
  const steps = [];
  /** @type {Array<{ url: string, status?: number, reason?: string }>} */
  const netFailures = [];
  /** @type {string[]} */
  const externalOrigins = [];

  await cdp.send("Network.enable");
  cdp.on("Network.responseReceived", ({ response }) => {
    const url = String(response?.url || "");
    if (!url || url.startsWith("data:") || url.startsWith("blob:")) return;
    if (!url.startsWith(server.origin)) externalOrigins.push(url);
    if (response.status >= 400) netFailures.push({ url, status: response.status });
  });
  cdp.on("Network.loadingFailed", (ev) => {
    if (ev.canceled) return;
    netFailures.push({ url: String(ev.requestId || "unknown"), reason: String(ev.errorText || "failed") });
  });

  /**
   * @param {string} name
   * @param {() => Promise<any>} fn
   */
  const runStep = async (name, fn) => {
    const t0 = Date.now();
    try {
      const notes = await fn();
      steps.push({ step: name, pass: true, ms: Date.now() - t0, notes });
    } catch (err) {
      steps.push({
        step: name,
        pass: false,
        ms: Date.now() - t0,
        notes: { error: err instanceof Error ? err.message : String(err) }
      });
    }
  };

  try {
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false
    });

    // 1. Clean boot + Zero-404 / Zero-Third-Party Network Audit
    await runStep("1. Zero-404 & zero-third-party network audit on boot", async () => {
      await cdp.send("Page.navigate", { url: `${server.origin}/shape/` });
      await waitFor(cdp, `document.querySelectorAll(".sh-vtree-row").length > 0`);
      await waitFor(cdp, `Boolean(document.querySelector('[data-ref="wireFrame"]')?.textContent?.trim())`);
      if (netFailures.length > 0) throw new Error("Network failures: " + JSON.stringify(netFailures));
      if (externalOrigins.length > 0) throw new Error("Unexpected external requests: " + JSON.stringify(externalOrigins));
      return { netFailures: 0, externalOrigins: 0 };
    });

    // 2. XSS & Malformed-JSON Immunity
    await runStep("2. XSS payload injection & malformed JSON immunity", async () => {
      const xss = `<img src=x onerror="window.__xss=1">`;
      const res = await cdp.evaluate(`(async () => {
        window.__xss = 0;
        const search = document.querySelector('[data-ref="search"]');
        if (search instanceof HTMLInputElement) {
          search.value = ${JSON.stringify(xss)};
          search.dispatchEvent(new Event("input", { bubbles: true }));
          await new Promise((r) => setTimeout(r, 80));
          search.value = "";
          search.dispatchEvent(new Event("input", { bubbles: true }));
          await new Promise((r) => setTimeout(r, 80));
        }

        const bindInp = document.querySelector('[data-ref="bindingsBody"] input');
        if (bindInp instanceof HTMLInputElement) {
          bindInp.value = ${JSON.stringify(xss)};
          bindInp.dispatchEvent(new Event("input", { bubbles: true }));
        }

        const ed = document.querySelector('[data-ref="payloadEditor"]');
        if (ed instanceof HTMLElement) {
          ed.textContent = '{"bad": [1, 2, ' + ${JSON.stringify(xss)};
          ed.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }));
          await new Promise((r) => setTimeout(r, 200));
        }

        return {
          xssExecuted: window.__xss,
          issueCount: document.querySelectorAll(".sh-issue").length,
          wirePresent: Boolean(document.querySelector('[data-ref="wireFrame"]')?.textContent?.trim())
        };
      })()`);
      if (res.xssExecuted !== 0) throw new Error("XSS payload executed!");
      if (res.issueCount === 0) throw new Error("Malformed JSON produced zero diagnostics");
      return res;
    });

    // 3. Rapid Navigation Churn & Memory/Listener Leak Check
    await runStep("3. Rapid 20-cycle navigation churn & leak bounds", async () => {
      const before = await getMetricMap(cdp);
      const beforeLogs = cdp.logs.length;

      await cdp.evaluate(`(async () => {
        for (let i = 0; i < 20; i++) {
          const rows = [...document.querySelectorAll(".sh-vtree-row:not([hidden])")];
          const target = rows[i % rows.length];
          if (target instanceof HTMLElement) target.click();
          await new Promise((r) => setTimeout(r, 35));
        }
      })()`);

      const after = await getMetricMap(cdp);
      const nodeDelta = Math.round((after.Nodes || 0) - (before.Nodes || 0));
      const listenerDelta = Math.round((after.JSEventListeners || 0) - (before.JSEventListeners || 0));
      const heapDeltaMb = Math.round((((after.JSHeapUsedSize || 0) - (before.JSHeapUsedSize || 0)) / 1048576) * 100) / 100;
      const newViolations = cdp.logs.slice(beforeLogs).filter((l) => l.source === "violation");

      if (newViolations.length > 0) throw new Error("Reflow violations during churn: " + JSON.stringify(newViolations));
      if (listenerDelta > 250) throw new Error(`Possible listener leak (+${listenerDelta} listeners)`);
      if (heapDeltaMb > 25) throw new Error(`Excessive heap growth (+${heapDeltaMb} MB)`);
      return { nodeDelta, listenerDelta, heapDeltaMb, violations: newViolations.length };
    });

    // 4. Light Theme, Compact Density & Resizer Drag Ergonomics
    await runStep("4. Light theme, compact density & resizer pointer drag", async () => {
      await cdp.evaluate(`(() => {
        document.documentElement.dataset.theme = "light";
        document.documentElement.dataset.density = "compact";
      })()`);
      await new Promise((r) => setTimeout(r, 100));

      const rect = await cdp.evaluate(`(() => {
        const h = document.querySelector(".sh-resizer");
        if (!(h instanceof HTMLElement)) return null;
        const r = h.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`);

      if (rect) {
        await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
        await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x + 60, y: rect.y, button: "left" });
        await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x + 60, y: rect.y, button: "left", clickCount: 1 });
        await new Promise((r) => setTimeout(r, 80));
      }

      const audit = await auditViewportUX(cdp, "shape-light-compact-1440x900", { forbidTables: true });
      if (audit.hiccupCount > 0) throw new Error("Light/compact UX hiccups: " + JSON.stringify(audit.hiccups));
      return { dragged: Boolean(rect), hiccups: audit.hiccupCount };
    });

    // 5. Direct Deep-Link & Bad-Hash Recovery
    await runStep("5. Direct deep-link (#struct=...) & bad-hash (#op=missing) recovery", async () => {
      await cdp.send("Page.navigate", { url: `${server.origin}/shape/#struct=CreateOrderInput` });
      await waitFor(cdp, `Boolean(document.querySelector(".sh-brand-stage"))`);
      const schemaOk = await cdp.evaluate(`Boolean(document.querySelector(".sh-brand-stage")?.offsetParent)`);

      await cdp.send("Page.navigate", { url: `${server.origin}/shape/#op=does-not-exist-999` });
      await waitFor(cdp, `document.querySelectorAll(".sh-vtree-row").length > 0`);
      const fallbackRows = await cdp.evaluate(`document.querySelectorAll(".sh-vtree-row").length`);

      if (!schemaOk) throw new Error("Direct #struct deep-link did not show Brand Stage");
      if (fallbackRows === 0) throw new Error("Bad hash failed to render fallback tree");
      return { schemaOk, fallbackRows };
    });
  } finally {
    const report = {
      generatedAt: new Date().toISOString(),
      elapsedMs: Date.now() - tStart,
      summary: {
        stepsTotal: steps.length,
        stepsPassed: steps.filter((s) => s.pass).length,
        stepsFailed: steps.filter((s) => !s.pass).length,
        netFailures: netFailures.length,
        externalOrigins: externalOrigins.length,
        uncaughtExceptions: cdp.exceptions.length
      },
      steps,
      netFailures,
      externalOrigins,
      logsAndViolations: cdp.logs,
      exceptions: cdp.exceptions
    };

    const reportPath = path.join(OUT_DIR, "report.hardening.json");
    writeFileSync(reportPath, JSON.stringify(report, null, 2));

    console.log("\n=== Shape Adversarial CDP Hardening Probe ===");
    for (const s of steps) {
      console.log(`  ${s.pass ? "✓" : "✕"} ${s.step} (${s.ms}ms)`);
      if (!s.pass) console.log(`      -> ${JSON.stringify(s.notes)}`);
    }
    console.log(`  Uncaught Errors : ${cdp.exceptions.length}`);
    console.log(`  Report          : ${reportPath}\n`);

    await cdp.close();
    await server.close();
    if (report.summary.stepsFailed > 0 || cdp.exceptions.length > 0) process.exitCode = 1;
  }
}

main();
