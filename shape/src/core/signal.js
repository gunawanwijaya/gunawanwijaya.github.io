/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

const NOOP = () => {};

/**
 * @template T
 * @param {T} initial
 */
export function signal(initial) {
  let value = initial;
  /** @type {Set<(val: T) => void>} */
  const subscribers = new Set();
  let destroyed = false;

  const read = () => value;

  /** @param {T} next */
  read.set = (next) => {
    if (destroyed || Object.is(next, value)) return false;
    value = next;
    for (const sub of [...subscribers]) sub(value);
    return true;
  };

  /** @param {(prev: T) => T} fn */
  read.update = (fn) => read.set(fn(value));

  /** @param {(val: T) => void} sub */
  read.subscribe = (sub) => {
    if (destroyed) return NOOP;
    subscribers.add(sub);
    sub(value);
    return () => subscribers.delete(sub);
  };

  read.destroy = () => {
    destroyed = true;
    subscribers.clear();
  };

  return read;
}

/**
 * @template T
 * @param {() => T} compute
 * @param {Array<{ subscribe?: (cb: () => void) => () => void }>} [sources]
 */
export function computed(compute, sources = []) {
  const out = signal(compute());
  let disposed = false;
  const stops = sources.map((src) =>
    src && typeof src.subscribe === "function"
      ? src.subscribe(() => {
          if (!disposed) out.set(compute());
        })
      : NOOP
  );
  const origDestroy = out.destroy;
  out.destroy = () => {
    disposed = true;
    for (const stop of stops) stop();
    origDestroy();
  };
  return out;
}

/**
 * @template T
 * @param {{ subscribe: (cb: (val: T) => void) => () => void }} source
 * @param {(val: T) => void} render
 * @param {AbortSignal} [abortSignal]
 */
export function bind(source, render, abortSignal) {
  if (abortSignal && abortSignal.aborted) return NOOP;
  const stop = source.subscribe(render);
  if (!abortSignal) return stop;
  const detach = () => {
    stop();
    abortSignal.removeEventListener("abort", detach);
  };
  abortSignal.addEventListener("abort", detach, { once: true });
  return detach;
}
