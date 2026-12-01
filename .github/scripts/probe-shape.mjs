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

/**
 * @param {Awaited<ReturnType<typeof launchCdpSession>>} cdp
 * @param {string} filename
 */
async function snap(cdp, filename) {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  const dest = path.join(OUT_DIR, filename);
  writeFileSync(dest, Buffer.from(data, "base64"));
  return dest;
}

/**
 * @param {Awaited<ReturnType<typeof launchCdpSession>>} cdp
 * @param {number} width
 * @param {number} height
 * @param {boolean} [mobile]
 */
async function setViewport(cdp, width, height, mobile = false) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: mobile ? 2 : 1,
    mobile
  });
  await new Promise((r) => setTimeout(r, 120));
}

async function main() {
  const server = await startStaticServer(REPO_ROOT);
  const cdp = await launchCdpSession({ colorScheme: "dark" });
  const tStart = Date.now();

  /** @type {Array<{ step: string, pass: boolean, ms: number, notes?: any }>} */
  const steps = [];
  /** @type {any[]} */
  const timelineSpikes = [];
  /** @type {any[]} */
  const uxAudits = [];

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
    await setViewport(cdp, 1440, 900, false);

    // 1. Cold boot + forced-reflow timeline trace
    await runStep("1. Cold boot & default op:0 auto-seed (profiled)", async () => {
      const { spikes } = await cdp.profileTimeline(async () => {
        await cdp.send("Page.navigate", { url: `${server.origin}/shape/` });
        await waitFor(cdp, `document.querySelectorAll(".sh-vtree-row").length > 0`);
        await waitFor(cdp, `Boolean(document.querySelector('[data-ref="wireFrame"]')?.textContent?.trim())`);
      });
      timelineSpikes.push({ phase: "cold-boot", spikes });
      return { url: await cdp.evaluate("location.href"), topSpikes: spikes.slice(0, 5) };
    });

    uxAudits.push(await auditViewportUX(cdp, "shape-desktop-1440x900", { forbidTables: true }));
    await snap(cdp, "01-desktop-initial.png");

    // 2. Exclusive response outcome accordion switching & scroll stability
    await runStep("2. Exclusive response accordion switching & scroll stability", async () => {
      const { result, spikes } = await cdp.profileTimeline(async () => {
        return await cdp.evaluate(`(async () => {
          const summaries = [...document.querySelectorAll("details.sh-outcome > summary")];
          const states = [];
          for (const sum of summaries) {
            sum.click();
            await new Promise((r) => setTimeout(r, 60));
            const openCount = document.querySelectorAll("details.sh-outcome[open]").length;
            const detail = document.querySelector('[data-ref="detail"]');
            states.push({
              clicked: (sum.textContent || "").trim().slice(0, 24),
              openCount,
              detailClientH: detail ? detail.clientHeight : 0,
              detailScrollH: detail ? detail.scrollHeight : 0
            });
          }
          return states;
        })()`);
      });
      timelineSpikes.push({ phase: "outcome-accordion-switch", spikes });
      const bad = result.find((/** @type {any} */ s) => s.openCount !== 1 || s.detailClientH < 80);
      if (bad) throw new Error("Accordion invariant broken: " + JSON.stringify(bad));
      return { toggled: result.length, states: result };
    });

    // 3. Live JSON typo + missing field diagnostics & caret preservation
    await runStep("3. Live JSON diagnostics, squiggles, left badges & caret stability", async () => {
      const badPayload = JSON.stringify(
        {
          merchant_ref: "INV-2026-0091",
          destination_postal: "10310",
          totaal: { currency: "IDR", amount_minor: "not-an-int" }
        },
        null,
        2
      );
      const res = await cdp.evaluate(`(async () => {
        const ed = document.querySelector('[data-ref="payloadEditor"]');
        if (!(ed instanceof HTMLElement)) throw new Error("No payloadEditor");
        ed.focus();
        ed.textContent = ${JSON.stringify(badPayload)};

        const tn = ed.firstChild;
        const sel = window.getSelection();
        if (tn && sel) {
          const r = document.createRange();
          r.setStart(tn, Math.min(6, tn.textContent?.length || 0));
          r.collapse(true);
          sel.removeAllRanges();
          sel.addRange(r);
        }
        const beforeOffset = sel && sel.rangeCount ? sel.getRangeAt(0).startOffset : -1;
        ed.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText" }));
        await new Promise((r) => setTimeout(r, 220));

        const afterSel = window.getSelection();
        const afterOffset = afterSel && afterSel.rangeCount ? afterSel.getRangeAt(0).startOffset : -1;
        const hl = globalThis.CSS?.highlights;
        return {
          caretOk: document.activeElement === ed && beforeOffset === afterOffset,
          beforeOffset,
          afterOffset,
          errSquiggles: hl?.get("sh-diag-err")?.size || 0,
          warnSquiggles: hl?.get("sh-diag-warn")?.size || 0,
          issueRows: [...document.querySelectorAll(".sh-issue")].map((e) => e.textContent?.trim()),
          leftFieldBadges: [...document.querySelectorAll(".sh-field-diag")].map((e) => e.getAttribute("title"))
        };
      })()`);
      await snap(cdp, "02-desktop-diagnostics.png");
      if (!res.caretOk) throw new Error("Caret jumped on live edit: " + JSON.stringify(res));
      if (res.errSquiggles === 0 || res.warnSquiggles === 0) {
        throw new Error("Expected err & warn squiggles: " + JSON.stringify(res));
      }
      return res;
    });

    // 4. Schema jump (`↗` chip) -> Brand Stage -> Browser Back (`popstate`) draft restore
    await runStep("4. Schema jump, Brand Stage collapse & Browser Back draft restore", async () => {
      const res = await cdp.evaluate(`(async () => {
        const jumpBtn = document.querySelector('[data-ref="payloadSchemaBtn"]');
        if (!(jumpBtn instanceof HTMLElement) || jumpBtn.hidden) return { skipped: true };
        jumpBtn.click();
        await new Promise((r) => setTimeout(r, 120));
        const schemaHash = location.hash;
        const brandVisible = Boolean(document.querySelector(".sh-brand-stage")?.offsetParent);
        history.back();
        await new Promise((r) => setTimeout(r, 160));
        const restoredHash = location.hash;
        const editorText = document.querySelector('[data-ref="payloadEditor"]')?.textContent || "";
        return { schemaHash, brandVisible, restoredHash, draftPreserved: editorText.includes("totaal") };
      })()`);
      if (!res.skipped && (!res.brandVisible || !res.draftPreserved)) {
        throw new Error("Jump/Back regression: " + JSON.stringify(res));
      }
      return res;
    });

    // 5. Search filtering + ArrowDown keyboard stepping + Escape clear
    await runStep("5. Search filter, ArrowDown keyboard traversal & Escape clear", async () => {
      const { result, spikes } = await cdp.profileTimeline(async () => {
        return await cdp.evaluate(`(async () => {
          const search = document.querySelector('[data-ref="search"]');
          if (!(search instanceof HTMLInputElement)) throw new Error("No search input");
          search.focus();
          for (let i = 0; i < 5; i++) {
            search.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
            await new Promise((r) => setTimeout(r, 45));
          }
          const movedHash = location.hash;
          search.value = "struct";
          search.dispatchEvent(new Event("input", { bubbles: true }));
          await new Promise((r) => setTimeout(r, 80));
          const filteredCount = document.querySelectorAll(".sh-vtree-row:not([hidden])").length;
          search.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          await new Promise((r) => setTimeout(r, 80));
          return { movedHash, filteredCount, clearedValue: search.value };
        })()`);
      });
      timelineSpikes.push({ phase: "vtree-keyboard-and-filter", spikes });
      if (result.clearedValue !== "") throw new Error("Escape did not clear search");
      return result;
    });

    // 6. Copy snippet formats (`curl`, `fetch`, `xhr`, `http`)
    await runStep("6. Copy snippet selector & clipboard handoff", async () => {
      await cdp.evaluate(`(() => {
        const opRow = [...document.querySelectorAll(".sh-vtree-row")].find((r) => {
          const badge = r.querySelector(".sh-badge")?.textContent?.trim();
          return badge && ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(badge);
        });
        if (opRow instanceof HTMLElement) opRow.click();
      })()`);
      await new Promise((r) => setTimeout(r, 120));
      await cdp.send("Browser.grantPermissions", {
        origin: server.origin,
        permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"]
      });
      await cdp.send("Page.bringToFront");
      const formats = await cdp.evaluate(`(async () => {
        const sel = document.querySelector('[data-ref="copyFmt"]');
        const btn = document.querySelector('[data-ref="copyBtn"]');
        if (!(sel instanceof HTMLSelectElement) || !(btn instanceof HTMLElement)) return null;
        const out = {};
        for (const fmt of ["curl", "fetch", "xhr", "http"]) {
          sel.value = fmt;
          sel.dispatchEvent(new Event("change", { bubbles: true }));
          btn.click();
          await new Promise((r) => setTimeout(r, 60));
          out[fmt] = (await navigator.clipboard.readText()).slice(0, 60);
        }
        return out;
      })()`);
      if (!formats?.curl?.startsWith("curl ") || !formats?.fetch?.includes("fetch(")) {
        throw new Error("Snippet copy failed: " + JSON.stringify(formats));
      }
      return formats;
    });

    // 7. Narrow split (1024x768) & Mobile (390x844) tabbed collapse
    await runStep("7. Narrow 1024x768 & Mobile 390x844 responsive ergonomics", async () => {
      await setViewport(cdp, 1024, 768, false);
      const tabAudit = await auditViewportUX(cdp, "shape-tablet-1024x768", { forbidTables: true });
      uxAudits.push(tabAudit);
      await snap(cdp, "03-tablet-1024x768.png");

      await setViewport(cdp, 390, 844, true);
      await cdp.send("Page.reload");
      await waitFor(cdp, `document.querySelectorAll(".sh-vtree-row").length > 0`);
      const tabsVisited = await cdp.evaluate(`(async () => {
        const tabs = [...document.querySelectorAll(".sh-tab-btn")];
        const names = [];
        for (const t of tabs) {
          t.click();
          await new Promise((r) => setTimeout(r, 70));
          names.push(t.textContent?.trim());
        }
        return names;
      })()`);
      const mobAudit = await auditViewportUX(cdp, "shape-mobile-390x844", { forbidTables: true });
      uxAudits.push(mobAudit);
      await snap(cdp, "04-mobile-390x844.png");
      return { tabsVisited, tabletHiccups: tabAudit.hiccupCount, mobileHiccups: mobAudit.hiccupCount };
    });

    // 8. Bonus: Root Profile Page (`/`) quick UX sanity check
    await runStep("8. Root Profile Page (`/`) sanity & mobile overflow check", async () => {
      await setViewport(cdp, 1440, 900, false);
      await cdp.send("Page.navigate", { url: `${server.origin}/` });
      await new Promise((r) => setTimeout(r, 200));
      const profDesktop = await auditViewportUX(cdp, "profile-desktop-1440x900", { checkSpellcheck: false });
      await setViewport(cdp, 390, 844, true);
      const profMobile = await auditViewportUX(cdp, "profile-mobile-390x844", { checkSpellcheck: false });
      uxAudits.push(profDesktop, profMobile);
      return { desktopHiccups: profDesktop.hiccupCount, mobileHiccups: profMobile.hiccupCount };
    });
  } finally {
    const perf = await cdp.send("Performance.getMetrics").catch(() => ({ metrics: [] }));
    const report = {
      generatedAt: new Date().toISOString(),
      elapsedMs: Date.now() - tStart,
      summary: {
        stepsTotal: steps.length,
        stepsPassed: steps.filter((s) => s.pass).length,
        stepsFailed: steps.filter((s) => !s.pass).length,
        consoleAndViolationCount: cdp.logs.length,
        uncaughtExceptions: cdp.exceptions.length,
        totalUxHiccups: uxAudits.reduce((acc, a) => acc + a.hiccupCount, 0)
      },
      steps,
      logsAndViolations: cdp.logs,
      exceptions: cdp.exceptions,
      timelineSpikes,
      uxAudits,
      perfMetrics: Object.fromEntries(
        (perf.metrics || []).map((/** @type {any} */ m) => [m.name, Math.round(m.value * 1000) / 1000])
      )
    };

    const reportPath = path.join(OUT_DIR, "report.json");
    writeFileSync(reportPath, JSON.stringify(report, null, 2));

    console.log("\n=== Monorepo CDP UX & Performance Probe ===");
    for (const s of steps) {
      console.log(`  ${s.pass ? "✓" : "✕"} ${s.step} (${s.ms}ms)`);
      if (!s.pass) console.log(`      -> ${JSON.stringify(s.notes)}`);
    }
    console.log(`  Logs / Violations : ${cdp.logs.length}`);
    console.log(`  Uncaught Errors   : ${cdp.exceptions.length}`);
    console.log(`  UX Hiccups Found  : ${report.summary.totalUxHiccups}`);
    console.log(`  Report            : ${reportPath}\n`);

    await cdp.close();
    await server.close();
    if (report.summary.stepsFailed > 0 || cdp.exceptions.length > 0) process.exitCode = 1;
  }
}

main();
