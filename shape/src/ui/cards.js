/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { highlightJson, renderInlineMarkdown } from "../core/highlight.js";
import { cloneTemplate, create, wire } from "../core/mount.js";
import { icon } from "../core/svg.js";
import { colorForMethod, colorForNodeKind, colorForStatus } from "../ingesters/colors.js";

export { colorForNodeKind as kindColor, colorForMethod as methodColor, colorForStatus as statusColor };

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
 *   mediaType?: string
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
    const hasNotes = node.fields.some((/** @type {any} */ f) => Boolean(f.summary && String(f.summary).trim()));
    const table = create("table", "sh-table");
    const thead = create("thead");
    const headTr = create("tr");
    const cols = hasNotes ? ["Field", "Type", "Notes"] : ["Field", "Type"];
    for (const col of cols) {
      const th = create("th", "", col);
      th.scope = "col";
      headTr.append(th);
    }
    thead.append(headTr);

    const tbody = create("tbody");
    for (const f of node.fields) {
      const row = cloneTemplate("tpl-field-row", { name: f.name, notes: "" });
      applyReqPrefix(row.refs.reqBadge, Boolean(f.required));

      if (f.targetKind === "scalar") {
        row.refs.typeCell.append(create("span", "mono", f.targetName));
      } else {
        row.refs.typeCell.append(makeJumpBtn(f.targetIdx, f.targetName));
      }

      const notesCell = row.refs.notes instanceof HTMLTableCellElement ? row.refs.notes : row.refs.notes?.closest("td");
      if (!hasNotes) {
        notesCell?.remove();
      } else if (f.summary && row.refs.notes) {
        row.refs.notes.replaceChildren(renderInlineMarkdown(String(f.summary)));
      }
      tbody.append(row.fragment);
    }
    table.append(thead, tbody);
    refs.body.append(table);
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

/**
 * Build an exclusive outcome branch card (`HTTP 201`, media type, headers, and schema).
 * Renders as a collapsible `<details>` accordion by default, or a static `<article>` when `collapsible: false`.
 *
 * @param {any} out
 * @param {(nodeIdx: number) => void} onJumpNode
 * @param {{ groupName: string, open?: boolean, isActiveReply?: boolean, collapsible?: boolean }} opts
 */
export function buildOutcomeCard(out, onJumpNode, opts) {
  const card = cloneTemplate("tpl-outcome-card", { summary: "" });

  if (opts.isActiveReply) {
    const chk = icon("check", { label: "Active reply" });
    if (chk) card.refs.codeBadge.append(chk);
  }
  card.refs.codeBadge.append(document.createTextNode("HTTP " + String(out.code)));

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
    card.root.name = opts.groupName;
    card.root.open = Boolean(opts.open);
  }

  return card.fragment;
}
