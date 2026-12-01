/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const JSON_RE =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*")(\s*:)?|\b(true|false)\b|\b(null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}[\],:])/g;

const INLINE_MD_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g;

const HIGHLIGHT_KINDS = /** @type {const} */ (["key", "str", "num", "bool", "null", "punct"]);

/** @type {Map<HTMLElement, Record<string, Range[]>>} */
const editorRanges = new Map();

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
      frag.append(tok(colon ? "tok-key" : "tok-str", str));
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
 * Walk all Text nodes inside `el` into a flat string + offset table so ranges
 * survive browser-inserted `<br>` or split text nodes during editing.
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

function syncGlobalHighlights() {
  const registry = /** @type {any} */ (globalThis.CSS)?.highlights;
  const HighlightCtor = /** @type {any} */ (globalThis).Highlight;
  if (!registry || !HighlightCtor) return;

  for (const el of editorRanges.keys()) {
    if (!el.isConnected) editorRanges.delete(el);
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
}

/**
 * Attach live, zero-DOM-mutation JSON syntax highlighting to a `contenteditable`
 * element via the CSS Custom Highlight API. Gracefully no-ops if unsupported.
 *
 * @param {HTMLElement} el
 * @returns {() => void} repaint trigger
 */
export function attachJsonHighlight(el) {
  const registry = /** @type {any} */ (globalThis.CSS)?.highlights;
  const HighlightCtor = /** @type {any} */ (globalThis).Highlight;
  if (!registry || !HighlightCtor) return () => {};

  const repaint = () => {
    if (!el.isConnected) {
      editorRanges.delete(el);
      syncGlobalHighlights();
      return;
    }

    const { text, segs } = collectTextSegments(el);
    /** @type {Record<string, Range[]>} */
    const buckets = { key: [], str: [], num: [], bool: [], null: [], punct: [] };

    if (segs.length > 0 && text.length <= 200_000) {
      let segIdx = 0;

      /**
       * @param {string} kind
       * @param {number} from
       * @param {number} to
       */
      const pushRange = (kind, from, to) => {
        if (to <= from) return;
        while (segIdx < segs.length && segs[segIdx].end <= from) segIdx++;
        if (segIdx >= segs.length) return;
        const startSeg = segs[segIdx];
        const startOff = Math.max(0, from - startSeg.start);

        let endIdx = segIdx;
        while (endIdx < segs.length && segs[endIdx].end < to) endIdx++;
        const endSeg = segs[Math.min(endIdx, segs.length - 1)];
        const endOff = Math.max(0, Math.min(endSeg.node.length, to - endSeg.start));

        const r = new Range();
        r.setStart(startSeg.node, startOff);
        r.setEnd(endSeg.node, endOff);
        buckets[kind].push(r);
      };

      for (const m of text.matchAll(JSON_RE)) {
        const idx = m.index ?? 0;
        const [full, str, colon, bool, nul, num, punct] = m;
        if (str !== undefined) {
          pushRange(colon ? "key" : "str", idx, idx + str.length);
          if (colon) pushRange("punct", idx + str.length, idx + str.length + colon.length);
        } else if (bool !== undefined) {
          pushRange("bool", idx, idx + full.length);
        } else if (nul !== undefined) {
          pushRange("null", idx, idx + full.length);
        } else if (num !== undefined) {
          pushRange("num", idx, idx + full.length);
        } else if (punct !== undefined) {
          pushRange("punct", idx, idx + full.length);
        }
      }
    }

    editorRanges.set(el, buckets);
    syncGlobalHighlights();
  };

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
