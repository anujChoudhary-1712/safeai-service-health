import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clean } from "../lib/usage.ts";
test("October 19 keeps the canonical payments row and leaves gateway coverage missing", () => {
  const data = JSON.parse(
    readFileSync(new URL("../data/service-usage.json", import.meta.url)),
  );
  const { rows, unresolved } = clean(
    data.filter((r) => r.date === "2026-10-19"),
  );
  assert.equal(unresolved, 1);
  assert.equal(rows.length, 7);
  assert.deepEqual(
    rows.filter((r) => r.service.toLowerCase() === "payments-api"),
    data.filter((r) => r.date === "2026-10-19" && r.service === "payments-api"),
  );
  assert.ok(!rows.some((r) => r.service === "web-gateway"));
});
