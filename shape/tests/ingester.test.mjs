/*!
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Gunawan Wijaya
 */
// @ts-check

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { colorForMethod, colorForNodeKind, colorForStatus } from "../src/ingesters/colors.js";
import { ingestOpenAPI, synthesizeSample } from "../src/ingesters/openapi.js";

const MINI_SPEC = {
  openapi: "3.2.1",
  info: { title: "Ledger API", version: "1.0.0", summary: "Test contract" },
  servers: [
    {
      url: "https://api.example.test/{env}",
      description: "Primary",
      variables: { env: { default: "prod", enum: ["staging", "prod"] } }
    }
  ],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" }
    },
    schemas: {
      BaseEntity: {
        type: "object",
        required: ["id"],
        properties: { id: { type: "string", format: "uuid" } }
      },
      Order: {
        allOf: [
          { $ref: "#/components/schemas/BaseEntity" },
          {
            type: "object",
            required: ["state"],
            "x-apic-property-order": ["state", "id", "note"],
            properties: {
              state: { type: "string", enum: ["PENDING", "PAID"] },
              note: { type: ["string", "null"] }
            }
          }
        ]
      },
      CyclicNode: {
        type: "object",
        required: ["label"],
        properties: {
          label: { type: "string" },
          child: { $ref: "#/components/schemas/CyclicNode" }
        }
      }
    }
  },
  paths: {
    "/orders/{id}": {
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "string" } }],
      post: {
        operationId: "createOrder",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/Order" } } }
        },
        responses: {
          default: { description: "Fallback error" },
          422: { description: "Invalid", content: { "application/json": { schema: { type: "object" } } } },
          201: {
            description: "Created",
            headers: { "X-Req-Id": { required: true, schema: { type: "string" } } },
            content: { "text/event-stream": { itemSchema: { $ref: "#/components/schemas/Order" } } }
          }
        }
      }
    }
  },
  webhooks: {
    orderUpdated: {
      post: {
        operationId: "onOrderUpdated",
        responses: { 200: { description: "Ack" } }
      }
    }
  }
};

describe("ingestOpenAPI & synthesizeSample", () => {
  it("lowers servers, auth, operations, webhooks, and sorted status outcomes", () => {
    const arena = ingestOpenAPI(MINI_SPEC);
    assert.equal(arena.protocol, "openapi@3.2.1");
    assert.equal(arena.endpoints[0].variables[0].default, "prod");
    assert.equal(arena.auth[0].id, "bearerAuth");
    assert.equal(arena.operations.length, 1);
    assert.equal(arena.webhooks.length, 1);

    const op = arena.operations[0];
    assert.equal(op.id, "createOrder");
    assert.deepEqual(op.auth, ["bearerAuth"]);
    assert.equal(op.bindings[0].in, "path");
    assert.deepEqual(
      op.outcomes.map((/** @type {any} */ o) => o.code),
      ["201", "422", "default"]
    );
    assert.equal(op.outcomes[0].streaming, true);
    assert.equal(op.outcomes[0].isError, false);
    assert.equal(op.outcomes[1].isError, true);
    assert.equal(op.outcomes[2].isError, true);
  });

  it("merges allOf schemas, respects x-apic-property-order, and preserves nullable facets", () => {
    const arena = ingestOpenAPI(MINI_SPEC);
    const orderIdx = arena.namedSchemas.find((/** @type {number} */ i) => arena.nodes[i].name === "Order");
    assert.notEqual(orderIdx, undefined);
    const order = arena.nodes[/** @type {number} */ (orderIdx)];

    assert.deepEqual(
      order.fields.map((/** @type {any} */ f) => f.name),
      ["state", "id", "note"]
    );
    assert.equal(order.fields.find((/** @type {any} */ f) => f.name === "id").required, true);
    const noteNode = arena.nodes[order.fields.find((/** @type {any} */ f) => f.name === "note").node];
    assert.ok(noteNode.facets.some((/** @type {any} */ f) => f.k === "nullable" && f.v === "true"));

    const sample = synthesizeSample(arena, /** @type {number} */ (orderIdx));
    assert.equal(sample.state, "PENDING");
    assert.match(sample.id, /^[0-9a-f-]{36}$/);
  });

  it("terminates cleanly on cyclic $ref during both ingestion and sample synthesis", () => {
    const arena = ingestOpenAPI(MINI_SPEC);
    const cycIdx = arena.namedSchemas.find((/** @type {number} */ i) => arena.nodes[i].name === "CyclicNode");
    const sample = synthesizeSample(arena, /** @type {number} */ (cycIdx));
    assert.equal(sample.label, "string");
    assert.equal(sample.child, "<circular:CyclicNode>");
  });

  it("supports Swagger 2.0 host/basePath and definitions", () => {
    const arena = ingestOpenAPI({
      swagger: "2.0",
      host: "legacy.example.test",
      basePath: "/v1",
      definitions: { Ping: { type: "object", properties: { ok: { type: "boolean" } } } },
      paths: { "/ping": { get: { responses: { 200: { schema: { $ref: "#/definitions/Ping" } } } } } }
    });
    assert.equal(arena.protocol, "swagger@2.0");
    assert.equal(arena.endpoints[0].url, "https://legacy.example.test/v1");
    assert.equal(arena.namedSchemas.length, 1);
  });
});

describe("colors", () => {
  it("maps HTTP methods, schema kinds, and status codes deterministically", () => {
    assert.equal(colorForMethod("GET"), "green");
    assert.equal(colorForMethod("post"), "blue");
    assert.equal(colorForMethod("DELETE"), "red");
    assert.equal(colorForNodeKind("struct"), "indigo");
    assert.equal(colorForNodeKind("union"), "purple");
    assert.equal(colorForStatus(200), "green");
    assert.equal(colorForStatus(201), "teal");
    assert.equal(colorForStatus(404), "orange");
    assert.equal(colorForStatus(503), "red");
    assert.equal(colorForStatus("default", true), "red");
  });
});
