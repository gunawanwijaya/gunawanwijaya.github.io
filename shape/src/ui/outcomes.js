/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { highlightHttp } from "../core/highlight.js";
import { cloneTemplate, create, mount } from "../core/mount.js";
import { applyReqPrefix, buildOutcomeCard } from "./cards.js";

let echoInstanceSeq = 0;

/**
 * @param {Element} container
 * @param {any} dispatchState
 * @param {(nodeIdx: number) => void} onJumpNode
 */
export function mountEchoOutcomesView(container, dispatchState, onJumpNode) {
  if (!dispatchState || !dispatchState.echo) {
    const empty = create("div", "sh-scroll");
    empty.append(
      create(
        "article",
        "sh-card",
        "Send an Operation or Webhook over the local wire to inspect bindings, DevTools Network capture, and exclusive response outcomes."
      )
    );
    container.replaceChildren(empty);
    return;
  }

  const outcomeGroupName = "echo-outcomes-" + String(++echoInstanceSeq);
  const { echo, seed, net } = dispatchState;
  const errCount = echo.issues.filter((/** @type {any} */ i) => i.severity === "err").length;
  const isHook = echo.direction === "webhook";

  const view = mount("tpl-echo-view", container, {
    fields: {
      statusBadge: errCount ? String(errCount) + " CONTRACT ERRORS" : "WIRE CONFORMANT",
      opId: echo.opId,
      dirLabel: String(echo.direction).toUpperCase() + " ECHO",
      matrixHeader: "Exclusive Outcome State Matrix (1 of " + String(seed.outcomes.length) + " returned per call)"
    }
  });
  view.refs.statusBadge.dataset.color = errCount ? "red" : "green";
  view.refs.dirLabel.dataset.color = isHook ? "purple" : "indigo";
  view.refs.wireFrame.classList.add("sh-code");
  view.refs.wireFrame.replaceChildren(highlightHttp(String(echo.wireFrame || "")));

  if (net) {
    view.refs.netBadge.textContent = net.intercepted
      ? "SW Network: HTTP " + String(net.status) + " (" + String(net.elapsedMs) + "ms)"
      : "Normal-reload (F5) to attach SW Network capture";
    view.refs.netBadge.dataset.color = net.intercepted ? "blue" : "amber";
    view.refs.netBadge.hidden = false;
  }

  if (echo.boundEntries.length > 0) {
    for (const b of echo.boundEntries) {
      const row = cloneTemplate("tpl-bound-row", { loc: b.loc, name: b.name, val: b.value, entity: b.entity });
      applyReqPrefix(row.refs.reqBadge, Boolean(b.required));
      row.refs.entity.dataset.color = b.ok ? "green" : "red";
      view.refs.boundBody.append(row.fragment);
    }
    view.refs.boundWrap.hidden = false;
  }

  if (echo.issues.length > 0) {
    for (const iss of echo.issues) {
      const row = create("div", "sh-issue");
      row.dataset.color = iss.severity === "err" ? "red" : "amber";
      const strong = create("strong", "mono", String(iss.path) + ": ");
      row.append(strong, document.createTextNode(iss.msg));
      view.refs.issuesWrap.append(row);
    }
    view.refs.issuesWrap.hidden = false;
  }

  const outcomes = Array.isArray(seed.outcomes) ? seed.outcomes : [];
  const activeReplyIdx = Math.max(
    0,
    outcomes.findIndex((/** @type {any} */ o) => net && String(o.code) === String(net.selectedCode))
  );

  outcomes.forEach((/** @type {any} */ out, /** @type {number} */ idx) => {
    const isSelectedReply = Boolean(net && String(out.code) === String(net.selectedCode));
    view.refs.list.append(
      buildOutcomeCard(out, onJumpNode, {
        groupName: outcomeGroupName,
        open: idx === activeReplyIdx,
        isActiveReply: isSelectedReply
      })
    );
  });
}
