/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const HTML_NS = "http://www.w3.org/1999/xhtml";

/**
 * @typedef {(event: Event, target: HTMLElement) => void | Promise<void>} ActionHandler
 */

/** @type {WeakMap<Element, () => void>} */
const activeContainerWires = new WeakMap();

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElementTagNameMap[K]}
 */
export function create(tag, className = "", text = "") {
  const el = /** @type {HTMLElementTagNameMap[K]} */ (document.createElementNS(HTML_NS, tag));
  if (className) el.className = className;
  if (text !== "" && text !== null && text !== undefined) el.textContent = String(text);
  return el;
}

/**
 * @param {Element | DocumentFragment} root
 * @param {Record<string, ActionHandler>} [handlers]
 * @param {string} [eventType]
 * @returns {() => void}
 */
export function wire(root, handlers = {}, eventType = "click") {
  /** @param {Event} event */
  const listener = (event) => {
    const raw = event.target instanceof Element ? event.target.closest("[data-action]") : null;
    if (!(raw instanceof HTMLElement)) return;
    if (root instanceof Element && !root.contains(raw)) return;
    const action = raw.dataset.action;
    const fn = action ? handlers[action] : undefined;
    if (typeof fn !== "function") return;
    if (eventType === "click" && raw.tagName === "A") event.preventDefault();
    fn(event, raw);
  };
  root.addEventListener(eventType, listener);
  return () => root.removeEventListener(eventType, listener);
}

/**
 * @param {string} templateId
 * @param {Record<string, string | number | null | undefined>} [fields]
 * @returns {{ fragment: DocumentFragment, root: HTMLElement, refs: Record<string, HTMLElement> }}
 */
export function cloneTemplate(templateId, fields = {}) {
  const tpl = document.getElementById(templateId);
  if (!(tpl instanceof HTMLTemplateElement)) {
    throw new Error(`cloneTemplate: missing <template id="${templateId}">`);
  }
  const fragment = /** @type {DocumentFragment} */ (tpl.content.cloneNode(true));
  /** @type {Record<string, HTMLElement>} */
  const refs = {};
  for (const node of fragment.querySelectorAll("[data-ref]")) {
    if (node instanceof HTMLElement && node.dataset.ref) {
      refs[node.dataset.ref] = node;
    }
  }
  for (const [name, value] of Object.entries(fields)) {
    const target = refs[name] || fragment.querySelector(`[data-field="${name}"]`);
    if (target && value !== undefined && value !== null) {
      target.textContent = String(value);
    }
  }
  const root = /** @type {HTMLElement} */ (fragment.firstElementChild);
  return { fragment, root, refs };
}

/**
 * Idempotent mount: automatically detaches any prior delegated listener on `container`
 * before mounting the new template fragment so re-mounts never stack closures.
 *
 * @param {string} templateId
 * @param {Element} container
 * @param {{
 *   fields?: Record<string, string | number | null | undefined>,
 *   handlers?: Record<string, ActionHandler>
 * }} [options]
 */
export function mount(templateId, container, options = {}) {
  const prevStop = activeContainerWires.get(container);
  if (prevStop) {
    prevStop();
    activeContainerWires.delete(container);
  }

  const { fragment, root, refs } = cloneTemplate(templateId, options.fields || {});
  const stopWire = wire(container, options.handlers || {});
  activeContainerWires.set(container, stopWire);
  container.replaceChildren(fragment);

  return {
    node: root,
    refs,
    /** @param {Record<string, string | number | null | undefined>} [props] */
    update(props = {}) {
      for (const [name, value] of Object.entries(props)) {
        const target = refs[name] || root?.querySelector(`[data-field="${name}"]`);
        if (target) target.textContent = String(value ?? "");
      }
      return this;
    },
    destroy() {
      stopWire();
      if (activeContainerWires.get(container) === stopWire) {
        activeContainerWires.delete(container);
      }
      container.replaceChildren();
    }
  };
}
