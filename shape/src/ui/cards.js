/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { highlightJson, renderInlineMarkdown } from "../core/highlight.js";
import { cloneTemplate, create, wire } from "../core/mount.js";
import { icon } from "../core/svg.js";
import { colorForMethod, colorForNodeKind, colorForStatus } from "../ingesters/colors.js";
import { buildOutcomeCard, syncRequestCardDiagnostics } from "./card-outcomes.js";

export {
  buildOutcomeCard,
  colorForNodeKind as kindColor,
  colorForMethod as methodColor,
  colorForStatus as statusColor,
  syncRequestCardDiagnostics
};

/**
 * Stamp uniform [req] / [opt] obligation badge state onto a badge element.
 * @param {HTMLElement} el
 * @param {boolean} required
 */
export function applyReqPrefix(el, required) {
  el.textContent = required ? "req" : "opt";
  if (required) el.dataset.color = "red";
  else delete el.dataset.color;
}

/**
 * @typedef {{
 *   roleLabel?: string,
 *   roleColor?: string,
 *   required?: boolean,
 *   mediaType?: string,
 *   isRequestSchema?: boolean
 * }} NodeCardMeta
 */

/**
 * @param {any} node
 * @param {(nodeIdx: number) => void} onJumpNode
 * @param {NodeCardMeta} [meta]
 */
export function buildNodeCard(node, onJumpNode, meta = {}) {
  const { root, refs } = cloneTemplate("tpl-node-card", {
    kind: node.kind.toUpperCase(),
    name: node.name
  });

  if (meta.isRequestSchema) {
    root.dataset.requestSchema = "true";
  }

  refs.kind.dataset.color = colorForNodeKind(node.kind);

  if (meta.roleLabel && refs.roleBadge) {
    refs.roleBadge.textContent = meta.roleLabel;
    refs.roleBadge.dataset.color = meta.roleColor || "blue";
    refs.roleBadge.hidden = false;
  }

  if (meta.required !== undefined) {
    const reqChip = create("span", "sh-badge sh-req-prefix mono");
    applyReqPrefix(reqChip, Boolean(meta.required));
    refs.facets.append(reqChip);
  }

  if (meta.mediaType) {
    const mediaChip = create("span", "sh-badge mono", meta.mediaType);
    mediaChip.dataset.color = "cyan";
    refs.facets.append(mediaChip);
  }

  if (node.summary) {
    refs.summary.replaceChildren(renderInlineMarkdown(String(node.summary)));
    refs.summary.hidden = false;
  }

  for (const f of node.facets || []) {
    refs.facets.append(create("span", "sh-badge mono", String(f.k) + "=" + String(f.v)));
  }

  /**
   * @param {number} idx
   * @param {string} label
   */
  const makeJumpBtn = (idx, label) => {
    const btn = create("button", "sh-ref-btn mono");
    btn.type = "button";
    btn.dataset.action = "jump-node";
    btn.dataset.nodeIdx = String(idx);
    const arrow = icon("arrow-up-right");
    if (arrow) btn.append(arrow);
    btn.append(document.createTextNode(label));
    return btn;
  };

  if (node.kind === "struct" && node.fields.length > 0) {
    const list = create("div", "sh-prop-list");
    for (const f of node.fields) {
      const row = cloneTemplate("tpl-field-row", { name: f.name, notes: "" });
      if (row.root instanceof HTMLElement) {
        row.root.dataset.fieldName = String(f.name);
      }
      applyReqPrefix(row.refs.reqBadge, Boolean(f.required));

      if (f.targetKind === "scalar") {
        row.refs.typeCell.append(create("span", "mono", f.targetName));
      } else {
        row.refs.typeCell.append(makeJumpBtn(f.targetIdx, f.targetName));
      }

      if (f.summary && String(f.summary).trim() && row.refs.notes) {
        row.refs.notes.replaceChildren(renderInlineMarkdown(String(f.summary)));
        row.refs.notes.hidden = false;
      }
      list.append(row.fragment);
    }
    refs.body.append(list);
  } else if (node.kind === "enum") {
    const wrap = create("div", "sh-wrap-row-tight");
    for (const val of node.values) {
      const chip = create("code", "sh-badge mono", val);
      chip.dataset.color = "teal";
      wrap.append(chip);
    }
    refs.body.append(wrap);
  } else if (node.kind === "union") {
    const wrap = create("div", "sh-wrap-row");
    for (const v of node.variants) wrap.append(makeJumpBtn(v.idx, String(v.name) + " (" + String(v.kind) + ")"));
    refs.body.append(wrap);
  } else if (node.kind === "array" && node.itemTarget) {
    const p = create("p", "", "Array of ");
    p.append(makeJumpBtn(node.itemTarget.idx, node.itemTarget.name));
    refs.body.append(p);
  }

  if (node.sample !== undefined) {
    refs.sample.classList.add("sh-code");
    refs.sample.replaceChildren(highlightJson(JSON.stringify(node.sample, null, 2)));
    refs.sampleWrap.hidden = false;
  }

  wire(root, {
    "jump-node": (_ev, el) => onJumpNode(Number(el.dataset.nodeIdx))
  });

  return root;
}
