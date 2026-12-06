import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLoginBody, describeLoginBody } from "./auth-login";

test("accepts a normal username and password", () => {
  assert.deepEqual(parseLoginBody({ username: "admin", password: "secret" }), {
    ok: true,
    username: "admin",
    trimmedUsername: "admin",
    password: "secret",
  });
});

test("keeps the raw username and offers a trimmed one", () => {
  const result = parseLoginBody({ username: " admin \n", password: "secret" });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.username, " admin \n");
    assert.equal(result.trimmedUsername, "admin");
  }
});

test("never modifies the password", () => {
  const result = parseLoginBody({ username: "admin", password: " pass word " });
  assert.equal(result.ok && result.password, " pass word ");
});

test("missing or blank credentials are rejected", () => {
  assert.deepEqual(parseLoginBody(undefined), { ok: false, reason: "missing_body" });
  assert.deepEqual(parseLoginBody({}), { ok: false, reason: "missing_username" });
  assert.deepEqual(parseLoginBody({ username: "admin" }), { ok: false, reason: "missing_password" });
  assert.deepEqual(parseLoginBody({ password: "x" }), { ok: false, reason: "missing_username" });
  assert.deepEqual(parseLoginBody({ username: "   ", password: "x" }), { ok: false, reason: "missing_username" });
});

test("non-string credentials are rejected", () => {
  assert.deepEqual(parseLoginBody({ username: { $ne: "" }, password: "x" }), { ok: false, reason: "invalid_type" });
  assert.deepEqual(parseLoginBody({ username: "admin", password: 123 }), { ok: false, reason: "invalid_type" });
});

test("diagnostics contain no credential values", () => {
  const diag = describeLoginBody({ username: " Admin", password: "TopSecret!" });
  const text = JSON.stringify(diag);
  assert.ok(!text.includes("Admin"));
  assert.ok(!text.includes("TopSecret"));
  assert.deepEqual(diag.username, { type: "string", length: 6 });
  assert.deepEqual(diag.password, { type: "string", length: 10 });
  assert.equal(diag.usernameHasSurroundingWhitespace, true);
  assert.deepEqual(diag.bodyFields, ["password", "username"]);
});
