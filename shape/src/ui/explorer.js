/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { highlightJson, renderInlineMarkdown } from "../core/highlight.js";
import { cloneTemplate, create, mount, wire } from "../core/mount.js";
import { icon } from "../core/svg.js";
import { buildNodeCard, buildOutcomeCard, methodColor } from "./cards.js";
import { attachSplitResizer } from "./resizer.js";
import { createVirtualTree } from "./vtree.js";

let explorerInstanceSeq = 0;

/**
 * @param {number} n
 * @param {string} singular
 * @param {string} [plural]
 */
function pluralize(n, singular, plural = singular + "s") {
  return String(n) + " " + (n === 1 ? singular : plural);
}

/**
 * @param {Element} container
 * @param {any} ctx
 */
export function mountExplorerView(container, ctx) {
  const outcomeGroupName = "explorer-outcomes-" + String(++explorerInstanceSeq);

  const view = mount("tpl-explorer", container, {
    handlers: {
      "filter-group": (_ev, btn) => {
        ctx.group = btn.dataset.group;
        for (const p of view.refs.pills.children) {
          p.setAttribute("aria-pressed", String(p === btn));
        }
        view.refs.viewport.scrollTop = 0;
        tree.refreshWindow(true, 0);
      },
      "pick-row": (_ev, rowEl) => {
        const item = tree.getRowAtSlot(Number(rowEl.dataset.slot));
        if (!item) return;
        view.refs.viewport.focus({ preventScroll: true });
        ctx.onSelectRow(item);
        tree.paintPool();
        inspectTarget(item.refKind, item.refIdx, false);
      }
    }
  });

  const splitMode = ctx.splitMode === "vertical" ? "vertical" : "horizontal";
  view.node.dataset.split = splitMode;

  const searchInput = /** @type {HTMLInputElement} */ (view.refs.search);
  searchInput.value = ctx.query || "";

  const counts = ctx.counts || {};
  const groups = ["all", ...(ctx.groups || ["endpoints", "operations", "webhooks", "schemas", "auth"])];
  for (const g of groups) {
    const pill = create("button", "sh-pill");
    pill.type = "button";
    pill.dataset.action = "filter-group";
    pill.dataset.group = g;
    pill.setAttribute("aria-pressed", String(ctx.group === g));
    pill.append(document.createTextNode(g));

    if (g !== "all" && typeof counts[g] === "number") {
      const n = counts[g];
      if (n === 0) pill.dataset.empty = "true";
      pill.append(create("span", "sh-pill-count mono", String(n)));
    }
    view.refs.pills.append(pill);
  }

  const tree = createVirtualTree(view.refs.viewport, view.refs.spacer, ctx);

  if (view.refs.resizer) {
    let paneWidth = window.innerWidth;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w) paneWidth = w;
    });
    ro.observe(view.node);

    const getAxis = () => (splitMode === "vertical" || paneWidth < 680 ? "row" : "col");
    const defaultPct = splitMode === "vertical" ? 42 : 34;
    attachSplitResizer(view.node, view.refs.resizer, getAxis, "shape-exp-ratio-" + splitMode, defaultPct, () =>
      tree.refreshWindow(false)
    );
  }

  let inspectToken = 0;

  /**
   * @param {string} refKind
   * @param {number} refIdx
   * @param {boolean} [userInitiated]
   */
  async function inspectTarget(refKind, refIdx, userInitiated = false) {
    const myToken = ++inspectToken;
    const res = await ctx.rpc("inspect", { refKind, refIdx });
    if (!res || myToken !== inspectToken) return;
    if (typeof ctx.onInspected === "function") ctx.onInspected(res, userInitiated);
    /** @type {Array<Node>} */
    const nodes = [];

    if (res.kind === "node") {
      nodes.push(
        create("div", "sh-field-label sh-matrix-hdr sh-mb-0", "Contract Schema Definition"),
        buildNodeCard(res.data, (tIdx) => inspectTarget("node", tIdx, true), { roleLabel: "SCHEMA", roleColor: "blue" })
      );
    } else if (res.kind === "operation" || res.kind === "webhook") {
      const isHook = res.kind === "webhook";
      const op = res.data;

      nodes.push(
        create("div", "sh-field-label sh-matrix-hdr sh-mb-0", isHook ? "Webhook Event Contract" : "Operation Contract")
      );

      const summary = cloneTemplate("tpl-op-summary", {
        method: op.method,
        path: op.path,
        opId: op.id,
        summary: ""
      });
      if (ctx.hideOpenComposer && summary.refs.openBtn) {
        summary.refs.openBtn.hidden = true;
      } else {
        const arrowSvg = icon("arrow-right");
        if (arrowSvg && summary.refs.openIcon) summary.refs.openIcon.replaceChildren(arrowSvg);
      }

      if (op.summary && summary.refs.summary) {
        summary.refs.summary.replaceChildren(renderInlineMarkdown(String(op.summary)));
      }
      summary.refs.method.dataset.color = isHook ? "purple" : methodColor(op.method);

      const bindChip = create("span", "sh-badge", pluralize(op.bindings.length, "binding"));
      bindChip.dataset.color = "cyan";
      const bodyChip = create("span", "sh-badge", op.bodyMeta ? op.bodyMeta.mediaType : "no body");
      if (op.bodyMeta) bodyChip.dataset.color = "amber";
      const outChip = create("span", "sh-badge", pluralize(op.outcomes.length, "exclusive outcome"));
      outChip.dataset.color = "teal";

      summary.refs.metaBadges.append(bindChip, bodyChip, outChip);
      wire(summary.root, { "open-composer": () => ctx.onOpenComposer(isHook ? "webhook" : "request", res.idx) });
      nodes.push(summary.root);

      if (op.bodyMeta && op.bodyMeta.node) {
        nodes.push(
          create(
            "div",
            "sh-field-label sh-matrix-hdr sh-mb-0",
            isHook ? "Webhook Payload Schema" : "Request Payload Schema"
          ),
          buildNodeCard(op.bodyMeta.node, (tIdx) => inspectTarget("node", tIdx, true), {
            roleLabel: isHook ? "WEBHOOK PAYLOAD" : "REQUEST BODY",
            roleColor: isHook ? "purple" : "amber",
            required: op.bodyMeta.required,
            mediaType: op.bodyMeta.mediaType,
            isRequestSchema: true
          })
        );
      }

      const outcomes = Array.isArray(op.outcomes) ? op.outcomes : [];
      if (outcomes.length > 0) {
        nodes.push(
          create(
            "div",
            "sh-field-label sh-matrix-hdr sh-mb-0",
            "Exclusive Response Outcomes (1 of " + String(outcomes.length) + " per call)"
          )
        );
        const firstOkIdx = outcomes.findIndex((/** @type {any} */ o) => !o.isError);
        const fallbackIdx = firstOkIdx >= 0 ? firstOkIdx : 0;
        const currentOutIdx = typeof ctx.getSelectedOutcomeIdx === "function"
          ? ctx.getSelectedOutcomeIdx(outcomes.length, fallbackIdx)
          : fallbackIdx;
        const canCollapse = outcomes.length > 1;

        outcomes.forEach((/** @type {any} */ out, /** @type {number} */ idx) => {
          nodes.push(
            buildOutcomeCard(out, (tIdx) => inspectTarget("node", tIdx, true), {
              groupName: outcomeGroupName,
              open: idx === currentOutIdx,
              isActiveReply: idx === currentOutIdx,
              collapsible: canCollapse,
              onSelectOutcome: () => {
                if (typeof ctx.onSelectOutcome === "function") ctx.onSelectOutcome(idx);
              }
            })
          );
        });
      }
    } else {
      const card = create("article", "sh-card");
      const pre = create("pre", "sh-editable sh-code mono");
      pre.replaceChildren(highlightJson(JSON.stringify(res.data, null, 2)));
      card.append(pre);
      nodes.push(card);
    }

    view.refs.detail.scrollTop = 0;
    view.refs.detail.replaceChildren(...nodes);
    if (typeof ctx.onDetailMounted === "function") ctx.onDetailMounted(view.refs.detail);
  }

  searchInput.addEventListener("input", () => {
    ctx.query = searchInput.value;
    view.refs.viewport.scrollTop = 0;
    tree.refreshWindow(true, 0);
  });

  searchInput.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      tree.selectRelative(ev.key === "ArrowDown" ? 1 : -1).then((item) => {
        if (!item) return;
        ctx.onSelectRow(item);
        tree.paintPool();
        inspectTarget(item.refKind, item.refIdx, false);
      });
    } else if (ev.key === "Escape" && searchInput.value) {
      searchInput.value = "";
      ctx.query = "";
      view.refs.viewport.scrollTop = 0;
      tree.refreshWindow(true, 0);
    }
  });

  view.refs.viewport.tabIndex = 0;
  view.refs.viewport.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      tree.selectRelative(ev.key === "ArrowDown" ? 1 : -1).then((item) => {
        if (!item) return;
        ctx.onSelectRow(item);
        tree.paintPool();
        inspectTarget(item.refKind, item.refIdx, false);
      });
    }
  });

  view.refs.viewport.addEventListener("scroll", () => tree.refreshWindow(false), { passive: true });

  tree.refreshWindow(true, 0).then(() => {
    if (ctx.initialInspect) {
      inspectTarget(ctx.initialInspect.refKind, ctx.initialInspect.refIdx, false);
    } else {
      const first = tree.getRowAtSlot(0);
      if (first) {
        ctx.onSelectRow(first);
        tree.paintPool();
        inspectTarget(first.refKind, first.refIdx, false);
      }
    }
  });

  return view;
}
