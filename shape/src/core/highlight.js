/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const JSON_RE =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*")(\s*:)?|\b(true|false)\b|\b(null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}[\],:])/g;

const INLINE_MD_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g;

const HIGHLIGHT_KINDS = /** @type {const} */ ([
  "key",
  "str",
  "num",
  "bool",
  "null",
  "punct",
  "method",
  "url",
  "proto",
  "val"
]);
const DIAG_KINDS = /** @type {const} */ (["err", "warn"]);

/**
 * @typedef {{
 *   start: number,
 *   end: number,
 *   props?: Map<string, { keyStart: number, keyEnd: number, val: JsonSpan }>,
 *   items?: JsonSpan[]
 * }} JsonSpan
 */

/** @type {Map<HTMLElement, Record<string, Range[]>>} */
const editorRanges = new Map();

/** @type {Map<HTMLElement, Array<{ severity: string, path: string, msg: string }>>} */
const editorIssues = new Map();

/** @type {Map<HTMLElement, () => void>} */
const editorRepainters = new Map();

/** @type {WeakSet<HTMLElement>} */
const boundEditors = new WeakSet();

/**
 * @param {string} cls
 * @param {string} text
 */
function tok(cls, text) {
  const s = document.createElement("span");
  s.className = cls;
  s.textContent = text;
  return s;
}

/**
 * Tokenize formatted JSON into CSP-safe, XSS-free DOM spans.
 * @param {string} text
 * @returns {DocumentFragment}
 */
export function highlightJson(text) {
  const frag = document.createDocumentFragment();
  let last = 0;

  for (const m of text.matchAll(JSON_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) frag.append(text.slice(last, idx));

    const [full, str, colon, bool, nul, num, punct] = m;
    if (str !== undefined) {
      frag.append(tok(colon ? "key" : "str", str));
      if (colon) frag.append(tok("tok-punct", colon));
    } else if (bool !== undefined) {
      frag.append(tok("tok-bool", bool));
    } else if (nul !== undefined) {
      frag.append(tok("tok-null", nul));
    } else if (num !== undefined) {
      frag.append(tok("tok-num", num));
    } else if (punct !== undefined) {
      frag.append(tok("tok-punct", punct));
    } else {
      frag.append(full);
    }
    last = idx + full.length;
  }

  if (last < text.length) frag.append(text.slice(last));
  return frag;
}

/**
 * Tokenize an HTTP/1.1 wire echo (start-line + headers + optional JSON body).
 * @param {string} text
 * @returns {DocumentFragment}
 */
export function highlightHttp(text) {
  const frag = document.createDocumentFragment();
  const splitIdx = text.search(/\r?\n\r?\n/);
  const head = splitIdx === -1 ? text : text.slice(0, splitIdx);
  const sep = splitIdx === -1 ? "" : text.slice(splitIdx).match(/^\r?\n\r?\n/)?.[0] || "\n\n";
  const body = splitIdx === -1 ? "" : text.slice(splitIdx + sep.length);

  const lines = head.split(/\r?\n/);
  lines.forEach((line, i) => {
    if (i > 0) frag.append("\n");
    if (i === 0) {
      const req = line.match(/^([A-Z]+)(\s+)(\S+)(\s+)(HTTP\/\S+)$/);
      const res = line.match(/^(HTTP\/\S+)(\s+)(\d{3})(.*)$/);
      if (req) {
        frag.append(tok("tok-method", req[1]), req[2], tok("tok-url", req[3]), req[4], tok("tok-proto", req[5]));
        return;
      }
      if (res) {
        frag.append(tok("tok-proto", res[1]), res[2], tok("tok-num", res[3]), tok("tok-str", res[4]));
        return;
      }
    }
    const colon = line.indexOf(":");
    if (colon > 0) {
      frag.append(tok("tok-key", line.slice(0, colon)), tok("tok-punct", ":"), tok("tok-val", line.slice(colon + 1)));
    } else {
      frag.append(line);
    }
  });

  if (body) {
    frag.append(sep);
    const trimmed = body.trimStart();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      frag.append(highlightJson(body));
    } else {
      frag.append(body);
    }
  }
  return frag;
}

/**
 * Render lightweight inline Markdown (`[label](https://...)`, `` `code` ``, `**bold**`)
 * into CSP-safe DOM nodes with zero `innerHTML`.
 * @param {string} text
 * @returns {DocumentFragment}
 */
export function renderInlineMarkdown(text) {
  const frag = document.createDocumentFragment();
  let last = 0;

  for (const m of text.matchAll(INLINE_MD_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) frag.append(text.slice(last, idx));

    const [full, linkLabel, linkHref, codeText, boldText] = m;
    if (linkLabel !== undefined && linkHref !== undefined) {
      try {
        const parsed = new URL(linkHref);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          const a = document.createElement("a");
          a.className = "sh-md-link";
          a.href = parsed.href;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = linkLabel;
          frag.append(a);
        } else {
          frag.append(full);
        }
      } catch {
        frag.append(full);
      }
    } else if (codeText !== undefined) {
      const code = document.createElement("code");
      code.className = "sh-md-code mono";
      code.textContent = codeText;
      frag.append(code);
    } else if (boldText !== undefined) {
      const strong = document.createElement("strong");
      strong.textContent = boldText;
      frag.append(strong);
    } else {
      frag.append(full);
    }

    last = idx + full.length;
  }

  if (last < text.length) frag.append(text.slice(last));
  return frag;
}

/**
 * Parse JSON text into exact character offset spans for keys, values, objects, and arrays.
 * @param {string} text
 * @returns {JsonSpan | null}
 */
function parseJsonSpans(text) {
  const len = text.length;
  let i = 0;

  const skipWs = () => {
    while (i < len) {
      const c = text.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13) i++;
      else break;
    }
  };

  /** @returns {{ value: string, start: number, end: number } | null} */
  const readString = () => {
    if (text[i] !== '"') return null;
    const start = i++;
    while (i < len) {
      const ch = text[i++];
      if (ch === "\\") i++;
      else if (ch === '"') {
        try {
          return { value: JSON.parse(text.slice(start, i)), start, end: i };
        } catch {
          return null;
        }
      }
    }
    return null;
  };

  /** @returns {JsonSpan | null} */
  const readValue = () => {
    skipWs();
    if (i >= len) return null;
    const ch = text[i];

    if (ch === "{") {
      const start = i++;
      /** @type {Map<string, { keyStart: number, keyEnd: number, val: JsonSpan }>} */
      const props = new Map();
      skipWs();
      if (text[i] === "}") {
        i++;
        return { start, end: i, props };
      }
      while (i < len) {
        skipWs();
        const k = readString();
        if (!k) return null;
        skipWs();
        if (text[i] !== ":") return null;
        i++;
        const v = readValue();
        if (!v) return null;
        props.set(k.value, { keyStart: k.start, keyEnd: k.end, val: v });
        skipWs();
        if (text[i] === ",") i++;
        else if (text[i] === "}") {
          i++;
          return { start, end: i, props };
        } else return null;
      }
      return null;
    }

    if (ch === "[") {
      const start = i++;
      /** @type {JsonSpan[]} */
      const items = [];
      skipWs();
      if (text[i] === "]") {
        i++;
        return { start, end: i, items };
      }
      while (i < len) {
        const v = readValue();
        if (!v) return null;
        items.push(v);
        skipWs();
        if (text[i] === ",") i++;
        else if (text[i] === "]") {
          i++;
          return { start, end: i, items };
        } else return null;
      }
      return null;
    }

    if (ch === '"') {
      const s = readString();
      return s ? { start: s.start, end: s.end } : null;
    }

    const start = i;
    while (i < len && !/[\s,\]}]/.test(text[i])) i++;
    return i > start ? { start, end: i } : null;
  };

  const root = readValue();
  if (!root) return null;
  skipWs();
  return i === len ? root : null;
}

/**
 * Map `body.*` validation issues to character `[from, to]` intervals in `text`.
 * @param {string} text
 * @param {Array<{ severity: string, path: string, msg: string }>} issues
 * @returns {Array<{ kind: "err" | "warn", from: number, to: number }>}
 */
function locateDiagnosticSpans(text, issues) {
  /** @type {Array<{ kind: "err" | "warn", from: number, to: number }>} */
  const out = [];
  const bodyIssues = issues.filter(
    (iss) => iss.path === "body" || iss.path.startsWith("body.") || iss.path.startsWith("body[")
  );
  if (bodyIssues.length === 0 || text.length === 0) return out;

  const ast = parseJsonSpans(text);
  if (!ast) {
    for (const iss of bodyIssues) {
      const posMatch = iss.msg.match(/position\s+(\d+)/i);
      if (posMatch) {
        const p = Math.min(text.length - 1, Math.max(0, Number(posMatch[1])));
        out.push({ kind: "err", from: Math.max(0, p - 1), to: Math.min(text.length, p + 2) });
      } else {
        const firstNonWs = text.search(/\S/);
        if (firstNonWs >= 0) out.push({ kind: "err", from: firstNonWs, to: Math.min(text.length, firstNonWs + 12) });
      }
    }
    return out;
  }

  for (const iss of bodyIssues) {
    /** @type {"err" | "warn"} */
    const kind = iss.severity === "err" ? "err" : "warn";
    const tail = iss.path.slice(4);
    /** @type {Array<string | number>} */
    const segs = [];
    for (const m of tail.matchAll(/\.([^.[\]]+)|\[(\d+)\]/g)) {
      if (m[1] !== undefined) segs.push(m[1]);
      else if (m[2] !== undefined) segs.push(Number(m[2]));
    }

    let curr = ast;
    /** @type {{ keyStart: number, keyEnd: number, val: JsonSpan } | null} */
    let lastProp = null;
    let missing = false;

    for (const seg of segs) {
      if (typeof seg === "number") {
        if (curr.items && curr.items[seg]) {
          curr = curr.items[seg];
          lastProp = null;
        } else {
          missing = true;
          break;
        }
      } else if (curr.props && curr.props.has(seg)) {
        lastProp = curr.props.get(seg) || null;
        if (lastProp) curr = lastProp.val;
      } else {
        missing = true;
        break;
      }
    }

    if (missing) {
      if (lastProp) out.push({ kind, from: lastProp.keyStart, to: lastProp.keyEnd });
      else out.push({ kind, from: curr.start, to: Math.min(curr.end, curr.start + 1) });
    } else if ((iss.msg.startsWith("Unknown field") || iss.msg.startsWith("Deprecated")) && lastProp) {
      out.push({ kind, from: lastProp.keyStart, to: lastProp.keyEnd });
    } else {
      out.push({ kind, from: curr.start, to: curr.end });
    }
  }

  return out;
}

/**
 * @param {HTMLElement} el
 */
function collectTextSegments(el) {
  /** @type {Array<{ node: Text, start: number, end: number }>} */
  const segs = [];
  let text = "";

  /** @param {Node} node */
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const val = node.nodeValue || "";
      if (val.length > 0) {
        const start = text.length;
        text += val;
        segs.push({ node: /** @type {Text} */ (node), start, end: text.length });
      }
      return;
    }
    if (node.nodeName === "BR") {
      text += "\n";
      return;
    }
    for (let c = node.firstChild; c; c = c.nextSibling) walk(c);
  };

  walk(el);
  return { text, segs };
}

/** @returns {Record<string, Range[]>} */
function emptyBuckets() {
  return {
    key: [],
    str: [],
    num: [],
    bool: [],
    null: [],
    punct: [],
    method: [],
    url: [],
    proto: [],
    val: [],
    "diag-err": [],
    "diag-warn": []
  };
}

function syncGlobalHighlights() {
  const registry = /** @type {any} */ (globalThis.CSS)?.highlights;
  const HighlightCtor = /** @type {any} */ (globalThis).Highlight;
  if (!registry || !HighlightCtor) return;

  for (const el of editorRanges.keys()) {
    if (!el.isConnected) {
      editorRanges.delete(el);
      editorIssues.delete(el);
      editorRepainters.delete(el);
    }
  }

  for (const kind of HIGHLIGHT_KINDS) {
    /** @type {Range[]} */
    const merged = [];
    for (const buckets of editorRanges.values()) {
      const list = buckets[kind];
      if (list && list.length > 0) merged.push(...list);
    }
    const name = "sh-tok-" + kind;
    if (merged.length > 0) registry.set(name, new HighlightCtor(...merged));
    else registry.delete(name);
  }

  for (const dKind of DIAG_KINDS) {
    /** @type {Range[]} */
    const merged = [];
    for (const buckets of editorRanges.values()) {
      const list = buckets["diag-" + dKind];
      if (list && list.length > 0) merged.push(...list);
    }
    const name = "sh-diag-" + dKind;
    if (merged.length > 0) {
      const hl = new HighlightCtor(...merged);
      hl.priority = dKind === "err" ? 3 : 2;
      registry.set(name, hl);
    } else {
      registry.delete(name);
    }
  }
}

/**
 * @param {Array<{ node: Text, start: number, end: number }>} segs
 * @param {Record<string, Range[]>} buckets
 * @param {string} kind
 * @param {number} from
 * @param {number} to
 */
function addSegmentRange(segs, buckets, kind, from, to) {
  if (to <= from || segs.length === 0) return;
  let sIdx = 0;
  while (sIdx < segs.length && segs[sIdx].end <= from) sIdx++;
  if (sIdx >= segs.length) return;
  const startSeg = segs[sIdx];
  const startOff = Math.max(0, from - startSeg.start);

  let eIdx = sIdx;
  while (eIdx < segs.length && segs[eIdx].end < to) eIdx++;
  const endSeg = segs[Math.min(eIdx, segs.length - 1)];
  const endOff = Math.max(0, Math.min(endSeg.node.length, to - endSeg.start));

  const r = new Range();
  r.setStart(startSeg.node, startOff);
  r.setEnd(endSeg.node, endOff);
  buckets[kind].push(r);
}

/**
 * Attach live, zero-DOM-mutation JSON syntax highlighting to a `contenteditable`
 * element via the CSS Custom Highlight API.
 *
 * @param {HTMLElement} el
 * @returns {() => void}
 */
export function attachJsonHighlight(el) {
  const registry = /** @type {any} */ (globalThis.CSS)?.highlights;
  const HighlightCtor = /** @type {any} */ (globalThis).Highlight;
  if (!registry || !HighlightCtor) return () => {};

  const repaint = () => {
    if (!el.isConnected) {
      editorRanges.delete(el);
      editorIssues.delete(el);
      editorRepainters.delete(el);
      syncGlobalHighlights();
      return;
    }

    const { text, segs } = collectTextSegments(el);
    const buckets = emptyBuckets();

    if (segs.length > 0 && text.length <= 200_000) {
      for (const m of text.matchAll(JSON_RE)) {
        const idx = m.index ?? 0;
        const [full, str, colon, bool, nul, num, punct] = m;
        if (str !== undefined) {
          addSegmentRange(segs, buckets, colon ? "key" : "str", idx, idx + str.length);
          if (colon) addSegmentRange(segs, buckets, "punct", idx + str.length, idx + str.length + colon.length);
        } else if (bool !== undefined) {
          addSegmentRange(segs, buckets, "bool", idx, idx + full.length);
        } else if (nul !== undefined) {
          addSegmentRange(segs, buckets, "null", idx, idx + full.length);
        } else if (num !== undefined) {
          addSegmentRange(segs, buckets, "num", idx, idx + full.length);
        } else if (punct !== undefined) {
          addSegmentRange(segs, buckets, "punct", idx, idx + full.length);
        }
      }

      const activeIssues = editorIssues.get(el);
      if (activeIssues && activeIssues.length > 0) {
        for (const d of locateDiagnosticSpans(text, activeIssues)) {
          addSegmentRange(segs, buckets, "diag-" + d.kind, d.from, d.to);
        }
      }
    }

    editorRanges.set(el, buckets);
    syncGlobalHighlights();
  };

  editorRepainters.set(el, repaint);

  if (!boundEditors.has(el)) {
    boundEditors.add(el);
    let raf = 0;
    el.addEventListener("input", () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        raf = 0;
        repaint();
      });
    });
  }

  repaint();
  return repaint;
}

/**
 * Render a read-only HTTP wire frame into `el` using the exact same CSS Custom Highlight API
 * tokens + wavy squiggle diagnostics (for URL params, headers, and JSON body).
 * Falls back to `highlightHttp(text)` if CSS Custom Highlight API is unavailable.
 *
 * @param {HTMLElement} el
 * @param {string} wireText
 * @param {Array<{ severity: string, path: string, msg: string }>} [issues]
 */
export function renderHighlightedWire(el, wireText, issues = []) {
  const registry = /** @type {any} */ (globalThis.CSS)?.highlights;
  const HighlightCtor = /** @type {any} */ (globalThis).Highlight;
  if (!registry || !HighlightCtor) {
    el.replaceChildren(highlightHttp(wireText));
    return;
  }

  el.textContent = wireText;
  const { text, segs } = collectTextSegments(el);
  const buckets = emptyBuckets();

  if (segs.length > 0 && text.length <= 200_000) {
    const splitIdx = text.search(/\r?\n\r?\n/);
    const headEnd = splitIdx === -1 ? text.length : splitIdx;
    const sepLen = splitIdx === -1 ? 0 : (text.slice(splitIdx).match(/^\r?\n\r?\n/)?.[0]?.length || 2);
    const bodyOffset = splitIdx === -1 ? text.length : splitIdx + sepLen;
    const headText = text.slice(0, headEnd);
    const bodyText = text.slice(bodyOffset);

    let linePos = 0;
    const lines = headText.split(/\r?\n/);
    lines.forEach((line, i) => {
      if (i === 0) {
        const req = line.match(/^([A-Z]+)(\s+)(\S+)(\s+)(HTTP\/\S+)$/);
        if (req) {
          const mEnd = linePos + req[1].length;
          const uStart = mEnd + req[2].length;
          const uEnd = uStart + req[3].length;
          const pStart = uEnd + req[4].length;
          addSegmentRange(segs, buckets, "method", linePos, mEnd);
          addSegmentRange(segs, buckets, "url", uStart, uEnd);
          addSegmentRange(segs, buckets, "proto", pStart, pStart + req[5].length);

          for (const iss of issues) {
            if (iss.path.startsWith("path.") || iss.path.startsWith("query.")) {
              const kind = iss.severity === "err" ? "diag-err" : "diag-warn";
              const paramName = iss.path.split(".")[1] || "";
              const qIdx = paramName ? req[3].indexOf(encodeURIComponent(paramName) + "=") : -1;
              if (qIdx >= 0) {
                const qEnd = req[3].indexOf("&", qIdx);
                addSegmentRange(segs, buckets, kind, uStart + qIdx, uStart + (qEnd === -1 ? req[3].length : qEnd));
              } else {
                addSegmentRange(segs, buckets, kind, uStart, uEnd);
              }
            }
          }
        }
      } else {
        const colon = line.indexOf(":");
        if (colon > 0) {
          const hName = line.slice(0, colon);
          addSegmentRange(segs, buckets, "key", linePos, linePos + colon);
          addSegmentRange(segs, buckets, "punct", linePos + colon, linePos + colon + 1);
          addSegmentRange(segs, buckets, "val", linePos + colon + 1, linePos + line.length);

          for (const iss of issues) {
            if (
              (iss.path === "header." + hName) ||
              (hName === "Authorization" && iss.path.startsWith("auth."))
            ) {
              const kind = iss.severity === "err" ? "diag-err" : "diag-warn";
              addSegmentRange(segs, buckets, kind, linePos, linePos + line.length);
            }
          }
        }
      }
      linePos += line.length + 1;
    });

    if (bodyText && (bodyText.trimStart().startsWith("{") || bodyText.trimStart().startsWith("["))) {
      for (const m of bodyText.matchAll(JSON_RE)) {
        const idx = bodyOffset + (m.index ?? 0);
        const [full, str, colon, bool, nul, num, punct] = m;
        if (str !== undefined) {
          addSegmentRange(segs, buckets, colon ? "key" : "str", idx, idx + str.length);
          if (colon) addSegmentRange(segs, buckets, "punct", idx + str.length, idx + str.length + colon.length);
        } else if (bool !== undefined) {
          addSegmentRange(segs, buckets, "bool", idx, idx + full.length);
        } else if (nul !== undefined) {
          addSegmentRange(segs, buckets, "null", idx, idx + full.length);
        } else if (num !== undefined) {
          addSegmentRange(segs, buckets, "num", idx, idx + full.length);
        } else if (punct !== undefined) {
          addSegmentRange(segs, buckets, "punct", idx, idx + full.length);
        }
      }

      for (const d of locateDiagnosticSpans(bodyText, issues)) {
        addSegmentRange(segs, buckets, "diag-" + d.kind, bodyOffset + d.from, bodyOffset + d.to);
      }
    } else if (bodyText === "(empty body)") {
      const bodyReqErr = issues.find((i) => i.path === "body");
      if (bodyReqErr) {
        addSegmentRange(
          segs,
          buckets,
          bodyReqErr.severity === "err" ? "diag-err" : "diag-warn",
          bodyOffset,
          bodyOffset + bodyText.length
        );
      }
    }
  }

  editorRanges.set(el, buckets);
  syncGlobalHighlights();
}

/**
 * Stamp live `::highlight(sh-diag-err)` / `::highlight(sh-diag-warn)` squiggles onto an editor.
 * @param {HTMLElement} el
 * @param {Array<{ severity: string, path: string, msg: string }>} issues
 */
export function setJsonDiagnostics(el, issues) {
  editorIssues.set(el, Array.isArray(issues) ? issues : []);
  const repaint = editorRepainters.get(el);
  if (repaint) repaint();
}
