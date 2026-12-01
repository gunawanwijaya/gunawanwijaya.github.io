/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import { renderHighlightedWire } from "../core/highlight.js";
import { create, mount } from "../core/mount.js";
import { icon } from "../core/svg.js";

/**
 * @param {Element} container
 * @param {any} dispatchState
 * @param {(nodeIdx: number) => void} [_onJumpNode]
 */
export function mountEchoOutcomesView(container, dispatchState, _onJumpNode) {
  if (!dispatchState || !dispatchState.echo) {
    const empty = create("div", "sh-scroll sh-pane-surface");
    container.replaceChildren(empty);
    return;
  }

  const { echo, net } = dispatchState;
  const issues = Array.isArray(echo.issues) ? echo.issues : [];
  const errCount = issues.filter((/** @type {any} */ i) => i.severity === "err").length;
  const warnCount = issues.filter((/** @type {any} */ i) => i.severity === "warn").length;
  const isHook = echo.direction === "webhook";

  const view = mount("tpl-echo-view", container, {
    fields: {
      opId: echo.opId
    },
    handlers: {
      "reload-sw": () => location.reload()
    }
  });

  const statusBadge = view.refs.statusBadge;
  if (errCount > 0) {
    statusBadge.dataset.color = "red";
    statusBadge.title = `${errCount} contract ${errCount === 1 ? "mismatch" : "mismatches"}`;
    const xSvg = icon("x", { label: statusBadge.title });
    if (xSvg) statusBadge.append(xSvg);
    statusBadge.append(document.createTextNode(String(errCount)));
  } else if (warnCount > 0) {
    statusBadge.dataset.color = "amber";
    statusBadge.title = `${warnCount} contract ${warnCount === 1 ? "warning" : "warnings"}`;
    const alertSvg = icon("alert", { label: statusBadge.title });
    if (alertSvg) statusBadge.append(alertSvg);
    statusBadge.append(document.createTextNode(String(warnCount)));
  } else {
    statusBadge.dataset.color = "green";
    statusBadge.title = "Request wire conformant";
    const okSvg = icon("check", { label: "Request wire conformant" });
    if (okSvg) statusBadge.append(okSvg);
  }

  const dirLabel = view.refs.dirLabel;
  dirLabel.dataset.color = isHook ? "purple" : "indigo";
  dirLabel.title = isHook ? "Synthetic webhook payload" : "Client request";
  const dirSvg = icon(isHook ? "bolt" : "send");
  if (dirSvg) dirLabel.append(dirSvg);
  dirLabel.append(document.createTextNode(isHook ? "HOOK" : "REQ"));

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

  if (issues.length > 0) {
    for (const iss of issues) {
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

  renderHighlightedWire(view.refs.wireFrame, String(echo.wireFrame || ""), issues);
}
