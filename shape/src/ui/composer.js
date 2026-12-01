/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { attachJsonHighlight, setJsonDiagnostics } from "../core/highlight.js";
import { cloneTemplate, create, mount } from "../core/mount.js";
import { icon } from "../core/svg.js";
import { applyReqPrefix, methodColor } from "./cards.js";
import { formatRequestSnippet } from "./snippets.js";

/** @type {WeakMap<Element, number>} */
const mountTokens = new WeakMap();

/**
 * @param {HTMLElement} wrapEl
 * @param {HTMLElement} badgeEl
 * @param {string} label
 * @param {string} color
 */
function paintColorSelect(wrapEl, badgeEl, label, color) {
  wrapEl.dataset.color = color;
  badgeEl.dataset.color = color;
  badgeEl.textContent = label;
}

/**
 * @param {string} text
 * @param {number} [max]
 */
function clampText(text, max = 84) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + "\u2026" : clean;
}

/**
 * @param {Element} container
 * @param {any} ctx
 */
export async function mountComposerView(container, ctx) {
  const token = (mountTokens.get(container) || 0) + 1;
  mountTokens.set(container, token);

  const mode = ctx.mode || "auto";
  const ops = Array.isArray(ctx.opList) ? ctx.opList : [];
  const whs = Array.isArray(ctx.whList) ? ctx.whList : [];

  const availOps = mode === "auto" || mode === "request" ? ops : [];
  const availWhs = mode === "auto" || mode === "webhook" ? whs : [];

  if (availOps.length === 0 && availWhs.length === 0) {
    const empty = create("div", "sh-scroll sh-pane-surface");
    empty.append(create("p", "sh-muted-cell", "No operations or webhooks declared in contract."));
    container.replaceChildren(empty);
    return;
  }

  let activeDir = ctx.activeDir === "webhook" ? "webhook" : "request";
  if (activeDir === "webhook" && availWhs.length === 0) activeDir = "request";
  if (activeDir === "request" && availOps.length === 0) activeDir = "webhook";

  const isHook = activeDir === "webhook";
  const activePool = isHook ? availWhs : availOps;
  const rawIdx = isHook ? (ctx.whIdx || 0) : (ctx.reqIdx || 0);
  const currentIdx = Math.min(rawIdx, activePool.length - 1);

  const inspected = await ctx.rpc("inspect", { refKind: isHook ? "webhook" : "operation", refIdx: currentIdx });
  if (mountTokens.get(container) !== token) return;

  const seed = inspected.data;

  /** @type {Map<string, HTMLInputElement>} */
  const bindingInputs = new Map();
  /** @type {ReturnType<typeof setTimeout> | null} */
  let validateTimer = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let copyResetTimer = null;
  let lastWireFrame = "";

  const collectDraft = () => {
    /** @type {Record<string, string>} */
    const bindings = {};
    for (const [name, inp] of bindingInputs.entries()) bindings[name] = inp.value;
    const authInput = /** @type {HTMLInputElement} */ (view.refs.authInput);
    const authToken = !view.refs.authWrap.hidden ? authInput.value : "";
    const bodyText = !view.refs.payloadWrap.hidden ? (view.refs.payloadEditor.textContent || "") : "";
    return { authToken, bindings, bodyText };
  };

  /** @param {Array<{ severity: string, path: string, msg: string }>} issues */
  const applyInputDiagnostics = (issues) => {
    const list = Array.isArray(issues) ? issues : [];
    if (!view.refs.payloadWrap.hidden) {
      setJsonDiagnostics(view.refs.payloadEditor, list);
    }

    const authInput = /** @type {HTMLInputElement} */ (view.refs.authInput);
    const authIss = list.find((i) => i.path.startsWith("auth."));
    if (authIss) {
      authInput.dataset.diag = authIss.severity === "err" ? "err" : "warn";
      authInput.title = authIss.msg;
    } else {
      delete authInput.dataset.diag;
      authInput.title = "";
    }

    for (const b of seed.bindings || []) {
      const inp = bindingInputs.get(b.name);
      if (!inp) continue;
      const prefix = `${b.in}.${b.name}`;
      const hits = list.filter((i) => i.path === prefix || i.path.startsWith(prefix + "["));
      if (hits.length > 0) {
        inp.dataset.diag = hits.some((i) => i.severity === "err") ? "err" : "warn";
        inp.title = hits.map((i) => i.msg).join("\n");
      } else {
        delete inp.dataset.diag;
        inp.title = "";
      }
    }
  };

  const runLiveValidate = async () => {
    if (mountTokens.get(container) !== token) return;
    const draft = collectDraft();
    if (typeof ctx.onSaveDraft === "function") ctx.onSaveDraft(draft);
    const res = await ctx.rpc("wire.dispatch", {
      direction: activeDir,
      opIdx: currentIdx,
      draft
    });
    if (mountTokens.get(container) !== token) return;

    lastWireFrame = String(res.echo?.wireFrame || "");
    applyInputDiagnostics(res.echo?.issues || []);
    ctx.onDispatched({ ...res, net: null, userInitiated: false });
  };

  const copyRequest = async () => {
    const fmtSelect = /** @type {HTMLSelectElement} */ (view.refs.copyFmt);
    const fmt = /** @type {"curl" | "fetch" | "xhr" | "http"} */ (fmtSelect.value || "curl");
    const draft = collectDraft();
    if (!lastWireFrame) {
      const res = await ctx.rpc("wire.dispatch", { direction: activeDir, opIdx: currentIdx, draft });
      lastWireFrame = String(res.echo?.wireFrame || "");
    }
    const hostMatch = lastWireFrame.match(/^Host:\s*(\S+)/m);
    const baseUrl = hostMatch ? "https://" + hostMatch[1] : "https://sandbox.shape.local";
    const snippet = formatRequestSnippet(fmt, seed, baseUrl, draft, lastWireFrame);

    try {
      await navigator.clipboard.writeText(snippet);
      const chk = icon("check");
      if (chk) view.refs.copyIcon.replaceChildren(chk);
      view.refs.copyLabel.textContent = "Copied";
      if (copyResetTimer) clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(() => {
        const cp = icon("copy");
        if (cp && view.refs.copyIcon) view.refs.copyIcon.replaceChildren(cp);
        if (view.refs.copyLabel) view.refs.copyLabel.textContent = "Copy";
      }, 1500);
    } catch { /* clipboard unavailable */ }
  };

  const view = mount("tpl-composer", container, {
    handlers: {
      "copy-request": () => copyRequest(),
      "jump-body-schema": () => {
        if (seed.bodyMeta?.node?.idx !== undefined && typeof ctx.onJumpNode === "function") {
          ctx.onJumpNode(seed.bodyMeta.node.idx);
        }
      }
    }
  });

  const copyFmtEl = /** @type {HTMLSelectElement} */ (view.refs.copyFmt);
  const savedFmt = localStorage.getItem("shape-copy-fmt");
  if (savedFmt === "curl" || savedFmt === "fetch" || savedFmt === "xhr" || savedFmt === "http") {
    copyFmtEl.value = savedFmt;
  }
  copyFmtEl.addEventListener("change", () => {
    localStorage.setItem("shape-copy-fmt", copyFmtEl.value);
  });

  view.node.addEventListener("input", (ev) => {
    if (ev.target === view.refs.picker || ev.target === copyFmtEl) return;
    if (validateTimer) clearTimeout(validateTimer);
    validateTimer = setTimeout(runLiveValidate, 120);
  });

  const copySvg = icon("copy");
  if (copySvg) view.refs.copyIcon.replaceChildren(copySvg);

  const activeOpColor = isHook ? "purple" : methodColor(seed.method);
  view.refs.dirBadge.textContent = isHook ? "HOOK " + String(seed.method) : String(seed.method);
  view.refs.dirBadge.dataset.color = activeOpColor;
  view.refs.opTitle.textContent = seed.path;

  if (ctx.hidePicker && view.refs.pickerField) {
    view.refs.pickerField.hidden = true;
  } else {
    const caretA = icon("chevron");
    if (caretA) view.refs.pickerCaret.replaceChildren(caretA);

    paintColorSelect(
      view.refs.pickerWrap,
      view.refs.pickerBadge,
      isHook ? "HOOK " + String(seed.method) : String(seed.method),
      activeOpColor
    );

    const picker = /** @type {HTMLSelectElement} */ (view.refs.picker);
    const selectedVal = (isHook ? "wh:" : "op:") + String(currentIdx);

    /**
     * @param {any} it
     * @param {"op" | "wh"} kind
     */
    const makeOpOption = (it, kind) => {
      const full = String(it.path) + " \u2014 " + String(it.id);
      const opt = create("option", "", clampText(full, 84));
      opt.title = full;
      opt.value = kind + ":" + String(it.idx);
      opt.dataset.color = kind === "wh" ? "purple" : methodColor(it.method);
      opt.selected = opt.value === selectedVal;
      return opt;
    };

    if (availOps.length > 0 && availWhs.length > 0) {
      const opGroup = create("optgroup");
      opGroup.label = "Client Operations (" + String(availOps.length) + ")";
      for (const it of availOps) opGroup.append(makeOpOption(it, "op"));

      const whGroup = create("optgroup");
      whGroup.label = "Synthetic Webhooks (" + String(availWhs.length) + ")";
      for (const it of availWhs) whGroup.append(makeOpOption(it, "wh"));

      picker.append(opGroup, whGroup);
    } else {
      const singleList = availOps.length > 0 ? availOps : availWhs;
      const prefix = availOps.length > 0 ? "op" : "wh";
      for (const it of singleList) picker.append(makeOpOption(it, prefix));
    }

    picker.addEventListener("change", () => {
      const [kind, idxStr] = picker.value.split(":");
      ctx.onSelectEntry(kind === "wh" ? "webhook" : "request", Number(idxStr));
    });
  }

  const savedDraft = ctx.draft || null;

  if (seed.auth.length > 0) {
    view.refs.authLabel.textContent = "Auth Credential (" + seed.auth.join(" | ") + ")";
    if (savedDraft?.authToken !== undefined) {
      /** @type {HTMLInputElement} */ (view.refs.authInput).value = savedDraft.authToken;
    }
    view.refs.authWrap.hidden = false;
  }

  if (seed.bindings.length > 0) {
    for (const b of seed.bindings) {
      const row = cloneTemplate("tpl-binding-row", { loc: b.in, name: b.name, type: b.typeName });
      applyReqPrefix(row.refs.reqBadge, Boolean(b.required));
      const inp = /** @type {HTMLInputElement} */ (row.refs.input);
      inp.name = "binding-" + String(b.in) + "-" + String(b.name);
      inp.autocomplete = "off";
      inp.value = savedDraft?.bindings?.[b.name] !== undefined
        ? savedDraft.bindings[b.name]
        : (seed.bindingDefaults[b.name] || "");
      inp.setAttribute("aria-label", String(b.in) + " parameter " + String(b.name));
      bindingInputs.set(b.name, inp);
      view.refs.bindingsBody.append(row.fragment);
    }
    view.refs.bindingsWrap.hidden = false;
  }

  if (seed.bodyMeta) {
    view.refs.payloadLabel.textContent = "Payload (" + String(seed.bodyMeta.mediaType) + ")";
    applyReqPrefix(view.refs.payloadReq, Boolean(seed.bodyMeta.required));

    if (seed.bodyMeta.node && view.refs.payloadSchemaBtn) {
      const jumpIcon = icon("arrow-up-right");
      if (jumpIcon) view.refs.payloadSchemaBtn.append(jumpIcon);
      view.refs.payloadSchemaBtn.append(document.createTextNode(String(seed.bodyMeta.node.name)));
      view.refs.payloadSchemaBtn.hidden = false;
    }

    const editor = view.refs.payloadEditor;
    editor.setAttribute("contenteditable", "plaintext-only");
    editor.setAttribute("spellcheck", "false");
    editor.setAttribute("autocorrect", "off");
    editor.setAttribute("autocapitalize", "off");
    editor.textContent = savedDraft?.bodyText !== undefined ? savedDraft.bodyText : seed.bodySeed;
    view.refs.payloadWrap.hidden = false;
    if (/json/i.test(String(seed.bodyMeta.mediaType || ""))) {
      attachJsonHighlight(editor);
    }
  }

  if (!ctx.hasDispatchedOnce) {
    ctx.markDispatchedOnce();
    runLiveValidate();
  } else {
    lastWireFrame = String(ctx.initialWireFrame || "");
    if (Array.isArray(ctx.initialIssues)) applyInputDiagnostics(ctx.initialIssues);
  }
}
