/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateValueAgainstNode } from "../src/wire/validate.js";

/** @param {any[]} nodes */
const makeArena = (nodes) => ({ nodes });

/** @param {any} arena @param {number} idx @param {any} val */
function run(arena, idx, val) {
  /** @type {Array<{ severity: string, path: string, msg: string }>} */
  const issues = [];
  validateValueAgainstNode(arena, idx, val, "body", issues);
  return issues;
}

describe("validateValueAgainstNode", () => {
  it("validates nested structs, required fields, unknown keys, and deprecated flags", () => {
    const arena = makeArena([
      {
        idx: 0,
        name: "OrderInput",
        kind: "struct",
        facets: [],
        fields: [
          { name: "id", required: true, node: 1 },
          { name: "amount", required: true, node: 2 },
          { name: "legacy", required: false, deprecated: true, node: 1 }
        ]
      },
      { idx: 1, name: "string", kind: "scalar", facets: [{ k: "format", v: "uuid" }] },
      { idx: 2, name: "integer", kind: "scalar", facets: [{ k: "minimum", v: "1" }, { k: "maximum", v: "100" }] }
    ]);

    assert.deepEqual(
      run(arena, 0, { id: "0195f4c0-7e88-7000-8000-1a2b3c4d5e6f", amount: 50 }),
      []
    );

    const issues = run(arena, 0, { id: "not-a-uuid", legacy: "0195f4c0-7e88-7000-8000-1a2b3c4d5e6f", extra: 1 });
    assert.ok(issues.some((i) => i.severity === "err" && i.path === "body.amount" && /Missing required/.test(i.msg)));
    assert.ok(issues.some((i) => i.severity === "warn" && i.path === "body.id" && /UUID/.test(i.msg)));
    assert.ok(issues.some((i) => i.severity === "warn" && i.path === "body.legacy" && /Deprecated/.test(i.msg)));
    assert.ok(issues.some((i) => i.severity === "warn" && i.path === "body.extra" && /Unknown field/.test(i.msg)));
  });

  it("enforces nullable, scalar types, numeric bounds, and string length bounds", () => {
    const arena = makeArena([
      { idx: 0, name: "string", kind: "scalar", facets: [{ k: "nullable", v: "true" }] },
      { idx: 1, name: "string", kind: "scalar", facets: [{ k: "minLength", v: "3" }, { k: "maxLength", v: "5" }] },
      { idx: 2, name: "integer", kind: "scalar", facets: [{ k: "minimum", v: "10" }, { k: "maximum", v: "20" }] },
      { idx: 3, name: "number", kind: "scalar", facets: [] },
      { idx: 4, name: "boolean", kind: "scalar", facets: [] }
    ]);

    assert.deepEqual(run(arena, 0, null), []);
    assert.equal(run(arena, 1, null)[0].severity, "err");
    assert.match(run(arena, 1, "ab")[0].msg, /minLength 3/);
    assert.match(run(arena, 1, "abcdef")[0].msg, /maxLength 5/);
    assert.match(run(arena, 1, 42)[0].msg, /Expected string/);

    assert.match(run(arena, 2, 12.5)[0].msg, /Expected integer/);
    assert.match(run(arena, 2, 5)[0].msg, /below minimum 10/);
    assert.match(run(arena, 2, 25)[0].msg, /exceeds maximum 20/);

    assert.match(run(arena, 3, Number.NaN)[0].msg, /Expected number/);
    assert.match(run(arena, 4, "true")[0].msg, /Expected boolean/);
  });

  it("validates enums, arrays with minItems/maxItems, and indexed element paths", () => {
    const arena = makeArena([
      { idx: 0, name: "Status", kind: "enum", facets: [], values: ["OPEN", "CLOSED"] },
      { idx: 1, name: "StatusList", kind: "array", facets: [{ k: "minItems", v: "1" }, { k: "maxItems", v: "2" }], itemNode: 0 }
    ]);

    assert.deepEqual(run(arena, 0, "OPEN"), []);
    assert.match(run(arena, 0, "PENDING")[0].msg, /Invalid enum/);

    assert.match(run(arena, 1, "not-arr")[0].msg, /Expected array/);
    assert.match(run(arena, 1, [])[0].msg, /minItems: 1/);

    const over = run(arena, 1, ["OPEN", "BAD", "CLOSED"]);
    assert.ok(over.some((i) => i.path === "body" && /maxItems: 2/.test(i.msg)));
    assert.ok(over.some((i) => i.path === "body[1]" && /Invalid enum/.test(i.msg)));
  });

  it("matches union variants and reports closest branch hint on mismatch", () => {
    const arena = makeArena([
      { idx: 0, name: "Payment", kind: "union", facets: [], variants: [1, 2] },
      {
        idx: 1,
        name: "Card",
        kind: "struct",
        facets: [],
        fields: [{ name: "last4", required: true, node: 3 }]
      },
      {
        idx: 2,
        name: "Wire",
        kind: "struct",
        facets: [],
        fields: [
          { name: "iban", required: true, node: 3 },
          { name: "bic", required: true, node: 3 }
        ]
      },
      { idx: 3, name: "string", kind: "scalar", facets: [] }
    ]);

    assert.deepEqual(run(arena, 0, { last4: "4242" }), []);
    const miss = run(arena, 0, { last4: 4242 });
    assert.equal(miss.length, 1);
    assert.match(miss[0].msg, /closest Card: body\.last4/);
  });

  it("terminates cleanly on cyclic struct references", () => {
    const arena = makeArena([
      {
        idx: 0,
        name: "TreeNode",
        kind: "struct",
        facets: [],
        fields: [{ name: "next", required: false, node: 0 }]
      }
    ]);

    assert.deepEqual(run(arena, 0, { next: { next: {} } }), []);
  });
});
