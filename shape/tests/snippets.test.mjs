/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatRequestSnippet } from "../src/ui/snippets.js";

const SAMPLE_SEED = {
  method: "POST",
  path: "/v2/orders/{orderId}",
  auth: ["bearerAuth"],
  bindings: [
    { in: "path", name: "orderId", required: true },
    { in: "query", name: "dry_run", required: false },
    { in: "header", name: "Idempotency-Key", required: true },
    { in: "cookie", name: "session_id", required: false }
  ],
  bodyMeta: { mediaType: "application/json", required: true }
};

const SAMPLE_DRAFT = {
  authToken: "tok_abc.123",
  bindings: {
    orderId: "ord/42?x",
    dry_run: "true",
    "Idempotency-Key": "idem-001",
    session_id: "sess_9"
  },
  bodyText: JSON.stringify({ note: "O'Reilly", total: 150000 })
};

describe("formatRequestSnippet", () => {
  it("returns raw wireFrame verbatim for http format", () => {
    const wire = "POST /v2/orders HTTP/1.1\nHost: api.acme.internal\n\n{}";
    assert.equal(formatRequestSnippet("http", SAMPLE_SEED, "https://api.acme.internal", SAMPLE_DRAFT, wire), wire);
  });

  it("encodes path/query params and escapes single quotes in cURL", () => {
    const out = formatRequestSnippet("curl", SAMPLE_SEED, "https://api.acme.internal/", SAMPLE_DRAFT, "");
    assert.match(out, /^curl -X POST 'https:\/\/api\.acme\.internal\/v2\/orders\/ord%2F42%3Fx\?dry_run=true'/);
    assert.match(out, /-H 'Idempotency-Key: idem-001'/);
    assert.match(out, /-H 'Cookie: session_id=sess_9'/);
    assert.match(out, /-H 'Authorization: Bearer tok_abc\.123'/);
    assert.match(out, /-H 'Content-Type: application\/json'/);
    assert.match(out, /--data-raw '\{"note":"O'\\''Reilly","total":150000\}'/);
  });

  it("pretty-prints JSON body in fetch and falls back to raw string for non-JSON", () => {
    const jsonOut = formatRequestSnippet("fetch", SAMPLE_SEED, "https://api.acme.internal", SAMPLE_DRAFT, "");
    assert.match(jsonOut, /await fetch\("https:\/\/api\.acme\.internal\/v2\/orders\/ord%2F42%3Fx\?dry_run=true"/);
    assert.match(jsonOut, /body: JSON\.stringify\(\{/);

    const rawOut = formatRequestSnippet(
      "fetch",
      SAMPLE_SEED,
      "https://api.acme.internal",
      { ...SAMPLE_DRAFT, bodyText: "plain=text" },
      ""
    );
    assert.match(rawOut, /body: "plain=text"/);
  });

  it("generates XMLHttpRequest with headers and payload", () => {
    const out = formatRequestSnippet("xhr", SAMPLE_SEED, "https://api.acme.internal", SAMPLE_DRAFT, "");
    assert.match(out, /const xhr = new XMLHttpRequest\(\);/);
    assert.match(out, /xhr\.open\("POST", "https:\/\/api\.acme\.internal\/v2\/orders\/ord%2F42%3Fx\?dry_run=true"\);/);
    assert.match(out, /xhr\.setRequestHeader\("Authorization", "Bearer tok_abc\.123"\);/);
    assert.match(out, /xhr\.send\("\{\\"note\\":\\"O'Reilly\\",\\"total\\":150000\}"\);/);
  });

  it("omits body and Content-Type for GET and HEAD requests", () => {
    const getSeed = { ...SAMPLE_SEED, method: "GET" };
    const curl = formatRequestSnippet("curl", getSeed, "https://api.acme.internal", SAMPLE_DRAFT, "");
    const fetchOut = formatRequestSnippet("fetch", getSeed, "https://api.acme.internal", SAMPLE_DRAFT, "");
    const xhr = formatRequestSnippet("xhr", getSeed, "https://api.acme.internal", SAMPLE_DRAFT, "");

    assert.doesNotMatch(curl, /--data-raw|Content-Type/);
    assert.doesNotMatch(fetchOut, /body:|Content-Type/);
    assert.match(xhr, /xhr\.send\(\);$/);
  });

  it("skips empty optional bindings and falls back to sandbox baseUrl", () => {
    const minDraft = { authToken: "", bindings: { orderId: "123", dry_run: "   " }, bodyText: "" };
    const out = formatRequestSnippet("curl", { ...SAMPLE_SEED, method: "DELETE" }, "", minDraft, "");
    assert.equal(out, "curl -X DELETE 'https://sandbox.shape.local/v2/orders/123'");
  });
});
