/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { attachJsonHighlight } from "../core/highlight.js";
import { cloneTemplate, create, mount } from "../core/mount.js";
import { icon } from "../core/svg.js";
import { applyReqPrefix, methodColor, statusColor } from "./cards.js";
import { executeInterceptedNetworkFetch } from "./net.js";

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
 * Collapse whitespace and clamp long option labels while keeping full copy in `title`.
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
    const empty = create("div", "sh-scroll");
    empty.append(create("article", "sh-card", "No operations or webhooks declared in contract."));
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
  const outcomes = Array.isArray(seed.outcomes) ? seed.outcomes : [];
  const firstOkIdx = outcomes.findIndex((/** @type {any} */ o) => !o.isError);
  let selectedOutcomeIdx = firstOkIdx >= 0 ? firstOkIdx : 0;

  /** @type {Map<string, HTMLInputElement>} */
  const bindingInputs = new Map();
  let dispatching = false;

  /** @param {boolean} userInitiated */
  const fireDispatch = async (userInitiated) => {
    if (dispatching || mountTokens.get(container) !== token) return;
    dispatching = true;
    try {
      /** @type {Record<string, string>} */
      const bindings = {};
      for (const [name, inp] of bindingInputs.entries()) bindings[name] = inp.value;

      const authInput = /** @type {HTMLInputElement} */ (view.refs.authInput);
      const authToken = !view.refs.authWrap.hidden ? authInput.value : "";
      const bodyText = !view.refs.payloadWrap.hidden ? (view.refs.payloadEditor.textContent || "") : "";

      const res = await ctx.rpc("wire.dispatch", {
        direction: activeDir,
        opIdx: currentIdx,
        draft: { authToken, bindings, bodyText }
      });

      const net = await executeInterceptedNetworkFetch(seed, bindings, authToken, bodyText, selectedOutcomeIdx);
      if (mountTokens.get(container) === token) {
        ctx.onDispatched({ ...res, net, userInitiated });
      }
    } finally {
      dispatching = false;
    }
  };

  const view = mount("tpl-composer", container, {
    handlers: {
      dispatch: () => fireDispatch(true),
      "pick-outcome": (_ev, btn) => {
        selectedOutcomeIdx = Number(btn.dataset.outcomeIdx || 0);
        for (const p of view.refs.outcomeStrip.children) {
          p.setAttribute("aria-checked", String(p === btn));
        }
      }
    }
  });

  view.node.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
      ev.preventDefault();
      fireDispatch(true);
    }
  });

  const sendSvg = icon(isHook ? "bolt" : "send");
  if (sendSvg) view.refs.sendIcon.replaceChildren(sendSvg);

  const caretA = icon("chevron");
  if (caretA) view.refs.pickerCaret.replaceChildren(caretA);

  const activeOpColor = isHook ? "purple" : methodColor(seed.method);
  view.refs.dirBadge.textContent = isHook ? "SYNTHETIC WEBHOOK" : "CLIENT REQUEST";
  view.refs.dirBadge.dataset.color = activeOpColor;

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

  // Count duplicate status codes so we only append media subtype when disambiguation is needed
  /** @type {Map<string, number>} */
  const codeFreq = new Map();
  for (const o of outcomes) {
    const k = String(o.code);
    codeFreq.set(k, (codeFreq.get(k) || 0) + 1);
  }

  outcomes.forEach((/** @type {any} */ o, /** @type {number} */ idx) => {
    const codeStr = String(o.code);
    const dup = (codeFreq.get(codeStr) || 0) > 1 && o.mediaType;
    const shortMedia = dup ? " " + String(o.mediaType).split("/").pop() : "";
    const pill = create("button", "sh-pill mono", codeStr + shortMedia);
    pill.type = "button";
    pill.setAttribute("role", "radio");
    pill.dataset.action = "pick-outcome";
    pill.dataset.outcomeIdx = String(idx);
    pill.dataset.color = statusColor(o.code, o.isError);
    pill.setAttribute("aria-checked", String(idx === selectedOutcomeIdx));

    const summary = String(o.summary || "Valid state").replace(/\s+/g, " ").trim();
    const mediaPart = o.mediaType ? " (" + String(o.mediaType) + ")" : "";
    pill.title = "HTTP " + codeStr + " \u2014 " + summary + mediaPart;
    view.refs.outcomeStrip.append(pill);
  });

  if (seed.auth.length > 0) {
    view.refs.authLabel.textContent = "Auth Credential (" + seed.auth.join(" | ") + ")";
    view.refs.authWrap.hidden = false;
  }

  if (seed.bindings.length > 0) {
    for (const b of seed.bindings) {
      const row = cloneTemplate("tpl-binding-row", { loc: b.in, name: b.name, type: b.typeName });
      applyReqPrefix(row.refs.reqBadge, Boolean(b.required));
      const inp = /** @type {HTMLInputElement} */ (row.refs.input);
      inp.name = "binding-" + String(b.in) + "-" + String(b.name);
      inp.autocomplete = "off";
      inp.value = seed.bindingDefaults[b.name] || "";
      inp.setAttribute("aria-label", String(b.in) + " parameter " + String(b.name));
      bindingInputs.set(b.name, inp);
      view.refs.bindingsBody.append(row.fragment);
    }
    view.refs.bindingsWrap.hidden = false;
  }

  if (seed.bodyMeta) {
    view.refs.payloadLabel.textContent = "Plaintext Payload (" + String(seed.bodyMeta.mediaType) + ")";
    applyReqPrefix(view.refs.payloadReq, Boolean(seed.bodyMeta.required));
    const editor = view.refs.payloadEditor;
    editor.setAttribute("contenteditable", "plaintext-only");
    editor.setAttribute("spellcheck", "false");
    editor.textContent = seed.bodySeed;
    view.refs.payloadWrap.hidden = false;
    if (/json/i.test(String(seed.bodyMeta.mediaType || ""))) {
      attachJsonHighlight(editor);
    }
  }

  if (!ctx.hasDispatchedOnce) {
    ctx.markDispatchedOnce();
    fireDispatch(false);
  }
}
