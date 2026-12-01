/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { highlightHttp } from "../core/highlight.js";
import { cloneTemplate, create, mount } from "../core/mount.js";
import { icon } from "../core/svg.js";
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
  const warnCount = echo.issues.filter((/** @type {any} */ i) => i.severity === "warn").length;
  const isHook = echo.direction === "webhook";

  const view = mount("tpl-echo-view", container, {
    fields: {
      opId: echo.opId,
      matrixHeader: "Exclusive Outcome State Matrix (1 of " + String(seed.outcomes.length) + " returned per call)"
    },
    handlers: {
      "reload-sw": () => location.reload()
    }
  });

  const statusBadge = view.refs.statusBadge;
  if (errCount > 0) {
    statusBadge.dataset.color = "red";
    statusBadge.title = `${errCount} contract ${errCount === 1 ? "error" : "errors"}`;
    const xSvg = icon("x", { label: statusBadge.title });
    if (xSvg) statusBadge.append(xSvg);
    statusBadge.append(document.createTextNode(String(errCount)));
  } else if (warnCount > 0) {
    statusBadge.dataset.color = "amber";
    statusBadge.title = `Wire conformant (${warnCount} ${warnCount === 1 ? "warning" : "warnings"})`;
    const alertSvg = icon("alert", { label: statusBadge.title });
    if (alertSvg) statusBadge.append(alertSvg);
    statusBadge.append(document.createTextNode(String(warnCount)));
  } else {
    statusBadge.dataset.color = "green";
    statusBadge.title = "Wire conformant";
    const okSvg = icon("check", { label: "Wire conformant" });
    if (okSvg) statusBadge.append(okSvg);
  }

  const dirLabel = view.refs.dirLabel;
  dirLabel.dataset.color = isHook ? "purple" : "indigo";
  dirLabel.title = isHook ? "Synthetic webhook echo" : "Client request echo";
  const dirSvg = icon(isHook ? "bolt" : "send");
  if (dirSvg) dirLabel.append(dirSvg);
  dirLabel.append(document.createTextNode(isHook ? "HOOK" : "REQ"));

  view.refs.wireFrame.classList.add("sh-code");
  view.refs.wireFrame.replaceChildren(highlightHttp(String(echo.wireFrame || "")));

  if (net) {
    if (net.intercepted) {
      const boltSvg = icon("bolt");
      if (boltSvg) view.refs.netBadge.append(boltSvg);
      view.refs.netBadge.append(document.createTextNode(`${net.status} \u00b7 ${net.elapsedMs}ms`));
      view.refs.netBadge.title = `Service Worker intercepted HTTP ${net.status} in ${net.elapsedMs}ms`;
      view.refs.netBadge.dataset.color = "blue";
      view.refs.netBadge.hidden = false;
    } else if (view.refs.swReloadBtn) {
      const refSvg = icon("refresh");
      if (refSvg && view.refs.swReloadIcon) view.refs.swReloadIcon.replaceChildren(refSvg);
      view.refs.swReloadBtn.hidden = false;
    }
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
      const issIcon = icon(iss.severity === "err" ? "x" : "alert");
      if (issIcon) row.append(issIcon);
      const body = create("span");
      body.append(create("strong", "mono", String(iss.path) + ": "), document.createTextNode(iss.msg));
      row.append(body);
      view.refs.issuesWrap.append(row);
    }
    view.refs.issuesWrap.hidden = false;
  }

  const outcomes = Array.isArray(seed.outcomes) ? seed.outcomes : [];
  const activeReplyIdx = Math.max(
    0,
    outcomes.findIndex((/** @type {any} */ o) => net && String(o.code) === String(net.selectedCode))
  );
  const canCollapse = outcomes.length > 1;

  outcomes.forEach((/** @type {any} */ out, /** @type {number} */ idx) => {
    const isSelectedReply = Boolean(net && String(out.code) === String(net.selectedCode));
    view.refs.list.append(
      buildOutcomeCard(out, onJumpNode, {
        groupName: outcomeGroupName,
        open: idx === activeReplyIdx,
        isActiveReply: isSelectedReply,
        collapsible: canCollapse
      })
    );
  });
}
