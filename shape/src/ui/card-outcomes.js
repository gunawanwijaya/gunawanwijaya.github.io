/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { renderInlineMarkdown } from "../core/highlight.js";
import { cloneTemplate, create } from "../core/mount.js";
import { icon } from "../core/svg.js";
import { colorForStatus } from "../ingesters/colors.js";
import { applyReqPrefix, buildNodeCard } from "./cards.js";

/**
 * Unidirectionally project live payload validation issues onto the Left Request Schema card.
 * @param {ParentNode} container
 * @param {Array<{ severity: string, path: string, msg: string }>} issues
 */
export function syncRequestCardDiagnostics(container, issues) {
  const card = container.querySelector('[data-request-schema="true"]');
  if (!(card instanceof HTMLElement)) return;

  for (const old of card.querySelectorAll(".sh-field-diag")) old.remove();
  for (const rowEl of card.querySelectorAll("[data-diag]")) {
    if (rowEl instanceof HTMLElement) delete rowEl.dataset.diag;
  }

  const bodyIssues = (Array.isArray(issues) ? issues : []).filter(
    (iss) => iss.path === "body" || iss.path.startsWith("body.") || iss.path.startsWith("body[")
  );
  if (bodyIssues.length === 0) return;

  /** @type {Map<string, Array<{ severity: string, path: string, msg: string }>>} */
  const byField = new Map();
  /** @type {Array<{ severity: string, path: string, msg: string }>} */
  const unmapped = [];

  for (const iss of bodyIssues) {
    const m = iss.path.match(/^body\.([^.[\s]+)/);
    const fieldName = m ? m[1] : "";
    const row = fieldName ? card.querySelector(`[data-field-name="${CSS.escape(fieldName)}"]`) : null;
    if (row && fieldName) {
      const list = byField.get(fieldName) || [];
      list.push(iss);
      byField.set(fieldName, list);
    } else {
      unmapped.push(iss);
    }
  }

  for (const [fieldName, list] of byField.entries()) {
    const row = card.querySelector(`[data-field-name="${CSS.escape(fieldName)}"]`);
    if (!(row instanceof HTMLElement)) continue;
    const hasErr = list.some((i) => i.severity === "err");
    row.dataset.diag = hasErr ? "err" : "warn";

    const ident = row.querySelector(".sh-ident-cell");
    if (ident) {
      const badge = create("span", "sh-badge sh-field-diag mono");
      badge.dataset.color = hasErr ? "red" : "amber";
      badge.title = list.map((i) => `${i.path}: ${i.msg}`).join("\n");
      const svg = icon(hasErr ? "x" : "alert", { label: badge.title });
      if (svg) badge.append(svg);
      if (list.length > 1) badge.append(document.createTextNode(String(list.length)));
      ident.append(badge);
    }
  }

  if (unmapped.length > 0) {
    const facets = card.querySelector('[data-ref="facets"]');
    if (facets) {
      const hasErr = unmapped.some((i) => i.severity === "err");
      const badge = create("span", "sh-badge sh-field-diag mono");
      badge.dataset.color = hasErr ? "red" : "amber";
      badge.title = unmapped.map((i) => `${i.path}: ${i.msg}`).join("\n");
      const svg = icon(hasErr ? "x" : "alert", { label: badge.title });
      if (svg) badge.append(svg);
      badge.append(document.createTextNode(String(unmapped.length)));
      facets.prepend(badge);
    }
  }
}

/**
 * @param {HTMLElement} badgeEl
 * @param {string} code
 * @param {boolean} active
 */
function paintOutcomeCodeBadge(badgeEl, code, active) {
  badgeEl.replaceChildren();
  if (active) {
    const chk = icon("check", { label: "Active reply state" });
    if (chk) badgeEl.append(chk);
  }
  badgeEl.append(document.createTextNode("HTTP " + String(code)));
}

/**
 * Build an exclusive outcome branch card (`HTTP 201`, media type, headers, and schema).
 * Uses explicit JS mutual exclusion rather than `<details name="...">` to avoid
 * Chromium compositor culling/scroll bugs inside flex scroll containers.
 *
 * @param {any} out
 * @param {(nodeIdx: number) => void} onJumpNode
 * @param {{
 *   groupName: string,
 *   open?: boolean,
 *   isActiveReply?: boolean,
 *   collapsible?: boolean,
 *   onSelectOutcome?: () => void
 * }} opts
 */
export function buildOutcomeCard(out, onJumpNode, opts) {
  const card = cloneTemplate("tpl-outcome-card", { summary: "" });
  paintOutcomeCodeBadge(card.refs.codeBadge, String(out.code), Boolean(opts.isActiveReply));

  if (out.summary && card.refs.summary) {
    card.refs.summary.replaceChildren(renderInlineMarkdown(String(out.summary)));
  }

  const tone = colorForStatus(out.code, out.isError);
  card.refs.codeBadge.dataset.color = tone;
  if (out.mediaType) {
    card.refs.mediaBadge.textContent = out.mediaType;
    card.refs.mediaBadge.hidden = false;
  }
  card.refs.streamBadge.hidden = !out.streaming;

  if (out.headers && out.headers.length > 0) {
    for (const h of out.headers) {
      const chip = create("span", "sh-ident-cell");
      const reqBadge = create("span", "sh-badge sh-req-prefix mono");
      applyReqPrefix(reqBadge, Boolean(h.required));
      const hdrBadge = create("span", "sh-badge mono", "Header: " + String(h.name) + " (" + String(h.typeName) + ")");
      hdrBadge.dataset.color = "yellow";
      chip.append(reqBadge, hdrBadge);
      card.refs.headersWrap.append(chip);
    }
    card.refs.headersWrap.hidden = false;
  }

  if (out.node) {
    card.refs.schemaSlot.append(
      buildNodeCard(out.node, onJumpNode, {
        roleLabel: "RESPONSE " + String(out.code),
        roleColor: tone
      })
    );
  } else {
    card.refs.schemaSlot.append(create("span", "sh-muted-cell", "Empty response body"));
  }

  if (opts.collapsible === false && card.root instanceof HTMLDetailsElement) {
    const article = create("article", card.root.className);
    article.dataset.static = "true";
    const sumEl = card.root.querySelector(":scope > summary");
    if (sumEl) {
      const head = create("div", sumEl.className);
      head.append(...sumEl.childNodes);
      sumEl.replaceWith(head);
    }
    article.append(...card.root.childNodes);
    return article;
  }

  if (card.root instanceof HTMLDetailsElement) {
    const detailsEl = card.root;
    detailsEl.removeAttribute("name");
    detailsEl.dataset.outcomeGroup = opts.groupName;
    detailsEl.dataset.outcomeCode = String(out.code);
    if (opts.open) detailsEl.setAttribute("open", "");

    const summaryEl = detailsEl.querySelector(":scope > summary");
    if (summaryEl) {
      summaryEl.addEventListener("click", (ev) => {
        ev.preventDefault();
        if (detailsEl.open) return;

        const parent = detailsEl.parentElement;
        if (parent) {
          for (const sib of parent.querySelectorAll(`details.sh-outcome[data-outcome-group="${opts.groupName}"]`)) {
            if (!(sib instanceof HTMLDetailsElement)) continue;
            const isTarget = sib === detailsEl;
            sib.open = isTarget;
            const badge = sib.querySelector('[data-ref="codeBadge"]');
            if (badge instanceof HTMLElement) {
              paintOutcomeCodeBadge(badge, sib.dataset.outcomeCode || "", isTarget);
            }
          }
          if (parent instanceof HTMLElement) {
            const maxScroll = Math.max(0, parent.scrollHeight - parent.clientHeight);
            if (parent.scrollTop > maxScroll) parent.scrollTop = maxScroll;
          }
        }

        if (typeof opts.onSelectOutcome === "function") opts.onSelectOutcome();
      });
    }
  }

  return card.fragment;
}
